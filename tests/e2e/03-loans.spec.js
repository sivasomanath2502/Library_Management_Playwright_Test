import { test, expect } from '@playwright/test';
import {
  API, adminAuth, apiBorrow, apiCreateBook, apiGetBook, apiLogin, apiMyLoans, apiRegister,
  bearer, newBook, newUser, seedSession,
} from './helpers.js';

async function makeUser(request, prefix) {
  const u = newUser(prefix);
  await apiRegister(request, u);
  return apiLogin(request, u);
}

test.describe('Borrow and return', () => {
  let admin;
  test.beforeEach(async ({ request }) => {
    admin = await adminAuth(request);
  });

  test('TC-LOAN-01 borrowing reduces availability and appears in My Loans', async ({ page, request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const user = await makeUser(request, 'borrow');

    await seedSession(page, user);
    await page.goto('/books');
    await page.getByTestId(`borrow-${book.id}`).click();

    await expect(page.getByTestId('success-banner')).toContainText(`You borrowed "${book.title}"`);
    await expect(page.getByTestId(`book-available-${book.id}`)).toHaveText('1 / 2');

    await page.getByTestId('nav-loans').click();
    await expect(page.getByTestId('loans-table')).toContainText(book.title);

    const stored = await (await apiGetBook(request, user.token, book.id)).json();
    expect(stored.availableCopies).toBe(1);
  });

  test('TC-LOAN-02 returning a book restores availability', async ({ page, request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const user = await makeUser(request, 'return');
    expect((await apiBorrow(request, user.token, book.id)).status()).toBe(201);
    const [loan] = await apiMyLoans(request, user.token);

    await seedSession(page, user);
    await page.goto('/loans');
    await page.getByTestId(`return-${loan.id}`).click();

    await expect(page.getByTestId('success-banner')).toContainText('You returned');
    await expect(page.getByTestId(`loan-returned-${loan.id}`)).not.toHaveText('-');
    await expect(page.getByTestId(`return-${loan.id}`)).toHaveCount(0);

    const stored = await (await apiGetBook(request, user.token, book.id)).json();
    expect(stored.availableCopies).toBe(2);
  });

  test('TC-LOAN-03 borrowing the same book twice is rejected', async ({ page, request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const user = await makeUser(request, 'twice');

    await seedSession(page, user);
    await page.goto('/books');
    await page.getByTestId(`borrow-${book.id}`).click();
    await expect(page.getByTestId('success-banner')).toBeVisible();

    await page.getByTestId(`borrow-${book.id}`).click();
    await expect(page.getByTestId('error-banner')).toContainText('already borrowed');
    await expect(page.getByTestId(`book-available-${book.id}`)).toHaveText('1 / 2');
  });

  test('TC-LOAN-04 borrow button is disabled when no copies are left, and the API refuses too', async ({ page, request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(1));
    const first = await makeUser(request, 'first');
    const second = await makeUser(request, 'second');
    expect((await apiBorrow(request, first.token, book.id)).status()).toBe(201);

    await seedSession(page, second);
    await page.goto('/books');
    await expect(page.getByTestId(`borrow-${book.id}`)).toBeDisabled();
    await expect(page.getByTestId(`book-available-${book.id}`)).toHaveText('0 / 1');

    // Client-side bypass: call the API directly
    const res = await apiBorrow(request, second.token, book.id);
    expect(res.status()).toBe(409);
    expect((await res.json()).message).toContain('No copies');
  });

  test('TC-LOAN-05 a user cannot return someone else\'s loan', async ({ request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const owner = await makeUser(request, 'owner');
    const other = await makeUser(request, 'other');
    await apiBorrow(request, owner.token, book.id);
    const [loan] = await apiMyLoans(request, owner.token);

    const res = await request.post(`${API}/api/loans/${loan.id}/return`, { headers: bearer(other.token) });
    expect(res.status()).toBe(403);

    const still = await apiMyLoans(request, owner.token);
    expect(still[0].returnedAt).toBeNull();
  });

  test('TC-LOAN-06 returning an already returned loan is rejected', async ({ request }) => {
    const book = await apiCreateBook(request, admin.token, newBook(2));
    const user = await makeUser(request, 'dbl');
    await apiBorrow(request, user.token, book.id);
    const [loan] = await apiMyLoans(request, user.token);

    const first = await request.post(`${API}/api/loans/${loan.id}/return`, { headers: bearer(user.token) });
    expect(first.status()).toBe(200);
    const second = await request.post(`${API}/api/loans/${loan.id}/return`, { headers: bearer(user.token) });
    expect(second.status()).toBe(409);
  });

  test('TC-LOAN-07 a new user sees the empty My Loans state', async ({ page, request }) => {
    const user = await makeUser(request, 'empty');
    await seedSession(page, user);
    await page.goto('/loans');
    await expect(page.getByTestId('no-loans')).toBeVisible();
  });
});
