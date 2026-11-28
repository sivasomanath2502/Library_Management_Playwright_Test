# Bug reports

Found by the automated Playwright suite. Environment: Windows, Chromium / Firefox / WebKit (Playwright),
frontend on :5173, Spring Boot backend on :8080, MySQL.

## BUG-001: Error message disappears right after a failed borrow

| Field | Value |
|---|---|
| Found by | TC-LOAN-03, TC-NEG-04 (failed in Chromium, Firefox and WebKit) |
| Severity | Medium |
| Component | Frontend, `Books.jsx` |
| Status | Fixed, re-tested: both tests pass in all three browsers |

**Steps:** log in as a user, borrow a book that has two copies, click Borrow on the same book again
(or block the network and click Borrow).
**Expected:** the banner "You have already borrowed this book" (or the network error) stays visible.
**Actual:** the banner appears and is removed immediately.
**Cause:** the list reload that runs after a failed borrow cleared every error message first.
**Fix:** the reload takes a `keepError` flag, and the borrow error path sets it.

## BUG-002: Race condition in borrowing (duplicate loans and one copy given to two users)

| Field | Value |
|---|---|
| Found by | TC-EDGE-24 (UI double-click), TC-EDGE-15 (5 parallel requests, one user), TC-EDGE-16 (6 users, last copy) |
| Severity | High. Data becomes inconsistent. |
| Component | Backend, `LoanController.borrow`, and frontend, `Books.jsx` |
| Status | Fixed in code. Re-test result goes here. |

**Steps (UI):** log in as a user and double-click Borrow on a book with 2 or more copies.
**Steps (API):** send several borrow requests for the same book at the same moment.
**Expected:** exactly one loan is created; the last copy goes to only one user.
**Actual:**
- TC-EDGE-24: two active loans for the same user and book, created 22 ms apart (loan ids 202 and 203).
- TC-EDGE-15: the status codes were `201, 201, 401, 401, 401` (two loans created).
- TC-EDGE-16: the status codes were `201, 201, 401, 409, 409, 409`. Two users got the only copy.

**Cause:** the backend checked "already borrowed" and "copy available", then wrote, with no lock between
the check and the write. Parallel requests all passed the check.
**Fix:**
- The borrow request locks the user's row first, so one user's requests run one at a time.
- The copy count is reduced with one atomic SQL update (`... where available_copies > 0`), so the last copy can only be taken once.
- Returning a book uses the same atomic approach, and editing or deleting a book locks its row first.
- The frontend ignores a second click while a borrow request is running and disables the button.

## BUG-003: Framework errors (400, 404, 405, and internal errors) are reported as 401 Unauthorized

| Field | Value |
|---|---|
| Found by | TC-EDGE-15 and TC-EDGE-16 (401 where 409 or 500 was expected); confirmed by TC-EDGE-29, 30, 31 |
| Severity | Medium. Users are logged out by mistake, and clients cannot tell real errors from expired sessions. |
| Component | Backend, `SecurityConfig` |
| Status | Fixed in code. Re-test result goes here. |

**Steps:** call `GET /api/books/abc`, `PATCH /api/books` or `GET /api/does-not-exist` with a valid token.
**Expected:** 400, 405 and 404.
**Actual:** 401. The same happens to unexpected server errors (for example a database deadlock), which
the frontend treats as an expired session and logs the user out.
**Cause:** Spring forwards errors to `/error`, and `/error` required a login, so the original status was replaced by 401.
**Fix:** `/error` is allowed without login, and database errors now return a JSON 500 with a clear message.
