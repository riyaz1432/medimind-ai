package com.medimind.admin;

import com.medimind.config.JwtService;
import com.medimind.user.*;
import com.medimind.report.ReportRepository;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminCredentials credentials;
    private final JwtService jwtService;
    private final ActivityRepository events;
    private final UserRepository users;
    private final ReportRepository reports;
    public AdminController(AdminCredentials credentials, JwtService jwtService,
            ActivityRepository events, UserRepository users, ReportRepository reports) {
        this.credentials = credentials; this.jwtService = jwtService;
        this.events = events; this.users = users; this.reports = reports;
    }
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String,String> body) {
        if (!credentials.enabled()) return ResponseEntity.status(503)
            .body(Map.of("message", "Admin access is not configured."));
        if (!credentials.allowAttempt()) return ResponseEntity.status(429)
            .body(Map.of("message", "Too many attempts. Wait one minute."));
        if (!credentials.matches(body.get("id"), body.get("password")))
            return ResponseEntity.status(401).body(Map.of("message", "Invalid admin credentials."));
        return ResponseEntity.ok(Map.of("token", jwtService.generateAdminToken()));
    }
    @GetMapping("/summary")
    public Map<String, Object> summary() {
        return Map.of("totalUsers", users.count(), "savedReports", reports.count(),
            "analysisSuccess", events.countByActionAndOutcome("ANALYZE", "SUCCESS"),
            "analysisFailed", events.countByActionAndOutcome("ANALYZE", "FAILED"),
            "recentlyActive", events.countRecentActors(Instant.now().minusSeconds(900)));
    }
    @GetMapping("/events")
    public Map<String, Object> events(@RequestParam(defaultValue="0") int page,
                                     @RequestParam(defaultValue="ALL") String action) {
        Pageable p = PageRequest.of(Math.max(0, Math.min(page, 100000)), 50,
            Sort.by(Sort.Direction.DESC, "eventTime", "id"));
        Page<ActivityEvent> result = "ALL".equals(action) ? events.findAll(p) : events.findByAction(action, p);
        return Map.of("items", result.getContent(), "page", result.getNumber(), "pages", result.getTotalPages());
    }
    public record UserInfo(Long id, String name, String email, Instant lastLogin, Instant lastActivity) {}
    @GetMapping("/users")
    public Map<String, Object> users(@RequestParam(defaultValue="0") int page) {
        Page<User> result = users.findAll(PageRequest.of(Math.max(0, Math.min(page, 100000)), 25,
            Sort.by(Sort.Direction.DESC, "id")));
        List<UserInfo> list = result.getContent().stream().map(u -> new UserInfo(u.getId(),
            u.getName(), u.getEmail(),
            events.findFirstByActorEmailAndActionAndOutcomeOrderByEventTimeDesc(u.getEmail(), "LOGIN", "SUCCESS")
                .map(ActivityEvent::getEventTime).orElse(null),
            events.findFirstByActorEmailOrderByEventTimeDesc(u.getEmail())
                .map(ActivityEvent::getEventTime).orElse(null))).toList();
        return Map.of("items", list, "page", result.getNumber(), "pages", result.getTotalPages());
    }
}
