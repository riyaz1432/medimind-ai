
package com.medimind.user;

import com.medimind.config.JwtService;
import com.medimind.admin.ActivityService;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Map;
import java.util.Locale;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final ActivityService activity;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService, ActivityService activity) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.activity = activity;
    }

    // ==============================
    // USER REGISTRATION
    // ==============================

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody Map<String, String> request) {

        String name = request.get("name");
        String email = request.get("email");
        String password = request.get("password");

        if (name == null || email == null || password == null) {
            return ResponseEntity.badRequest().body(
                    Map.of("message", "All fields are required"));
        }

        name = name.trim();
        email = email.trim().toLowerCase(Locale.ROOT);

        if (name.isBlank() || name.length() > 255 || email.length() > 255 || !email.matches(
                "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {

            return ResponseEntity.badRequest().body(
                    Map.of("message", "Valid name and email required"));
        }

        if (password.length() < 8 ||
                password.getBytes(StandardCharsets.UTF_8).length > 72) {

            return ResponseEntity.badRequest().body(
                    Map.of("message", "Invalid password length"));
        }

        if (userRepository.existsByEmail(email)) {

            return ResponseEntity.status(409).body(
                    Map.of("message", "Email already registered"));
        }

        User user = new User();

        user.setName(name);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));

        userRepository.save(user);
        activity.record(email, "REGISTER", "SUCCESS", null);

        return ResponseEntity.status(201).body(
                Map.of("message", "Registration successful"));
    }

    // ==============================
    // USER LOGIN WITH JWT
    // ==============================

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody Map<String, String> request) {

        String email = request.get("email");
        String password = request.get("password");

        if (email == null || password == null) {

            return ResponseEntity.badRequest().body(
                    Map.of("message", "Email and password required"));
        }

        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {

            return ResponseEntity.status(401).body(
                    Map.of("message", "Invalid email or password"));
        }

        User user = userRepository
                .findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElse(null);

        if (user == null ||
                !passwordEncoder.matches(password, user.getPassword())) {

            return ResponseEntity.status(401).body(
                    Map.of("message", "Invalid email or password"));
        }

        // Generate JWT Token

        String token = jwtService.generateToken(user.getEmail());
        activity.record(user.getEmail(), "LOGIN", "SUCCESS", null);

        return ResponseEntity.ok(
                Map.of(
                        "message", "Login successful",
                        "name", user.getName(),
                        "email", user.getEmail(),
                        "token", token
                )
        );
    }
}
