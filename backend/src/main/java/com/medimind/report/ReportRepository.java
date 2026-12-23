package com.medimind.report;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ReportRepository
        extends JpaRepository<MedicalReport, Long> {

    List<MedicalReport> findByOwnerEmailOrderByCreatedAtDesc(String ownerEmail);

    Optional<MedicalReport> findByIdAndOwnerEmail(
            Long id, String ownerEmail);

}