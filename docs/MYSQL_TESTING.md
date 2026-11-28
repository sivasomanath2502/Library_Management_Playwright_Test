# Testing with MySQL (full flow)

The backend defaults to MySQL. The `h2` profile is only a shortcut, so do **not** use it for the final run.

## 1. Use a separate test database

This keeps your demo data safe and lets you reset between runs. Open **PowerShell** in the `backend` folder:

```powershell
$env:DB_URL = "jdbc:mysql://localhost:3306/library_test?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USER = "root"
$env:DB_PASSWORD = "<your mysql password>"
mvn spring-boot:run
```

(On macOS/Linux use `export DB_URL=...` instead of `$env:DB_URL = ...`.)

JPA creates the `users`, `books` and `loans` tables on first start and seeds the admin
(`admin@library.com` / `Admin@123`) plus three sample books.

## 2. Confirm it really is MySQL

- The backend start-up log contains `HikariPool-1 - Added connection ... MySQL`. If you see `H2`, you started with the `h2` profile.
- In a MySQL client: `SHOW DATABASES;` should list `library_test`, and `USE library_test; SHOW TABLES;` should list `books`, `loans`, `users`.

## 3. Start from a clean database (before the final run)

```sql
DROP DATABASE library_test;
```

Stop and restart the backend. It recreates the database, tables, admin and sample books.

## 4. Run the tests

Frontend on :5173 and backend on :8080 running, then in `tests`:

```powershell
npm test
```

## 5. Check the data in MySQL

Open MySQL Workbench or run `mysql -u root -p library_test < docs/verify.sql`. The queries in
`docs/verify.sql` check:

| Query | What it proves | Test cases |
|---|---|---|
| 2, 3, 4 | Users saved, roles correct, passwords stored as BCrypt hashes, never plain text | TC-AUTH-01, TC-AUTH-05 |
| 5 | Added and edited books are persisted | TC-BOOK-01, TC-BOOK-05 |
| 6 | Available copies always equal total copies minus active loans | TC-LOAN-01 to 06 |
| 7 | No user holds the same book twice | TC-LOAN-03 |
| 8 | Copy counts never go negative or above total | TC-BOOK-06, TC-LOAN-04 |
| 9 | Aborted network requests left no partial data | TC-NEG-02, TC-NEG-05 |
| 10 | Database unique constraints reject duplicates even when the app is bypassed | TC-AUTH-05, TC-BOOK-04 |

Queries 4, 6, 7, 8 and 9 should return **0 rows**. Take a screenshot of each result for the report as
database-level evidence.

## 6. Manual end-to-end check (before or after the automated run)

1. Register a user in the browser, then run `SELECT * FROM users ORDER BY id DESC LIMIT 1;` and confirm the row.
2. Log in as admin, add a book, then run `SELECT * FROM books ORDER BY id DESC LIMIT 1;`.
3. Borrow it as the user, then check `SELECT * FROM loans;` and that `available_copies` dropped by 1.
4. Return it and check `returned_at` is filled and `available_copies` is back.
5. Stop MySQL while the app is open and click Borrow. The page should show an error instead of crashing
   (a good extra negative case for the report). Start MySQL again afterwards.
