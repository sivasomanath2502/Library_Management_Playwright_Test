import { test, expect } from '@playwright/test';
import {
  adminAuth, apiBorrow, apiCreateBook, apiGetBook, apiLogin, apiRegister, API, bearer,
  fillBookForm, newBook, newUser, seedSession,
} from './helpers.js';

test.describe('Book management (admin)', () => {
  let admin;
  test.beforeEach(async ({ request }) => {
    admin = await adminAuth(request);
  });

  test('TC-BOOK-01 admin adds a book and it is stored in the database', async ({ page, request }) => {
    const book = newBook(3);
    await seedSession(page, admin);
    await page.goto('/admin/books/new');
    await fillBookForm(page, book);
    await page.getByTestId('book-submit').click();

    await expect(page).toHaveURL(/\/books$/);
    const row = page.locator('tr', { hasText: book.title });
    await expect(row).toContainText(book.isbn);
    await expect(row).toContainText('3 / 3');

    const res = await request.get(`${API}/api/books?q=${encodeURIComponent(book.title)}`, { headers: bearer(admin.token) });
    const found = await res.json();
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ isbn: book.isbn, totalCopies: 3, availableCopies: 3 });
  });

  test('TC-BOOK-02 add-book form shows required-field errors', async ({ page }) => {
    await seedSession(page, admin);
    await page.goto('/admin/books/new');
    await page.getByTestId('book-copies').fill('');
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-title')).toHaveText('Title is required');
    await expect(page.getByTestId('error-author')).toHaveText('Author is required');
    await expect(page.getByTestId('error-isbn')).toHaveText('ISBN is required');
    await expect(page.getByTestId('error-totalCopies')).toHaveText('Total copies is required');
  });

  test('TC-BOOK-03 add-book form rejects bad ISBN and copy counts', async ({ page }) => {
    const book = newBook();
    await seedSession(page, admin);
    await page.goto('/admin/books/new');

    await fillBookForm(page, { ...book, isbn: '12ab', totalCopies: 0 });
    await page.getByTestId('book-submit').click();
    await expect(page.getByTestId('error-isbn')).toHaveText('ISBN must be 10 or 13 digits');
    await expect(page.getByTestId('error-totalCopies')).toHaveText('Total copies must be at least 1');

    await page.getByTestId('book-copies').fill('1001');
    await page.getByTestId('book-submit').click();
    await expect(page.getByTestId('error-totalCopies')).toHaveText('Total copies must be at most 1000');
  });

  test('TC-BOOK-04 duplicate ISBN is rejected by the server', async ({ page, request }) => {
    const existing = await apiCreateBook(request, admin.token);
    await seedSession(page, admin);
    await page.goto('/admin/books/new');
    await fillBookForm(page, { ...newBook(), isbn: existing.isbn });
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-banner')).toContainText('ISBN already exists');
    await expect(page).toHaveURL(/\/admin\/books\/new$/);
  });

  test('TC-BOOK-05 admin edits a book and the change is persisted', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token, newBook(2));
    await seedSession(page, admin);
    await page.goto(`/admin/books/${created.id}/edit`);

    await expect(page.getByTestId('book-title')).toHaveValue(created.title); // form is pre-filled
    const newTitle = `${created.title} (2nd ed)`;
    await page.getByTestId('book-title').fill(newTitle);
    await page.getByTestId('book-copies').fill('5');
    await page.getByTestId('book-submit').click();

    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByTestId(`book-title-${created.id}`)).toHaveText(newTitle);
    await expect(page.getByTestId(`book-available-${created.id}`)).toHaveText('5 / 5');

    const stored = await (await apiGetBook(request, admin.token, created.id)).json();
    expect(stored).toMatchObject({ title: newTitle, totalCopies: 5, availableCopies: 5 });
  });

  test('TC-BOOK-06 cannot reduce total copies below the number currently borrowed', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token, newBook(2));
    for (const p of ['edita', 'editb']) {
      const u = newUser(p);
      await apiRegister(request, u);
      const a = await apiLogin(request, u);
      expect((await apiBorrow(request, a.token, created.id)).status()).toBe(201);
    }

    await seedSession(page, admin);
    await page.goto(`/admin/books/${created.id}/edit`);
    await page.getByTestId('book-copies').fill('1');
    await page.getByTestId('book-submit').click();

    await expect(page.getByTestId('error-banner')).toContainText('currently borrowed');
    const stored = await (await apiGetBook(request, admin.token, created.id)).json();
    expect(stored.totalCopies).toBe(2);
  });

  test('TC-BOOK-07 admin deletes a book', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token);
    await seedSession(page, admin);
    await page.goto('/books');

    page.once('dialog', (d) => d.accept());
    await page.getByTestId(`delete-${created.id}`).click();

    await expect(page.getByTestId('success-banner')).toContainText('Deleted');
    await expect(page.getByTestId(`book-row-${created.id}`)).toHaveCount(0);
    expect((await apiGetBook(request, admin.token, created.id)).status()).toBe(404);
  });

  test('TC-BOOK-08 cancelling the delete confirmation keeps the book', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token);
    await seedSession(page, admin);
    await page.goto('/books');

    page.once('dialog', (d) => d.dismiss());
    await page.getByTestId(`delete-${created.id}`).click();

    await expect(page.getByTestId(`book-row-${created.id}`)).toBeVisible();
    expect((await apiGetBook(request, admin.token, created.id)).status()).toBe(200);
  });

  test('TC-BOOK-09 a currently borrowed book cannot be deleted', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token);
    const u = newUser('del');
    await apiRegister(request, u);
    const a = await apiLogin(request, u);
    await apiBorrow(request, a.token, created.id);

    await seedSession(page, admin);
    await page.goto('/books');
    page.once('dialog', (d) => d.accept());
    await page.getByTestId(`delete-${created.id}`).click();

    await expect(page.getByTestId('error-banner')).toContainText('currently borrowed');
    await expect(page.getByTestId(`book-row-${created.id}`)).toBeVisible();
  });

  test('TC-BOOK-10 search filters by title and shows an empty state', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token);
    await seedSession(page, admin);
    await page.goto('/books');

    await page.getByTestId('search-input').fill(created.title);
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId(`book-row-${created.id}`)).toBeVisible();
    await expect(page.locator('[data-testid^="book-row-"]')).toHaveCount(1);

    await page.getByTestId('search-input').fill(`zzz-no-match-${Date.now()}`);
    await page.getByTestId('search-button').click();
    await expect(page.getByTestId('no-books')).toBeVisible();
  });

  test('TC-BOOK-11 regular users do not see admin controls', async ({ page, request }) => {
    const created = await apiCreateBook(request, admin.token);
    const u = newUser('plain');
    await apiRegister(request, u);
    const a = await apiLogin(request, u);

    await seedSession(page, a);
    await page.goto('/books');
    await expect(page.getByTestId(`borrow-${created.id}`)).toBeVisible();
    await expect(page.getByTestId(`edit-${created.id}`)).toHaveCount(0);
    await expect(page.getByTestId(`delete-${created.id}`)).toHaveCount(0);
    await expect(page.getByTestId('nav-add-book')).toHaveCount(0);
  });
});
