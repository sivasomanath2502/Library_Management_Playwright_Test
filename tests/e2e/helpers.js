import { expect } from '@playwright/test';

export const API = process.env.API_URL || 'http://localhost:8080';
export const ADMIN = { email: 'admin@library.com', password: 'Admin@123' };

export const uniq = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;
export const newUser = (prefix = 'user') => ({
  name: `Test ${prefix}`,
  email: `${prefix}${uniq()}@test.com`,
  password: 'Passw0rd!',
});
export const randomIsbn = () => String(Math.floor(1e12 + Math.random() * 9e12)); // 13 digits
export const newBook = (copies = 2) => ({
  title: `Book ${uniq()}`,
  author: 'Test Author',
  isbn: randomIsbn(),
  totalCopies: copies,
});

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

// ---------- API helpers (used for fast, reliable test setup and DB verification) ----------

export async function apiRegister(request, user) {
  const res = await request.post(`${API}/api/auth/register`, { data: user });
  expect(res.status(), 'register via API').toBe(201);
  return res.json();
}

export async function apiLogin(request, creds) {
  const res = await request.post(`${API}/api/auth/login`, { data: creds });
  expect(res.status(), 'login via API').toBe(200);
  return res.json();
}

export const adminAuth = (request) => apiLogin(request, ADMIN);

export async function apiCreateBook(request, adminToken, book = newBook()) {
  const res = await request.post(`${API}/api/books`, { data: book, headers: bearer(adminToken) });
  expect(res.status(), 'create book via API').toBe(201);
  return res.json();
}

export async function apiGetBook(request, token, id) {
  return request.get(`${API}/api/books/${id}`, { headers: bearer(token) });
}

export async function apiBorrow(request, token, bookId) {
  return request.post(`${API}/api/books/${bookId}/borrow`, { headers: bearer(token) });
}

export async function apiMyLoans(request, token) {
  const res = await request.get(`${API}/api/loans/me`, { headers: bearer(token) });
  return res.json();
}

export { bearer };

// ---------- UI helpers ----------

/** Put a session into localStorage without going through the login form. */
export async function seedSession(page, auth) {
  await page.goto('/login');
  await page.evaluate((a) => {
    localStorage.setItem('token', a.token);
    localStorage.setItem('user', JSON.stringify({ name: a.name, email: a.email, role: a.role }));
  }, auth);
}

export async function uiLogin(page, { email, password }) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}

export async function uiRegister(page, { name, email, password }) {
  await page.goto('/register');
  await page.getByTestId('register-name').fill(name);
  await page.getByTestId('register-email').fill(email);
  await page.getByTestId('register-password').fill(password);
  await page.getByTestId('register-submit').click();
}

export async function fillBookForm(page, { title, author, isbn, totalCopies }) {
  await page.getByTestId('book-title').fill(title);
  await page.getByTestId('book-author').fill(author);
  await page.getByTestId('book-isbn').fill(isbn);
  await page.getByTestId('book-copies').fill(String(totalCopies));
}

export const NETWORK_ERROR = 'Network error. Please check your connection and try again.';

/** Register + log in a fresh user through the API. Returns { creds, auth }. */
export async function createUser(request, prefix = 'user') {
  const creds = newUser(prefix);
  await apiRegister(request, creds);
  const auth = await apiLogin(request, { email: creds.email, password: creds.password });
  return { creds, auth };
}

// ---------- JWT crafting (for token edge cases) ----------
// Must match app.jwt.secret in backend/src/main/resources/application.properties.
// If you changed JWT_SECRET for the backend, export the same value before running the tests.
import { createHmac } from 'node:crypto';

export const DEFAULT_JWT_SECRET = 'change-this-secret-key-to-something-long-at-least-32-bytes';
const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

export function craftJwt({ sub, role = 'USER', expiresInSec = 3600, secret, alg = 'HS256' }) {
  const key = secret || process.env.JWT_SECRET || DEFAULT_JWT_SECRET;
  const now = Math.floor(Date.now() / 1000);
  const header = b64({ alg, typ: 'JWT' });
  const payload = b64({ sub, role, iat: now - 7200, exp: now + expiresInSec });
  const signature = alg === 'none' ? '' : createHmac('sha256', key).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}
