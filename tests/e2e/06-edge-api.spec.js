// API-level edge cases. They do not depend on the browser, so playwright.config.js runs this file
// on Chromium only.
import { test, expect } from '@playwright/test';
import {
  API, adminAuth, apiBorrow, apiCreateBook, apiGetBook, apiLogin, apiMyLoans, bearer,
  craftJwt, createUser, newBook, newUser, randomIsbn, uniq,
} from './helpers.js';

const postBook = (request, token, data) =>
  request.post(`${API}/api/books`, { data, headers: bearer(token) });
const base = () => ({ title: `Edge ${uniq()}`, author: 'Edge Author', isbn: randomIsbn(), totalCopies: 1 });
const tenDigitIsbn = () => String(Math.floor(1e9 + Math.random() * 9e9));
const register = (request, over = {}) =>
  request.post(`${API}/api/auth/register`, {
    data: { name: 'Edge User', email: `edge${uniq()}@test.com`, password: 'Passw0rd!', ...over },
  });

test.describe('Edge: token handling', () => {
  test('TC-EDGE-01 a correctly signed token is accepted (sanity check for the other token tests)', async ({ request }) => {
    const { creds } = await createUser(request, 'tok');
    const res = await request.get(`${API}/api/loans/me`, { headers: bearer(craftJwt({ sub: creds.email })) });
    expect(res.status(), 'If this fails, export JWT_SECRET with the same value the backend uses').toBe(200);
  });

  test('TC-EDGE-02 an expired token is rejected', async ({ request }) => {
    const { creds } = await createUser(request, 'exp');
    const token = craftJwt({ sub: creds.email, expiresInSec: -60 });
    expect((await request.get(`${API}/api/loans/me`, { headers: bearer(token) })).status()).toBe(401);
  });

  test('TC-EDGE-03 a token signed with the wrong secret is rejected', async ({ request }) => {
    const { creds } = await createUser(request, 'wrongkey');
    const token = craftJwt({ sub: creds.email, secret: 'x'.repeat(48) });
    expect((await request.get(`${API}/api/loans/me`, { headers: bearer(token) })).status()).toBe(401);
  });

  test('TC-EDGE-04 an unsigned token (alg none) is rejected', async ({ request }) => {
    const { creds } = await createUser(request, 'none');
    const token = craftJwt({ sub: creds.email, alg: 'none' });
    expect((await request.get(`${API}/api/loans/me`, { headers: bearer(token) })).status()).toBe(401);
  });

  test('TC-EDGE-05 a validly signed token for a user that does not exist is rejected', async ({ request }) => {
    const token = craftJwt({ sub: `ghost${uniq()}@test.com` });
    const res = await request.get(`${API}/api/loans/me`, { headers: bearer(token) });
    expect(res.status()).toBe(401);
  });

  test('TC-EDGE-06 editing the role inside a real token invalidates its signature', async ({ request }) => {
    const { auth } = await createUser(request, 'rolechg');
    const [h, p, s] = auth.token.split('.');
    const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
    claims.role = 'ADMIN';
    const forged = [h, Buffer.from(JSON.stringify(claims)).toString('base64url'), s].join('.');

    const res = await postBook(request, forged, base());
    expect(res.status()).toBe(401);
  });
});

