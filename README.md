# Library Manager

Small library app used as the system under test for CSE731 (Software Testing).

- **Backend:** Spring Boot 3 (Java 17+), Spring Security with JWT, Spring Data JPA, MySQL
- **Frontend:** React 18 + Vite + React Router

## Features

| Area | What it does |
|---|---|
| Auth | Register, login, logout. Passwords hashed with BCrypt. JWT stored in `localStorage` |
| Roles | `USER` and `ADMIN`. Admin is seeded on first start |
| Books (admin) | Add, edit, delete books (DB writes) |
| Books (all) | List and search by title/author |
| Loans | Borrow a book (decrements copies), return it (increments copies), view "My Loans" |

Seeded admin: `admin@library.com` / `Admin@123`. Three sample books are added on first start.

## Run it

### 1. Database

Start MySQL and make sure the credentials match `backend/src/main/resources/application.properties`
(defaults: user `root`, password `root`). The `library_db` database is created automatically.
Override with env vars if needed: `DB_URL`, `DB_USER`, `DB_PASSWORD`.

No MySQL handy? Use the in-memory profile instead (data resets on restart):

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```

### 2. Backend (port 8080)

```bash
cd backend
mvn spring-boot:run
```

### 3. Frontend (port 5173)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## API summary

| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/register` | public |
| POST | `/api/auth/login` | public |
| GET | `/api/books?q=` | logged in |
| GET | `/api/books/{id}` | logged in |
| POST | `/api/books` | ADMIN |
| PUT | `/api/books/{id}` | ADMIN |
| DELETE | `/api/books/{id}` | ADMIN |
| POST | `/api/books/{bookId}/borrow` | logged in |
| POST | `/api/loans/{loanId}/return` | owner or ADMIN |
| GET | `/api/loans/me` | logged in |

Error responses are JSON: `{ "status": 409, "message": "...", "fieldErrors": { ... } }`.

Business rules worth testing: ISBN must be 10 or 13 digits and unique; total copies 1 to 1000;
cannot borrow with zero copies available; cannot borrow the same book twice at once; cannot return
someone else's loan; cannot delete a book that is currently borrowed; cannot lower total copies
below the number currently borrowed.

## Hooks for test automation

- Every interactive element has a `data-testid` (e.g. `login-email`, `login-submit`, `borrow-<id>`,
  `error-banner`, `success-banner`, `error-<field>`, `forbidden`).
- Session data is in `localStorage` under keys `token` and `user`. Deleting or corrupting `token`
  simulates an expired or tampered session; changing `user.role` to `ADMIN` while keeping a USER token
  tests that the server (not just the UI) enforces authorization.
- Network failures show a banner with: "Network error. Please check your connection and try again."
  (trigger with Playwright `page.route(..., route => route.abort())`).
- The API base URL can be changed with `VITE_API_URL` (default `http://localhost:8080`).

## End-to-end tests (Playwright)

78 test cases (TC-AUTH, TC-BOOK, TC-LOAN, TC-NEG, TC-EDGE; full list in [docs/TEST_CASES.md](docs/TEST_CASES.md)) run on Chromium, Firefox and WebKit.
The API-only edge cases (`06-edge-api.spec.js`) run on Chromium only. The concurrency tests (TC-EDGE-15, 16) can vary between runs, so run them a few times.
Start the backend and frontend first, then:

```bash
cd tests
npm install
npx playwright install      # downloads browsers (first time only)
npm test                    # all browsers
npm run test:chromium       # one browser
npm run report              # open the HTML report
```

Tests create their own users and books with unique names, so they can be re-run without resetting the
database. Test IDs in the test titles match the test case list you put in the report.
Env overrides: `BASE_URL` (frontend), `API_URL` (backend).

Negative coverage: network failures (`page.route` abort / fulfilled 500 and 502), unauthorized access
(anonymous, tampered token, forged `role` in localStorage, USER token on admin endpoints), and
client-validation bypass (direct API calls with invalid payloads).

## MySQL testing

See [docs/MYSQL_TESTING.md](docs/MYSQL_TESTING.md) for using a separate test database, resetting it, and
the SQL checks in `docs/verify.sql` to run after the tests.

## Bug reports

See [docs/BUG_REPORTS.md](docs/BUG_REPORTS.md).
