import { test, expect } from '@playwright/test';
import { setLanguage } from './helpers.js';

// Fehlversuche bei der Anmeldung im echten Browser.
// Die Sperre selbst (5 Fehlversuche, 15 Minuten) und das Rate Limit prüfen die API-Tests (LoginProtectionTests).
// Hier wird die Antwort des Servers nachgestellt, weil eine echte Sperre ein Demo-Konto 15 Minuten lang blockieren
// und die übrigen Browser-Tests stören würde. Geprüft wird, was die Anmeldeseite daraus macht.

const LOGIN = '**/api/Auth/login';
const CORS = {
  'access-control-allow-origin': 'http://localhost:5176',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type,authorization',
};

// Beantwortet den Login (und die Vorabfrage des Browsers) mit einer festen Antwort
async function stubLogin(page, { status, body }) {
  let requests = 0;
  await page.route(LOGIN, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    requests += 1;
    return route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return () => requests;
}

async function submit(page, { password = 'Passwort', button = 'Einloggen', email = 'jemand@checkin.de', pw = 'Falsch123!' } = {}) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(password).fill(pw);
  await page.getByRole('button', { name: button }).click();
}

test.describe('Failed sign-in attempts', () => {
  test('several wrong passwords in a row always give the same plain error', async ({ page }) => {
    // Unbekannte Adresse: wird nie gesperrt, zeigt aber, dass jeder Versuch gleich beantwortet wird
    for (let i = 0; i < 5; i++) {
      await submit(page, { email: `unbekannt${i}@checkin.de` });
      await expect(page.getByText('Email oder Passwort falsch').last()).toBeVisible();
      await expect(page).toHaveURL(/\/login$/);
    }
    await expect(page.getByText(/gesperrt|Zu viele/)).toHaveCount(0);
  });

  test('a locked account shows the waiting time in minutes and stays on the login page', async ({ page }) => {
    const anzahl = await stubLogin(page, { status: 429, body: { code: 'locked', retryAfterSeconds: 14 * 60 + 30 } });

    await submit(page);

    await expect(page.getByText('Zu viele Fehlversuche. Das Konto ist gesperrt, bitte in 15 Min. erneut versuchen.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    expect(anzahl()).toBe(1);
  });

  test('the lock message is shown in English as well', async ({ page }) => {
    await setLanguage(page, 'en');
    await stubLogin(page, { status: 429, body: { code: 'locked', retryAfterSeconds: 120 } });

    await submit(page, { password: 'Password', button: 'Sign in' });

    await expect(page.getByText('Too many failed attempts. The account is locked, try again in 2 min.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('the rate limit of the server is explained as too many attempts', async ({ page }) => {
    await stubLogin(page, { status: 429, body: {} });

    await submit(page);

    await expect(page.getByText('Zu viele Anmeldeversuche. Bitte in einer Minute erneut versuchen.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a short remaining lock still names at least one minute', async ({ page }) => {
    await stubLogin(page, { status: 429, body: { code: 'locked', retryAfterSeconds: 4 } });

    await submit(page);

    await expect(page.getByText(/in 1 Min\. erneut versuchen/)).toBeVisible();
  });

  test('a server that cannot be reached gives the plain error, not a lock message', async ({ page }) => {
    await page.route(LOGIN, (route) => (route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: CORS }) : route.abort()));

    await submit(page);

    await expect(page.getByText('Email oder Passwort falsch')).toBeVisible();
    await expect(page.getByText(/gesperrt|Zu viele/)).toHaveCount(0);
  });

  test('after a lock the form is usable again', async ({ page }) => {
    await stubLogin(page, { status: 429, body: { code: 'locked', retryAfterSeconds: 60 } });
    await submit(page);
    await expect(page.getByText(/Das Konto ist gesperrt/)).toBeVisible();

    await expect(page.getByLabel('Email')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Einloggen' })).toBeEnabled();
  });
});