test.describe('Edge: boundary values', () => {
  let admin;
  test.beforeEach(async ({ request }) => { admin = await adminAuth(request); });

  test('TC-EDGE-07 title and author length limits (200 / 150)', async ({ request }) => {
    expect((await postBook(request, admin.token, { ...base(), title: 'T'.repeat(200) })).status()).toBe(201);
    const longTitle = await postBook(request, admin.token, { ...base(), title: 'T'.repeat(201) });
    expect(longTitle.status()).toBe(400);
    expect((await longTitle.json()).fieldErrors).toHaveProperty('title');

    expect((await postBook(request, admin.token, { ...base(), author: 'A'.repeat(150) })).status()).toBe(201);
    const longAuthor = await postBook(request, admin.token, { ...base(), author: 'A'.repeat(151) });
    expect(longAuthor.status()).toBe(400);
    expect((await longAuthor.json()).fieldErrors).toHaveProperty('author');
  });

  test('TC-EDGE-08 total copies limits (1 to 1000) and wrong types', async ({ request }) => {
    for (const ok of [1, 1000]) {
      expect((await postBook(request, admin.token, { ...base(), totalCopies: ok })).status(), `copies=${ok}`).toBe(201);
    }
    for (const bad of [0, -1, 1001]) {
      const res = await postBook(request, admin.token, { ...base(), totalCopies: bad });
      expect(res.status(), `copies=${bad}`).toBe(400);
      expect((await res.json()).fieldErrors).toHaveProperty('totalCopies');
    }
    expect((await postBook(request, admin.token, { ...base(), totalCopies: null })).status()).toBe(400);
    expect((await postBook(request, admin.token, { ...base(), totalCopies: 'abc' })).status()).toBe(400);
  });

  test('TC-EDGE-09 ISBN must be exactly 10 or 13 digits', async ({ request }) => {
    expect((await postBook(request, admin.token, { ...base(), isbn: tenDigitIsbn() })).status()).toBe(201);
    expect((await postBook(request, admin.token, { ...base(), isbn: randomIsbn() })).status()).toBe(201);

    const invalid = ['123456789', '12345678901', '123456789012', '12345678901234',
      '978-0-13-235088-4', 'abcdefghij', ' 9780132350884', ''];
    for (const isbn of invalid) {
      const res = await postBook(request, admin.token, { ...base(), isbn });
      expect(res.status(), `isbn="${isbn}"`).toBe(400);
    }
  });

  test('TC-EDGE-10 registration limits: name 100, password 8 to 72', async ({ request }) => {
    expect((await register(request, { name: 'N'.repeat(100) })).status()).toBe(201);
    expect((await register(request, { name: 'N'.repeat(101) })).status()).toBe(400);

    expect((await register(request, { password: 'a'.repeat(8) })).status()).toBe(201);
    expect((await register(request, { password: 'a'.repeat(7) })).status()).toBe(400);
    expect((await register(request, { password: 'a'.repeat(72) })).status()).toBe(201);
    expect((await register(request, { password: 'a'.repeat(73) })).status()).toBe(400);
  });
});

test.describe('Edge: input handling', () => {
  let admin;
  test.beforeEach(async ({ request }) => { admin = await adminAuth(request); });

  test('TC-EDGE-11 whitespace-only values are rejected and padded values are trimmed', async ({ request }) => {
    expect((await postBook(request, admin.token, { ...base(), title: '     ' })).status()).toBe(400);
    expect((await postBook(request, admin.token, { ...base(), author: '\t  ' })).status()).toBe(400);
    expect((await register(request, { name: '   ' })).status()).toBe(400);

    const core = `Padded ${uniq()}`;
    const res = await postBook(request, admin.token, { ...base(), title: `   ${core}   ` });
    expect(res.status()).toBe(201);
    expect((await res.json()).title).toBe(core);
  });

  test('TC-EDGE-12 email is case-insensitive for login and duplicate detection', async ({ request }) => {
    const email = `Case${uniq()}@Test.com`;
    const first = await register(request, { email });
    expect(first.status()).toBe(201);
    expect((await first.json()).email).toBe(email.toLowerCase());

    expect((await request.post(`${API}/api/auth/login`, { data: { email: email.toLowerCase(), password: 'Passw0rd!' } })).status()).toBe(200);
    expect((await request.post(`${API}/api/auth/login`, { data: { email, password: 'Passw0rd!' } })).status()).toBe(200);
    expect((await register(request, { email: email.toLowerCase() })).status()).toBe(409);
  });

  test('TC-EDGE-13 search copes with SQL wildcards, quotes, markup and very long text', async ({ request }) => {
    const { auth } = await createUser(request, 'search');
    const queries = ['%', '_', "'; DROP TABLE books;--", '<script>alert(1)</script>', 'a'.repeat(2000)];
    for (const q of queries) {
      const res = await request.get(`${API}/api/books?q=${encodeURIComponent(q)}`, { headers: bearer(auth.token) });
      expect(res.status(), `q=${q.slice(0, 20)}`).toBe(200);
      expect(Array.isArray(await res.json())).toBe(true);
    }
    // the table is still there
    expect((await request.get(`${API}/api/books`, { headers: bearer(auth.token) })).status()).toBe(200);
  });

  test('TC-EDGE-14 non-English text and emoji survive a round trip through MySQL', async ({ request }) => {
    const title = `पुस्तक 📚 Ünïcode ${uniq()}`;
    const res = await postBook(request, admin.token, { ...base(), title });
    expect(res.status(), 'If this is 500, the MySQL database/table is not utf8mb4').toBe(201);
    const { id } = await res.json();
    const stored = await (await apiGetBook(request, admin.token, id)).json();
    expect(stored.title).toBe(title);
  });
});

