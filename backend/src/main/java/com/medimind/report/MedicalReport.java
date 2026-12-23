package com.medimind.report;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
public class MedicalReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;

    @Column(length = 12000)
    private String reportText;

    @Column(length = 6000)
    private String summary;

    private String category;

    @Column(length = 255)
    private String ownerEmail;

    private LocalDateTime createdAt = LocalDateTime.now();

    public MedicalReport() {
    }

    public MedicalReport(
            String title,
            String reportText,
            String summary,
            String category) {

        this.title = title;
        this.reportText = reportText;
        this.summary = summary;
        this.category = category;
    }

    public MedicalReport(
            String title,
            String reportText,
            String summary,
            String category,
            String ownerEmail) {

        this.title = title;
        this.reportText = reportText;
        this.summary = summary;
        this.category = category;
        this.ownerEmail = ownerEmail;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getReportText() {
        return reportText;
    }

    public String getSummary() {
        return summary;
    }

    public String getCategory() {
        return category;
    }

    public String getOwnerEmail() {
        return ownerEmail;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public void setReportText(String reportText) {
        this.reportText = reportText;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public void setOwnerEmail(String ownerEmail) {
        this.ownerEmail = ownerEmail;
    }
}