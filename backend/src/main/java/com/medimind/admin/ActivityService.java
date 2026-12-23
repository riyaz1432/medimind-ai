package com.medimind.admin;

import java.util.Set;
import org.slf4j.*;
import org.springframework.stereotype.Service;

@Service
public class ActivityService {
    private static final Logger LOG = LoggerFactory.getLogger(ActivityService.class);
    private static final Set<String> CATEGORIES = Set.of(
        "General report", "Metabolic panel", "Blood test", "Lipid profile",
        "Vitamin / nutrition", "Mixed lab report");
    private final ActivityRepository events;
    public ActivityService(ActivityRepository events) { this.events = events; }
    public void record(String email, String action, String outcome, Object category) {
        String safeCategory = category instanceof String c && CATEGORIES.contains(c) ? c : null;
        try {
            events.save(new ActivityEvent(email, action, outcome, safeCategory));
        } catch (RuntimeException ignored) {
            LOG.warn("Activity metadata could not be stored; no report contents logged.");
        }
    }
}
