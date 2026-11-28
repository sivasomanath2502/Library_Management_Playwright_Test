package com.example.library.repository;

import com.example.library.model.Loan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface LoanRepository extends JpaRepository<Loan, Long> {
    List<Loan> findByUserIdOrderByBorrowedAtDesc(Long userId);
    boolean existsByUserIdAndBookIdAndReturnedAtIsNull(Long userId, Long bookId);
    boolean existsByBookIdAndReturnedAtIsNull(Long bookId);

    /** Atomically marks a loan as returned. Returns 0 if it was already returned (or does not exist). */
    @Modifying
    @Query("update Loan l set l.returnedAt = :now where l.id = :id and l.returnedAt is null")
    int markReturned(@Param("id") Long id, @Param("now") LocalDateTime now);
}
