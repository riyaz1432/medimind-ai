package com.medimind.admin;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.*;

public interface ActivityRepository extends JpaRepository<ActivityEvent, Long> {
    Page<ActivityEvent> findByAction(String action, Pageable pageable);
    long countByActionAndOutcome(String action, String outcome);
    Optional<ActivityEvent> findFirstByActorEmailAndActionAndOutcomeOrderByEventTimeDesc(
        String actorEmail, String action, String outcome);
    Optional<ActivityEvent> findFirstByActorEmailOrderByEventTimeDesc(String actorEmail);
    @Query("select count(distinct a.actorEmail) from ActivityEvent a where a.eventTime >= :since")
    long countRecentActors(@org.springframework.data.repository.query.Param("since") Instant since);
}
