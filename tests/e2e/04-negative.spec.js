import { test, expect } from '@playwright/test';
import {
  API, NETWORK_ERROR, adminAuth, apiCreateBook, apiGetBook, apiLogin, apiRegister,
  bearer, fillBookForm, newBook, newUser, seedSession, uiLogin, uiRegister,
} from './helpers.js';

async function makeUser(request, prefix) {
  const u = newUser(prefix);
  await apiRegister(request, u);
  return { creds: u, auth: await apiLogin(request, u) };
}

test.describe('Negative: network failures (request interception)', () => {
  test('TC-NEG-01 login shows a network error when the request is aborted', async ({ page, request }) => {
    const { creds } = await makeUser(request, 'netlogin');
    await page.route('**/api/auth/login', (route) => route.abort('connectionfailed'));

    await uiLogin(page, creds);
    await expect(page.getByTestId('error-banner')).toHaveText(NETWORK_ERROR);
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });

  test('TC-NEG-02 registration shows a network error and creates no account', async ({ page, request }) => {
    const user = newUser('netreg');
    await page.route('**/api/auth/register', (route) => route.abort('internetdisconnected'));

    await uiRegister(page, user);
    await expect(page.getByTestId('error-banner')).toHaveText(NETWORK_ERROR);

    const res = await request.post(`${API}/api/auth/login`, { data: { email: user.email, password: user.password } });
    expect(res.status()).toBe(401); // account was never created
  });

  test('TC-NEG-03 book list shows a network error when loading fails', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'netlist');
    await seedSession(page, auth);
    await page.route('**/api/books', (route) => route.abort('connectionrefused'));

    await page.goto('/books');
    await expect(page.getByTestId('error-banner')).toHaveText(NETWORK_ERROR);
  });

  test('TC-NEG-04 borrow fails cleanly on network error and the database is unchanged', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const { auth } = await makeUser(request, 'netborrow');
    await seedSession(page, auth);
    await page.goto('/books');

    await page.route('**/borrow', (route) => route.abort('connectionreset'));
    await page.getByTestId(`borrow-${book.id}`).click();

    await expect(page.getByTestId('error-banner')).toHaveText(NETWORK_ERROR);
    const stored = await (await apiGetBook(request, auth.token, book.id)).json();
    expect(stored.availableCopies).toBe(2);
  });

  test('TC-NEG-05 add-book keeps the form data and saves nothing on network error', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const book = newBook();
    await seedSession(page, admin);
    await page.goto('/admin/books/new');
    await page.route('**/api/books', (route) =>
      route.request().method() === 'POST' ? route.abort('connectionfailed') : route.continue());

    await fillBookForm(page, book);
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-banner')).toHaveText(NETWORK_ERROR);
    await expect(page.getByTestId('book-title')).toHaveValue(book.title); // user input not lost
    const res = await request.get(`${API}/api/books?q=${encodeURIComponent(book.title)}`, { headers: bearer(admin.token) });
    expect(await res.json()).toHaveLength(0);
  });

  test('TC-NEG-06 a 500 response from the server is shown as an error, not a crash', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'err500');
    await seedSession(page, auth);
    await page.route('**/api/books', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Internal server error' }) }));

    await page.goto('/books');
    await expect(page.getByTestId('error-banner')).toHaveText('Internal server error');
  });

  test('TC-NEG-07 a 500 with a non-JSON body still shows a readable error', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'err500b');
    await seedSession(page, auth);
    await page.route('**/api/books', (route) =>
      route.fulfill({ status: 502, contentType: 'text/html', body: '<html>Bad gateway</html>' }));

    await page.goto('/books');
    await expect(page.getByTestId('error-banner')).toContainText('Request failed (502)');
  });
});

