package com.medimind.appointment;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository
        extends JpaRepository<Appointment, Long> {

    List<Appointment> findByOwnerEmailOrderByCreatedAtDesc(String ownerEmail);

    Optional<Appointment> findByIdAndOwnerEmail(
            Long id, String ownerEmail);

}