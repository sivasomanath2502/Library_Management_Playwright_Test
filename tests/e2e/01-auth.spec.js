import { test, expect } from '@playwright/test';
import { apiLogin, apiRegister, newUser, uiLogin, uiRegister } from './helpers.js';

test.describe('Authentication', () => {
  test('TC-AUTH-01 register a new user and land on the books page', async ({ page, request }) => {
    const user = newUser();
    await uiRegister(page, user);

    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByTestId('nav-user')).toContainText(user.name);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeTruthy();

    // DB check: the account really exists (login through the API succeeds)
    const auth = await apiLogin(request, { email: user.email, password: user.password });
    expect(auth.role).toBe('USER');
  });

  test('TC-AUTH-02 registration with empty fields shows required-field errors', async ({ page }) => {
    await page.goto('/register');
    await page.getByTestId('register-submit').click();

    await expect(page.getByTestId('error-name')).toHaveText('Name is required');
    await expect(page.getByTestId('error-email')).toHaveText('Email is required');
    await expect(page.getByTestId('error-password')).toHaveText('Password is required');
    await expect(page).toHaveURL(/\/register$/);
  });

  test('TC-AUTH-03 registration rejects an invalid email', async ({ page }) => {
    const user = newUser();
    await uiRegister(page, { ...user, email: 'not-an-email' });
    await expect(page.getByTestId('error-email')).toHaveText('Email must be valid');
    await expect(page).toHaveURL(/\/register$/);
  });

  test('TC-AUTH-04 registration rejects a password shorter than 8 characters', async ({ page }) => {
    const user = newUser();
    await uiRegister(page, { ...user, password: 'short' });
    await expect(page.getByTestId('error-password')).toHaveText('Password must be at least 8 characters');
  });

  test('TC-AUTH-05 registering an existing email is rejected by the server', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);

    await uiRegister(page, user);
    await expect(page.getByTestId('error-banner')).toContainText('already exists');
    await expect(page).toHaveURL(/\/register$/);
  });

  test('TC-AUTH-06 login with valid credentials', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);

    await uiLogin(page, user);
    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByTestId('books-table')).toBeVisible();
    await expect(page.getByTestId('nav-user')).toContainText('(USER)');
  });

  test('TC-AUTH-07 login with a wrong password fails', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);

    await uiLogin(page, { email: user.email, password: 'WrongPass123' });
    await expect(page.getByTestId('error-banner')).toHaveText('Invalid email or password');
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
  });

  test('TC-AUTH-08 login with an unknown email fails with the same message', async ({ page }) => {
    await uiLogin(page, { email: `nobody${Date.now()}@test.com`, password: 'Passw0rd!' });
    await expect(page.getByTestId('error-banner')).toHaveText('Invalid email or password');
  });

  test('TC-AUTH-09 login with empty fields shows required-field errors', async ({ page }) => {
    await page.goto('/login');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('error-email')).toHaveText('Email is required');
    await expect(page.getByTestId('error-password')).toHaveText('Password is required');
  });

  test('TC-AUTH-10 logout clears the session and protects pages again', async ({ page, request }) => {
    const user = newUser();
    await apiRegister(request, user);
    await uiLogin(page, user);
    await expect(page).toHaveURL(/\/books$/);

    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();

    await page.goto('/books');
    await expect(page).toHaveURL(/\/login$/);
  });
});
