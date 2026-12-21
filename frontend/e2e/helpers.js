import { expect } from '@playwright/test';

// Demo-Zugänge aus den Seed-Daten (nur in der Umgebung "Development" vorhanden).
// Die Passwörter stehen nicht im Repository: Sie kommen aus E2E_ADMIN_PASSWORD und E2E_EMPLOYEE_PASSWORD
// (lokal aus frontend/.env.e2e, in der CI werden sie je Lauf zufällig erzeugt). playwright.config.js gibt dieselben
// Werte als Seed:AdminPassword und Seed:EmployeePassword an die API weiter.
function passwort(name) {
  const wert = process.env[name];
  if (!wert) throw new Error(`${name} ist nicht gesetzt. Siehe frontend/.env.e2e.example`);
  return wert;
}
export const ADMIN = { email: 'admin@checkin.de', get password() { return passwort('E2E_ADMIN_PASSWORD'); } };
export const MITARBEITER = { email: 'l.mueller@checkin.de', get password() { return passwort('E2E_EMPLOYEE_PASSWORD'); } };

// Beschriftungen der Anmeldeseite je Sprache
const ANMELDUNG = {
  de: { password: 'Passwort', submit: 'Einloggen' },
  en: { password: 'Password', submit: 'Sign in' },
};

// Stellt die Sprache vor dem ersten Laden ein (so wie der Schalter sie im Browser speichert).
// Gilt bei jedem Laden dieser Seite, zum Prüfen des Schalters selbst bitte den Schalter klicken.
export async function setLanguage(page, lang) {
  await page.addInitScript((l) => window.localStorage.setItem('checkin.lang', l), lang);
}

export async function login(page, { email, password }, lang = 'de') {
  if (lang !== 'de') await setLanguage(page, lang);
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(ANMELDUNG[lang].password).fill(password);
  await page.getByRole('button', { name: ANMELDUNG[lang].submit }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

// Die Seite rendert Haupt- und Tab-Navigation, nur eine davon ist sichtbar.
export const hauptnavigation = (page, lang = 'de') =>
  page.getByRole('navigation', { name: lang === 'de' ? 'Hauptnavigation' : 'Main navigation', exact: true });
