# Test case list

78 test cases. Test IDs match the titles in `tests/e2e/*.spec.js`.

| ID | Type | Description |
|---|---|---|
| TC-AUTH-01 | Functional | register a new user and land on the books page |
| TC-AUTH-02 | Functional | registration with empty fields shows required-field errors |
| TC-AUTH-03 | Functional | registration rejects an invalid email |
| TC-AUTH-04 | Functional | registration rejects a password shorter than 8 characters |
| TC-AUTH-05 | Functional | registering an existing email is rejected by the server |
| TC-AUTH-06 | Functional | login with valid credentials |
| TC-AUTH-07 | Functional | login with a wrong password fails |
| TC-AUTH-08 | Functional | login with an unknown email fails with the same message |
| TC-AUTH-09 | Functional | login with empty fields shows required-field errors |
| TC-AUTH-10 | Functional | logout clears the session and protects pages again |
| TC-BOOK-01 | Functional | admin adds a book and it is stored in the database |
| TC-BOOK-02 | Functional | add-book form shows required-field errors |
| TC-BOOK-03 | Functional | add-book form rejects bad ISBN and copy counts |
| TC-BOOK-04 | Functional | duplicate ISBN is rejected by the server |
| TC-BOOK-05 | Functional | admin edits a book and the change is persisted |
| TC-BOOK-06 | Functional | cannot reduce total copies below the number currently borrowed |
| TC-BOOK-07 | Functional | admin deletes a book |
| TC-BOOK-08 | Functional | cancelling the delete confirmation keeps the book |
| TC-BOOK-09 | Functional | a currently borrowed book cannot be deleted |
| TC-BOOK-10 | Functional | search filters by title and shows an empty state |
| TC-BOOK-11 | Functional | regular users do not see admin controls |
| TC-LOAN-01 | Functional | borrowing reduces availability and appears in My Loans |
| TC-LOAN-02 | Functional | returning a book restores availability |
| TC-LOAN-03 | Functional | borrowing the same book twice is rejected |
| TC-LOAN-04 | Functional | borrow button is disabled when no copies are left, and the API refuses too |
| TC-LOAN-05 | Functional | a user cannot return someone else's loan |
| TC-LOAN-06 | Functional | returning an already returned loan is rejected |
| TC-LOAN-07 | Functional | a new user sees the empty My Loans state |
| TC-NEG-01 | Negative | login shows a network error when the request is aborted |
| TC-NEG-02 | Negative | registration shows a network error and creates no account |
| TC-NEG-03 | Negative | book list shows a network error when loading fails |
| TC-NEG-04 | Negative | borrow fails cleanly on network error and the database is unchanged |
| TC-NEG-05 | Negative | add-book keeps the form data and saves nothing on network error |
| TC-NEG-06 | Negative | a 500 response from the server is shown as an error, not a crash |
| TC-NEG-07 | Negative | a 500 with a non-JSON body still shows a readable error |
| TC-NEG-08 | Negative | anonymous visit to /books redirects to login |
| TC-NEG-09 | Negative | a tampered token ends the session on the next request |
| TC-NEG-10 | Negative | a garbage token on My Loans also ends the session |
| TC-NEG-11 | Negative | removing the token while keeping the user record is treated as logged out |
| TC-NEG-12 | Negative | a USER opening the admin page sees a forbidden message |
| TC-NEG-13 | Negative | forging role=ADMIN in localStorage does not grant server-side access |
| TC-NEG-14 | Negative | API rejects invalid registration data with field errors |
| TC-NEG-15 | Negative | API rejects an invalid book even with an admin token |
| TC-NEG-16 | Negative | API rejects malformed JSON |
| TC-NEG-17 | Negative | protected endpoints return 401 without a token |
| TC-NEG-18 | Negative | a USER token gets 403 on admin endpoints |
| TC-NEG-19 | Negative | unknown book id returns 404 |
| TC-EDGE-01 | Edge | a correctly signed token is accepted (sanity check for the other token tests) |
| TC-EDGE-02 | Edge | an expired token is rejected |
| TC-EDGE-03 | Edge | a token signed with the wrong secret is rejected |
| TC-EDGE-04 | Edge | an unsigned token (alg none) is rejected |
| TC-EDGE-05 | Edge | a validly signed token for a user that does not exist is rejected |
| TC-EDGE-06 | Edge | editing the role inside a real token invalidates its signature |
| TC-EDGE-07 | Edge | title and author length limits (200 / 150) |
| TC-EDGE-08 | Edge | total copies limits (1 to 1000) and wrong types |
| TC-EDGE-09 | Edge | ISBN must be exactly 10 or 13 digits |
| TC-EDGE-10 | Edge | registration limits: name 100, password 8 to 72 |
| TC-EDGE-11 | Edge | whitespace-only values are rejected and padded values are trimmed |
| TC-EDGE-12 | Edge | email is case-insensitive for login and duplicate detection |
| TC-EDGE-13 | Edge | search copes with SQL wildcards, quotes, markup and very long text |
| TC-EDGE-14 | Edge | non-English text and emoji survive a round trip through MySQL |
| TC-EDGE-15 | Edge | five simultaneous borrows of the same book by one user create only one loan |
| TC-EDGE-16 | Edge | six users racing for the last copy: exactly one wins and stock never goes negative |
| TC-EDGE-17 | Edge | an admin can return another user's loan; borrowing a missing book gives 404 |
| TC-EDGE-18 | Edge | updating or deleting a book that no longer exists gives 404 |
| TC-EDGE-19 | Edge | an expired token sends the user back to login with a session-expired notice |
| TC-EDGE-20 | Edge | a server-side length error is shown next to the field (title over 200 characters) |
| TC-EDGE-21 | Edge | a name made only of spaces is treated as empty |
| TC-EDGE-22 | Edge | HTML in a book title is shown as text and never runs |
| TC-EDGE-23 | Edge | non-English text and emoji display correctly |
| TC-EDGE-24 | Edge | double-clicking Borrow creates only one loan |
| TC-EDGE-25 | Edge | the session survives a page reload |
| TC-EDGE-26 | Edge | the Back button after logout does not show protected pages |
| TC-EDGE-27 | Edge | editing a book id that does not exist shows a clear error |
| TC-EDGE-28 | Edge | searching for quotes and SQL text shows an empty result, not an error |
| TC-EDGE-29 | Edge | a non-numeric book id returns 400 Bad Request |
| TC-EDGE-30 | Edge | an unsupported HTTP method returns 405 Method Not Allowed |
| TC-EDGE-31 | Edge | an unknown endpoint returns 404 Not Found |
