package com.example.library.controller;

import com.example.library.dto.Dtos.BookRequest;
import com.example.library.dto.Dtos.BookResponse;
import com.example.library.exception.ApiException;
import com.example.library.model.Book;
import com.example.library.repository.BookRepository;
import com.example.library.repository.LoanRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/books")
public class BookController {

    private final BookRepository books;
    private final LoanRepository loans;

    public BookController(BookRepository books, LoanRepository loans) {
        this.books = books;
        this.loans = loans;
    }

    @GetMapping
    public List<BookResponse> list(@RequestParam(required = false) String q) {
        List<Book> result = (q == null || q.isBlank())
                ? books.findAll()
                : books.findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCase(q.trim(), q.trim());
        return result.stream().map(BookResponse::from).toList();
    }

    @GetMapping("/{id}")
    public BookResponse get(@PathVariable Long id) {
        return BookResponse.from(find(id));
    }

    @PostMapping
    public ResponseEntity<BookResponse> create(@Valid @RequestBody BookRequest req) {
        String isbn = req.isbn().trim();
        if (books.existsByIsbn(isbn)) {
            throw new ApiException(HttpStatus.CONFLICT, "A book with this ISBN already exists");
        }
        Book book = new Book();
        book.setTitle(req.title().trim());
        book.setAuthor(req.author().trim());
        book.setIsbn(isbn);
        book.setTotalCopies(req.totalCopies());
        book.setAvailableCopies(req.totalCopies());
        return ResponseEntity.status(HttpStatus.CREATED).body(BookResponse.from(books.save(book)));
    }

    @PutMapping("/{id}")
    @Transactional
    public BookResponse update(@PathVariable Long id, @Valid @RequestBody BookRequest req) {
        // Lock the row first so a borrow/return in flight cannot be overwritten by this edit.
        Book book = books.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Book not found"));
        String isbn = req.isbn().trim();
        if (books.existsByIsbnAndIdNot(isbn, id)) {
            throw new ApiException(HttpStatus.CONFLICT, "A book with this ISBN already exists");
        }
        int borrowed = book.getTotalCopies() - book.getAvailableCopies();
        if (req.totalCopies() < borrowed) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Total copies cannot be less than the " + borrowed + " copies currently borrowed");
        }
        book.setTitle(req.title().trim());
        book.setAuthor(req.author().trim());
        book.setIsbn(isbn);
        book.setTotalCopies(req.totalCopies());
        book.setAvailableCopies(req.totalCopies() - borrowed);
        return BookResponse.from(books.save(book));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        // Lock first, then check for active loans, so nobody can borrow it in between.
        Book book = books.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Book not found"));
        if (loans.existsByBookIdAndReturnedAtIsNull(id)) {
            throw new ApiException(HttpStatus.CONFLICT, "Cannot delete a book that is currently borrowed");
        }
        books.delete(book);
        return ResponseEntity.noContent().build();
    }

    private Book find(Long id) {
        return books.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Book not found"));
    }
}