test.describe('Edge: concurrency (results can vary between runs, run these a few times)', () => {
  let admin;
  test.beforeEach(async ({ request }) => { admin = await adminAuth(request); });

  test('TC-EDGE-15 five simultaneous borrows of the same book by one user create only one loan', async ({ request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(3));
    const { auth } = await createUser(request, 'race1');

    const results = await Promise.all(Array.from({ length: 5 }, () => apiBorrow(request, auth.token, book.id)));
    const statuses = results.map((r) => r.status());

    expect(statuses.filter((s) => s === 201), `statuses: ${statuses}`).toHaveLength(1);
    const active = (await apiMyLoans(request, auth.token)).filter((l) => !l.returnedAt);
    expect(active, 'duplicate active loans for one user and book').toHaveLength(1);
    const stored = await (await apiGetBook(request, admin.token, book.id)).json();
    expect(stored.availableCopies).toBe(2);
  });

  test('TC-EDGE-16 six users racing for the last copy: exactly one wins and stock never goes negative', async ({ request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(1));
    const users = [];
    for (let i = 0; i < 6; i++) users.push((await createUser(request, `last${i}`)).auth);

    const results = await Promise.all(users.map((u) => apiBorrow(request, u.token, book.id)));
    const statuses = results.map((r) => r.status());

    expect(statuses.filter((s) => s === 201), `statuses: ${statuses}`).toHaveLength(1);
    const stored = await (await apiGetBook(request, admin.token, book.id)).json();
    expect(stored.availableCopies).toBe(0);
  });
});

test.describe('Edge: error status codes', () => {
  // Errors raised by the framework itself must keep their real status code.
  test('TC-EDGE-29 a non-numeric book id returns 400 Bad Request', async ({ request }) => {
    const { auth } = await createUser(request, 'badid');
    const res = await request.get(`${API}/api/books/abc`, { headers: bearer(auth.token) });
    expect(res.status()).toBe(400);
  });

  test('TC-EDGE-30 an unsupported HTTP method returns 405 Method Not Allowed', async ({ request }) => {
    const { auth } = await createUser(request, 'badmethod');
    const res = await request.patch(`${API}/api/books`, { data: {}, headers: bearer(auth.token) });
    expect(res.status()).toBe(405);
  });

  test('TC-EDGE-31 an unknown endpoint returns 404 Not Found', async ({ request }) => {
    const { auth } = await createUser(request, 'nopath');
    const res = await request.get(`${API}/api/does-not-exist`, { headers: bearer(auth.token) });
    expect(res.status()).toBe(404);
  });
});

test.describe('Edge: not-found and role rules', () => {
  test('TC-EDGE-17 an admin can return another user\'s loan; borrowing a missing book gives 404', async ({ request }) => {
    const admin = await adminAuth(request);
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const { auth } = await createUser(request, 'adminret');
    await apiBorrow(request, auth.token, book.id);
    const [loan] = await apiMyLoans(request, auth.token);

    const res = await request.post(`${API}/api/loans/${loan.id}/return`, { headers: bearer(admin.token) });
    expect(res.status()).toBe(200);
    expect((await apiBorrow(request, auth.token, 99999999)).status()).toBe(404);
  });

  test('TC-EDGE-18 updating or deleting a book that no longer exists gives 404', async ({ request }) => {
    const admin = await adminAuth(request);
    const book = await apiCreateBook(request, admin.token);
    expect((await request.delete(`${API}/api/books/${book.id}`, { headers: bearer(admin.token) })).status()).toBe(204);
    expect((await request.delete(`${API}/api/books/${book.id}`, { headers: bearer(admin.token) })).status()).toBe(404);
    const put = await request.put(`${API}/api/books/${book.id}`, { data: base(), headers: bearer(admin.token) });
    expect(put.status()).toBe(404);
  });
});