test.describe('Negative: unauthorized access and session data', () => {
  for (const path of ['/books', '/loans', '/admin/books/new']) {
    test(`TC-NEG-08 anonymous visit to ${path} redirects to login`, async ({ page }) => {
      await page.goto('/login');
      await page.evaluate(() => localStorage.clear());
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByTestId('login-reason')).toHaveText('Please log in to continue.');
    });
  }

  test('TC-NEG-09 a tampered token ends the session on the next request', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'tamper');
    await seedSession(page, { ...auth, token: auth.token.slice(0, -5) + 'XXXXX' });

    await page.goto('/books');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('login-reason')).toHaveText('Your session has expired. Please log in again.');
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });

  test('TC-NEG-10 a garbage token on My Loans also ends the session', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'garbage');
    await seedSession(page, { ...auth, token: 'not.a.jwt' });
    await page.goto('/loans');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('login-reason')).toContainText('session has expired');
  });

  test('TC-NEG-11 removing the token while keeping the user record is treated as logged out', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'notoken');
    await seedSession(page, auth);
    await page.evaluate(() => localStorage.removeItem('token'));
    await page.goto('/books');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('TC-NEG-12 a USER opening the admin page sees a forbidden message', async ({ page, request }) => {
    const { auth } = await makeUser(request, 'notadmin');
    await seedSession(page, auth);
    await page.goto('/admin/books/new');
    await expect(page.getByTestId('forbidden')).toContainText('403');
    await expect(page.getByTestId('book-submit')).toHaveCount(0);
  });

  test('TC-NEG-13 forging role=ADMIN in localStorage does not grant server-side access', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const { auth } = await makeUser(request, 'forger');
    const book = newBook();

    await seedSession(page, { ...auth, role: 'ADMIN' }); // UI is fooled, token is still a USER token
    await page.goto('/admin/books/new');
    await fillBookForm(page, book);
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-banner')).toContainText('do not have permission');
    const res = await request.get(`${API}/api/books?q=${encodeURIComponent(book.title)}`, { headers: bearer(admin.token) });
    expect(await res.json()).toHaveLength(0);
  });
});

test.describe('Negative: bypassing client-side validation (direct API calls)', () => {
  test('TC-NEG-14 API rejects invalid registration data with field errors', async ({ request }) => {
    const res = await request.post(`${API}/api/auth/register`, { data: { name: '', email: 'bad', password: '123' } });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(Object.keys(body.fieldErrors).sort()).toEqual(['email', 'name', 'password']);
  });

  test('TC-NEG-15 API rejects an invalid book even with an admin token', async ({ request }) => {
    const admin = await adminAuth(request);
    const res = await request.post(`${API}/api/books`, {
      data: { title: '', author: '', isbn: 'abc', totalCopies: -4 },
      headers: bearer(admin.token),
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.fieldErrors).toHaveProperty('isbn');
    expect(body.fieldErrors).toHaveProperty('totalCopies');
  });

  test('TC-NEG-16 API rejects malformed JSON', async ({ request }) => {
    const res = await request.post(`${API}/api/auth/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: '{ this is not json',
    });
    expect(res.status()).toBe(400);
  });

  test('TC-NEG-17 protected endpoints return 401 without a token', async ({ request }) => {
    expect((await request.get(`${API}/api/books`)).status()).toBe(401);
    expect((await request.get(`${API}/api/loans/me`)).status()).toBe(401);
    expect((await request.post(`${API}/api/books`, { data: newBook() })).status()).toBe(401);
  });

  test('TC-NEG-18 a USER token gets 403 on admin endpoints', async ({ request }) => {
    const admin = await adminAuth(request);
    const book = await apiCreateBook(request, admin.token);
    const { auth } = await makeUser(request, 'user403');

    const create = await request.post(`${API}/api/books`, { data: newBook(), headers: bearer(auth.token) });
    const update = await request.put(`${API}/api/books/${book.id}`, { data: newBook(), headers: bearer(auth.token) });
    const del = await request.delete(`${API}/api/books/${book.id}`, { headers: bearer(auth.token) });
    expect([create.status(), update.status(), del.status()]).toEqual([403, 403, 403]);
  });

  test('TC-NEG-19 unknown book id returns 404', async ({ request }) => {
    const { auth } = await makeUser(request, 'nf');
    expect((await apiGetBook(request, auth.token, 99999999)).status()).toBe(404);
  });
});
