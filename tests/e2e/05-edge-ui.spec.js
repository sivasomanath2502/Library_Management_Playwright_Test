import { test, expect } from '@playwright/test';
import {
  adminAuth, apiCreateBook, apiMyLoans, apiGetBook, craftJwt, createUser, fillBookForm,
  newBook, seedSession, uiLogin, uniq,
} from './helpers.js';

test.describe('Edge: browser behaviour', () => {
  test('TC-EDGE-19 an expired token sends the user back to login with a session-expired notice', async ({ page, request }) => {
    const { auth } = await createUser(request, 'uiexp');
    await seedSession(page, { ...auth, token: craftJwt({ sub: auth.email, expiresInSec: -60 }) });

    await page.goto('/books');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('login-reason')).toContainText('session has expired');
  });

  test('TC-EDGE-20 a server-side length error is shown next to the field (title over 200 characters)', async ({ page, request }) => {
    const admin = await adminAuth(request);
    await seedSession(page, admin);
    await page.goto('/admin/books/new');
    await fillBookForm(page, { ...newBook(), title: 'T'.repeat(201) });
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-title')).toHaveText('Title must be at most 200 characters');
    await expect(page).toHaveURL(/\/admin\/books\/new$/);
  });

  test('TC-EDGE-21 a name made only of spaces is treated as empty', async ({ page }) => {
    await page.goto('/register');
    await page.getByTestId('register-name').fill('     ');
    await page.getByTestId('register-email').fill(`space${uniq()}@test.com`);
    await page.getByTestId('register-password').fill('Passw0rd!');
    await page.getByTestId('register-submit').click();

    await expect(page.getByTestId('error-name')).toHaveText('Name is required');
    await expect(page).toHaveURL(/\/register$/);
  });

  test('TC-EDGE-22 HTML in a book title is shown as text and never runs', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const title = `<img src=x onerror=alert(1)> ${uniq()}`;
    const book = await apiCreateBook(request, admin.token, { ...newBook(), title });
    const { auth } = await createUser(request, 'xss');

    let dialogSeen = false;
    page.on('dialog', (d) => { dialogSeen = true; d.dismiss(); });
    await seedSession(page, auth);
    await page.goto('/books');

    await expect(page.getByTestId(`book-title-${book.id}`)).toHaveText(title);
    expect(dialogSeen).toBe(false);
  });

  test('TC-EDGE-23 non-English text and emoji display correctly', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const title = `पुस्तक 📚 ${uniq()}`;
    const book = await apiCreateBook(request, admin.token, { ...newBook(), title });
    await seedSession(page, admin);
    await page.goto('/books');
    await expect(page.getByTestId(`book-title-${book.id}`)).toHaveText(title);
  });

  test('TC-EDGE-24 double-clicking Borrow creates only one loan', async ({ page, request }) => {
    const admin = await adminAuth(request);
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const { auth } = await createUser(request, 'dbl');
    await seedSession(page, auth);
    await page.goto('/books');

    await page.getByTestId(`borrow-${book.id}`).dblclick();
    await page.waitForTimeout(1500); // let both requests finish

    const active = (await apiMyLoans(request, auth.token)).filter((l) => !l.returnedAt);
    expect(active).toHaveLength(1);
    const stored = await (await apiGetBook(request, auth.token, book.id)).json();
    expect(stored.availableCopies).toBe(1);
  });

  test('TC-EDGE-25 the session survives a page reload', async ({ page, request }) => {
    const { creds, auth } = await createUser(request, 'reload');
    await uiLogin(page, creds);
    await expect(page).toHaveURL(/\/books$/);

    await page.reload();
    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByTestId('nav-user')).toContainText(auth.name);
    await expect(page.getByTestId('books-table')).toBeVisible();
  });

  test('TC-EDGE-26 the Back button after logout does not show protected pages', async ({ page, request }) => {
    const { creds } = await createUser(request, 'back');
    await uiLogin(page, creds);
    await expect(page).toHaveURL(/\/books$/);
    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('books-table')).toHaveCount(0);
  });

  test('TC-EDGE-27 editing a book id that does not exist shows a clear error', async ({ page, request }) => {
    const admin = await adminAuth(request);
    await seedSession(page, admin);
    await page.goto('/admin/books/99999999/edit');
    await expect(page.getByTestId('error-banner')).toContainText('Book not found');
  });

  test('TC-EDGE-28 searching for quotes and SQL text shows an empty result, not an error', async ({ page, request }) => {
    const { auth } = await createUser(request, 'sqlsearch');
    await seedSession(page, auth);
    await page.goto('/books');

    await page.getByTestId('search-input').fill("'; DROP TABLE books;--");
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('no-books')).toBeVisible();
    await expect(page.getByTestId('error-banner')).toHaveCount(0);

    await page.getByTestId('search-input').fill('');
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('books-table')).toBeVisible();
  });
});
