package com.medimind.admin;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "admin_activity_events", indexes = {
    @Index(name = "idx_activity_time", columnList = "event_time"),
    @Index(name = "idx_activity_actor", columnList = "actor_email,event_time")
})
public class ActivityEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "actor_email", nullable = false, length = 255)
    private String actorEmail;
    @Column(nullable = false, length = 32)
    private String action;
    @Column(nullable = false, length = 16)
    private String outcome;
    @Column(length = 40)
    private String category;
    @Column(name = "event_time", nullable = false)
    private Instant eventTime;

    protected ActivityEvent() {}
    public ActivityEvent(String actorEmail, String action, String outcome, String category) {
        this.actorEmail = actorEmail; this.action = action;
        this.outcome = outcome; this.category = category; this.eventTime = Instant.now();
    }
    public Long getId() { return id; }
    public String getActorEmail() { return actorEmail; }
    public String getAction() { return action; }
    public String getOutcome() { return outcome; }
    public String getCategory() { return category; }
    public Instant getEventTime() { return eventTime; }
}
