-- Run after the Playwright tests:   mysql -u root -p library_test < docs/verify.sql
-- Or paste the queries one by one in MySQL Workbench. Tables are created by JPA on first start.

USE library_test;

-- 1. Row counts: users, books, loans were written by the tests
SELECT 'users' AS tbl, COUNT(*) AS rows_total FROM users
UNION ALL SELECT 'books', COUNT(*) FROM books
UNION ALL SELECT 'loans', COUNT(*) FROM loans;

-- 2. Registration (TC-AUTH-01): test users exist, role is USER, password is a BCrypt hash (starts with $2a$)
SELECT id, name, email, role, LEFT(password, 4) AS hash_prefix
FROM users WHERE email LIKE '%@test.com' ORDER BY id DESC LIMIT 5;

-- 3. The seeded admin exists exactly once
SELECT id, email, role FROM users WHERE role = 'ADMIN';

-- 4. No plain-text passwords (expect 0 rows)
SELECT id, email FROM users WHERE password NOT LIKE '$2%';

-- 5. Add/edit book (TC-BOOK-01, TC-BOOK-05): latest books with their copy counts
SELECT id, title, isbn, total_copies, available_copies FROM books ORDER BY id DESC LIMIT 5;

-- 6. Borrow/return consistency (TC-LOAN-*): available = total - active loans. Expect 0 rows.
SELECT b.id, b.title, b.total_copies, b.available_copies, COUNT(l.id) AS on_loan
FROM books b
LEFT JOIN loans l ON l.book_id = b.id AND l.returned_at IS NULL
GROUP BY b.id, b.title, b.total_copies, b.available_copies
HAVING b.available_copies <> b.total_copies - COUNT(l.id);

-- 7. Nobody holds two active loans of the same book (TC-LOAN-03). Expect 0 rows.
SELECT user_id, book_id, COUNT(*) AS active_loans
FROM loans WHERE returned_at IS NULL
GROUP BY user_id, book_id HAVING COUNT(*) > 1;

-- 8. Copies never go negative or above total. Expect 0 rows.
SELECT id, title, total_copies, available_copies FROM books
WHERE available_copies < 0 OR available_copies > total_copies;

-- 9. Failed/aborted actions left nothing behind (TC-NEG-02, TC-NEG-05). Expect 0 rows.
SELECT id, email FROM users WHERE email LIKE 'netreg%';

-- 10. Database constraints hold even if the app is bypassed (each statement should FAIL with "Duplicate entry")
-- INSERT INTO users (name, email, password, role) VALUES ('x', 'admin@library.com', 'x', 'USER');
-- INSERT INTO books (title, author, isbn, total_copies, available_copies)
--   SELECT 'Dup', 'Dup', isbn, 1, 1 FROM books LIMIT 1;
