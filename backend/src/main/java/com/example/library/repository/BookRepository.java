package com.example.library.repository;

import com.example.library.model.Book;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long> {
    boolean existsByIsbn(String isbn);
    boolean existsByIsbnAndIdNot(String isbn, Long id);

    List<Book> findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCase(String title, String author);

    /** Loads the book and locks its row until the transaction ends. Use as the FIRST query of a transaction. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Book b where b.id = :id")
    Optional<Book> findByIdForUpdate(@Param("id") Long id);

    /** Atomically takes one copy. Returns 0 if no copy is left, so the last copy can only go to one person. */
    @Modifying
    @Query("update Book b set b.availableCopies = b.availableCopies - 1 where b.id = :id and b.availableCopies > 0")
    int decrementIfAvailable(@Param("id") Long id);

    /** Atomically puts one copy back. */
    @Modifying
    @Query("update Book b set b.availableCopies = b.availableCopies + 1 where b.id = :id")
    int increment(@Param("id") Long id);
}
