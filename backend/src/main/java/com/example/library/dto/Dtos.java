package com.example.library.dto;

import com.example.library.model.Book;
import com.example.library.model.Loan;
import jakarta.validation.constraints.*;

import java.time.LocalDateTime;

public final class Dtos {

    private Dtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 100, message = "Name must be at most 100 characters")
            String name,

            @NotBlank(message = "Email is required")
            @Email(message = "Email must be valid")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters")
            String password) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password) {}

    public record AuthResponse(String token, String name, String email, String role) {}

    public record BookRequest(
            @NotBlank(message = "Title is required")
            @Size(max = 200, message = "Title must be at most 200 characters")
            String title,

            @NotBlank(message = "Author is required")
            @Size(max = 150, message = "Author must be at most 150 characters")
            String author,

            @NotBlank(message = "ISBN is required")
            @Pattern(regexp = "^(\\d{10}|\\d{13})$", message = "ISBN must be 10 or 13 digits")
            String isbn,

            @NotNull(message = "Total copies is required")
            @Min(value = 1, message = "Total copies must be at least 1")
            @Max(value = 1000, message = "Total copies must be at most 1000")
            Integer totalCopies) {}

    public record BookResponse(Long id, String title, String author, String isbn,
                               int totalCopies, int availableCopies) {
        public static BookResponse from(Book b) {
            return new BookResponse(b.getId(), b.getTitle(), b.getAuthor(), b.getIsbn(),
                    b.getTotalCopies(), b.getAvailableCopies());
        }
    }

    public record LoanResponse(Long id, Long bookId, String bookTitle, String bookAuthor,
                               LocalDateTime borrowedAt, LocalDateTime returnedAt) {
        public static LoanResponse from(Loan l) {
            return new LoanResponse(l.getId(), l.getBook().getId(), l.getBook().getTitle(),
                    l.getBook().getAuthor(), l.getBorrowedAt(), l.getReturnedAt());
        }
    }
}
