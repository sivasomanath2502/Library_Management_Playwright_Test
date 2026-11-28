package com.example.library.controller;

import com.example.library.dto.Dtos.LoanResponse;
import com.example.library.exception.ApiException;
import com.example.library.model.AppUser;
import com.example.library.model.Book;
import com.example.library.model.Loan;
import com.example.library.repository.BookRepository;
import com.example.library.repository.LoanRepository;
import com.example.library.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api")
public class LoanController {

    private final LoanRepository loans;
    private final BookRepository books;
    private final UserRepository users;

    public LoanController(LoanRepository loans, BookRepository books, UserRepository users) {
        this.loans = loans;
        this.books = books;
        this.users = users;
    }

    @PostMapping("/books/{bookId}/borrow")
    @Transactional
    public ResponseEntity<LoanResponse> borrow(@PathVariable Long bookId, Authentication auth) {
        // Lock the caller's row first (this must be the first query of the transaction).
        // Parallel requests from the same user now run one after another, so the
        // "already borrowed" check below cannot be fooled by a request that is still in flight.
        AppUser user = users.findByEmailForUpdate(auth.getName())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
        Book book = books.findById(bookId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Book not found"));

        if (loans.existsByUserIdAndBookIdAndReturnedAtIsNull(user.getId(), bookId)) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already borrowed this book");
        }
        // Atomic: takes a copy only if one is left, so two users can never share the last copy.
        if (books.decrementIfAvailable(bookId) == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "No copies of this book are available");
        }

        Loan loan = loans.save(new Loan(user, book));
        return ResponseEntity.status(HttpStatus.CREATED).body(LoanResponse.from(loan));
    }

    @PostMapping("/loans/{loanId}/return")
    @Transactional
    public LoanResponse returnBook(@PathVariable Long loanId, Authentication auth) {
        AppUser user = currentUser(auth);
        Loan loan = loans.findById(loanId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Loan not found"));

        boolean isOwner = loan.getUser().getId().equals(user.getId());
        boolean isAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isOwner && !isAdmin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can only return your own loans");
        }

        // Atomic: only one request can flip the loan from "on loan" to "returned".
        LocalDateTime now = LocalDateTime.now();
        if (loans.markReturned(loanId, now) == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "This book has already been returned");
        }
        books.increment(loan.getBook().getId());

        Book book = loan.getBook();
        return new LoanResponse(loan.getId(), book.getId(), book.getTitle(), book.getAuthor(),
                loan.getBorrowedAt(), now);
    }

    @GetMapping("/loans/me")
    public List<LoanResponse> myLoans(Authentication auth) {
        AppUser user = currentUser(auth);
        return loans.findByUserIdOrderByBorrowedAtDesc(user.getId()).stream()
                .map(LoanResponse::from).toList();
    }

    private AppUser currentUser(Authentication auth) {
        return users.findByEmail(auth.getName())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
    }
}
