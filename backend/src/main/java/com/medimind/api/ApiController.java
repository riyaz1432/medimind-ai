package com.medimind.api;

import com.medimind.report.*;
import com.medimind.admin.ActivityService;
import com.medimind.appointment.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.core.io.ByteArrayResource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class ApiController {

    private static final Logger logger =
            LoggerFactory.getLogger(ApiController.class);

    private final ReportRepository reports;
    private final AppointmentRepository appointments;
    private final RestClient aiClient;
    private final ActivityService activity;

    public ApiController(
            ReportRepository reports,
            AppointmentRepository appointments,
            @Value("${ai.service.url}") String aiUrl, ActivityService activity) {

        this.reports = reports;
        this.activity = activity;
        this.appointments = appointments;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2500);
        factory.setReadTimeout(30000);
        this.aiClient = RestClient.builder()
                .requestFactory(factory)
                .baseUrl(aiUrl)
                .build();
    }

    // Backend Health Check

    @GetMapping("/health")
    public Map<String, Object> health() {

        boolean aiOnline = false;
        try {
            Map<?,?> status = aiClient.get().uri("/health").retrieve().body(Map.class);
            aiOnline = status != null && "UP".equals(status.get("status"));
        } catch (Exception ignored) {
            // No report contents are logged.
        }
        return Map.of("status", "UP", "service", "MediMind AI API",
                "database", "H2", "aiServiceConnected", aiOnline);
    }

    // Get Logged-in User Details

    @GetMapping("/me")
    public Map<String, Object> currentUser(
            @AuthenticationPrincipal Jwt jwt) {

        return Map.of(
                "email", jwt.getSubject(),
                "authenticated", true
        );
    }

    // Get User-specific Medical Reports

    @GetMapping("/reports")
    public List<MedicalReport> allReports(
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        return reports.findByOwnerEmailOrderByCreatedAtDesc(ownerEmail);
    }

    // AI Medical Report Analysis

    @PostMapping("/reports/analyze")
    public ResponseEntity<?> analyze(
            @RequestBody Map<String, String> body, @AuthenticationPrincipal Jwt jwt) {

        String text = body.getOrDefault(
                "reportText", "");

        String language = body.getOrDefault(
                "language", "en");

        if (text == null || text.trim().length() < 3 || text.length() > 12000) {

            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "error",
                            "Enter 3 to 12000 characters of report text."
                    ));
        }

        if (!Set.of("en", "ta").contains(language == null ? "" : language)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Choose English or Tamil."));
        }
        try {

            Map<String, Object> result = aiClient.post()
                    .uri("/analyze")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "text", text,
                            "language", language
                    ))
                    .retrieve()
                    .body(new ParameterizedTypeReference<
                            Map<String, Object>>() {});

            activity.record(jwt.getSubject(), "ANALYZE", "SUCCESS", result == null ? null : result.get("category"));
            return ResponseEntity.ok(result);

        } catch (Exception ex) {

            activity.record(jwt.getSubject(), "ANALYZE", "FAILED", null);
            logger.error(
                    "AI analysis failed. Exception type: {}",
                    ex.getClass().getSimpleName()
            );

            return ResponseEntity
                    .status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of(
                            "error",
                            "AI analysis failed. Check the backend terminal."
                    ));
        }
    }

    // Authenticated upload; forwards the PDF to the private Python service.
    @PostMapping(value = "/reports/extract-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> extractPdf(@RequestParam("file") MultipartFile file) {
        String filename = file.getOriginalFilename();
        if (file.isEmpty() || file.getSize() > 10L * 1024 * 1024 ||
                filename == null || !filename.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Choose a PDF up to 10 MB."));
        }
        try {
            byte[] bytes = file.getBytes();
            ByteArrayResource resource = new ByteArrayResource(bytes) {
                @Override public String getFilename() { return "report.pdf"; }
            };
            LinkedMultiValueMap<String, Object> parts = new LinkedMultiValueMap<>();
            parts.add("file", resource);
            Map<String, Object> result = aiClient.post().uri("/extract-pdf")
                    .contentType(MediaType.MULTIPART_FORM_DATA).body(parts)
                    .retrieve().body(new ParameterizedTypeReference<Map<String, Object>>() {});
            return ResponseEntity.ok(result);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().is4xxClientError()) {
                return ResponseEntity.status(ex.getStatusCode())
                        .contentType(MediaType.APPLICATION_JSON).body(ex.getResponseBodyAsString());
            }
        } catch (Exception ignored) { }
        return ResponseEntity.status(503).body(Map.of("error", "PDF service unavailable."));
    }

    // Save Medical Report for Logged-in User

    @PostMapping("/reports")
    public ResponseEntity<MedicalReport> saveReport(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        String title = body.getOrDefault(
                "title", "Untitled report");

        String text = body.getOrDefault(
                "reportText", "");

        if (text == null || text.trim().length() < 3 || text.length() > 12000 ||
                !valid(title, 255) || !within(body.getOrDefault("summary", ""), 6000) ||
                !valid(body.getOrDefault("category", "General"), 255)) {

            return ResponseEntity.badRequest().build();
        }

        MedicalReport report = new MedicalReport(
                title,
                text,
                body.getOrDefault("summary", ""),
                body.getOrDefault("category", "General"),
                ownerEmail
        );

        MedicalReport saved = reports.save(report);
        activity.record(ownerEmail, "SAVE_REPORT", "SUCCESS", null);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(saved);
    }

    // Delete Only Own Medical Report

    @DeleteMapping("/reports/{id}")
    public ResponseEntity<Void> deleteReport(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        Optional<MedicalReport> report =
                reports.findByIdAndOwnerEmail(
                        id, ownerEmail);

        if (report.isEmpty()) {

            return ResponseEntity.notFound().build();
        }

        reports.delete(report.get());
        activity.record(ownerEmail, "DELETE_REPORT", "SUCCESS", null);

        return ResponseEntity.noContent().build();
    }

    // Get User-specific Appointments

    @GetMapping("/appointments")
    public List<Appointment> allAppointments(
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        return appointments.findByOwnerEmailOrderByCreatedAtDesc(ownerEmail);
    }

    // Create Appointment for Logged-in User

    @PostMapping("/appointments")
    public ResponseEntity<?> createAppointment(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        if (!valid(body.get("patientName"), 255) || !valid(body.get("doctorName"), 255)
                || !valid(body.get("reason"), 255)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Fill all fields (max 255 characters)."));
        }
        try {
            LocalDate date = LocalDate.parse(body.get("appointmentDate"));
            if (date.isBefore(LocalDate.now())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Choose today or a future date."));
            }
            Appointment appointment = new Appointment(
                    body.getOrDefault(
                            "patientName", "Demo Patient"),
                    body.getOrDefault(
                            "doctorName", "General Physician"),
                    date,
                    body.getOrDefault(
                            "reason", "General consultation"),
                    ownerEmail
            );

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(appointments.save(appointment));

        } catch (Exception ex) {

            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "error",
                            "Enter a valid appointment date in YYYY-MM-DD format."
                    ));
        }
    }

    // Delete Only Own Appointment

    @DeleteMapping("/appointments/{id}")
    public ResponseEntity<Void> deleteAppointment(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {

        String ownerEmail = jwt.getSubject();

        Optional<Appointment> appointment =
                appointments.findByIdAndOwnerEmail(
                        id, ownerEmail);

        if (appointment.isEmpty()) {

            return ResponseEntity.notFound().build();
        }

        appointments.delete(appointment.get());

        return ResponseEntity.noContent().build();
    }
    private static boolean within(String value, int max) {
        return value != null && value.length() <= max;
    }
    private static boolean valid(String value, int max) {
        return within(value, max) && !value.isBlank();
    }
}
