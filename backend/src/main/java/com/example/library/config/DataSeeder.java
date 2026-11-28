package com.example.library.config;

import com.example.library.model.AppUser;
import com.example.library.model.Book;
import com.example.library.model.Role;
import com.example.library.repository.BookRepository;
import com.example.library.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Creates a default admin and a few sample books on first start. */
@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seed(UserRepository users, BookRepository books, PasswordEncoder encoder) {
        return args -> {
            if (!users.existsByEmail("admin@library.com")) {
                users.save(new AppUser("Admin", "admin@library.com", encoder.encode("Admin@123"), Role.ADMIN));
            }
            if (books.count() == 0) {
                addBook(books, "Clean Code", "Robert C. Martin", "9780132350884", 3);
                addBook(books, "Effective Java", "Joshua Bloch", "9780134685991", 2);
                addBook(books, "Introduction to Algorithms", "Thomas H. Cormen", "9780262033848", 1);
            }
        };
    }

    private void addBook(BookRepository books, String title, String author, String isbn, int copies) {
        Book b = new Book();
        b.setTitle(title);
        b.setAuthor(author);
        b.setIsbn(isbn);
        b.setTotalCopies(copies);
        b.setAvailableCopies(copies);
        books.save(b);
    }
}
