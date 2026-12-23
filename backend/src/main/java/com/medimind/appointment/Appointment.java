package com.medimind.appointment;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String patientName;

    private String doctorName;

    private LocalDate appointmentDate;

    private String reason;

    @Column(length = 255)
    private String ownerEmail;

    private LocalDateTime createdAt = LocalDateTime.now();

    public Appointment() {
    }

    public Appointment(
            String patientName,
            String doctorName,
            LocalDate appointmentDate,
            String reason) {

        this.patientName = patientName;
        this.doctorName = doctorName;
        this.appointmentDate = appointmentDate;
        this.reason = reason;
    }

    public Appointment(
            String patientName,
            String doctorName,
            LocalDate appointmentDate,
            String reason,
            String ownerEmail) {

        this.patientName = patientName;
        this.doctorName = doctorName;
        this.appointmentDate = appointmentDate;
        this.reason = reason;
        this.ownerEmail = ownerEmail;
    }

    public Long getId() {
        return id;
    }

    public String getPatientName() {
        return patientName;
    }

    public String getDoctorName() {
        return doctorName;
    }

    public LocalDate getAppointmentDate() {
        return appointmentDate;
    }

    public String getReason() {
        return reason;
    }

    public String getOwnerEmail() {
        return ownerEmail;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setOwnerEmail(String ownerEmail) {
        this.ownerEmail = ownerEmail;
    }
}