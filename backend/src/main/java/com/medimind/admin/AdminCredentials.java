package com.medimind.admin;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.HexFormat;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AdminCredentials {
    private final String adminId;
    private final byte[] salt;
    private final byte[] expected;
    private long windowStart;
    private int attempts;

    public AdminCredentials(@Value("${ADMIN_ID:}") String adminId,
                            @Value("${ADMIN_PASSWORD_HASH:}") String hash) {
        this.adminId = adminId.trim();
        byte[] parsedSalt = new byte[0], parsedHash = new byte[0];
        try {
            String[] parts = hash.split(":", -1);
            if (parts.length == 2) {
                parsedSalt = HexFormat.of().parseHex(parts[0]);
                parsedHash = HexFormat.of().parseHex(parts[1]);
            }
        } catch (IllegalArgumentException ignored) { }
        this.salt = parsedSalt; this.expected = parsedHash;
    }
    public boolean enabled() {
        return adminId.matches("[A-Za-z0-9_.-]{3,64}") && salt.length == 16 && expected.length == 32;
    }
    // One bounded global attempt window. No per-IP tracking or raw credential logs.
    public synchronized boolean allowAttempt() {
        long now = System.currentTimeMillis();
        if (now - windowStart >= 60_000 || now < windowStart) {
            windowStart = now; attempts = 0;
        }
        return ++attempts <= 8;
    }
    public boolean matches(String id, String password) {
        if (!enabled() || id == null || password == null || id.length() > 64 ||
                password.length() > 128 || password.length() < 16) return false;
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, 600_000, 256);
        try {
            byte[] actual = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec).getEncoded();
            boolean sameId = MessageDigest.isEqual(adminId.getBytes(StandardCharsets.UTF_8),
                                                   id.getBytes(StandardCharsets.UTF_8));
            return sameId & MessageDigest.isEqual(expected, actual);
        } catch (GeneralSecurityException e) { return false; }
        finally { spec.clearPassword(); }
    }
}
