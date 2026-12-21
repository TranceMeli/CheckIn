import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Lokale Zugangsdaten der Demo-Konten aus frontend/.env.e2e (nicht im Repository, Vorlage: .env.e2e.example).
// Bereits gesetzte Umgebungsvariablen haben Vorrang, in der CI erzeugt der Workflow sie je Lauf zufällig.
if (existsSync(new URL('./.env.e2e', import.meta.url))) process.loadEnvFile(new URL('./.env.e2e', import.meta.url));

// E2E-Tests laufen gegen die echte App: API (https://localhost:7005) und Vite-Dev-Server.
// Die API-Adresse ist im Frontend fest verdrahtet, und CORS erlaubt nur die Ports 5173, 5174 und 5176.
// Daher feste Ports (strictPort). Eine laufende API wird lokal wiederverwendet, das Frontend nie.
export default defineConfig({
  testDir: './e2e',
  // Alle Tests teilen sich eine Datenbank, deshalb nacheinander ausführen.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Allure-Ergebnisse nur auf Wunsch (npm run test:report setzt ALLURE_RESULTS_DIR)
  reporter: [
    ['list'],
    ...(process.env.CI ? [['html', { open: 'never' }]] : []),
    ...(process.env.ALLURE_RESULTS_DIR ? [['allure-playwright', { resultsDir: process.env.ALLURE_RESULTS_DIR }]] : []),
  ],
  use: {
    baseURL: 'http://localhost:5176',
    // Die Entwicklungs-API nutzt das selbstsignierte dotnet-Zertifikat.
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    locale: 'de-DE',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Lokal startet das Launch-Profil "https". In der CI (Linux, ohne Browser) laufen Umgebung und Adressen
      // über Umgebungsvariablen, siehe .github/workflows/ci.yml.
      command: process.env.CI
        ? 'dotnet run --project ../backend --no-launch-profile'
        : 'dotnet run --project ../backend --launch-profile https',
      url: 'https://localhost:7005/swagger/index.html',
      // Die Browser-Tests melden sich oft von derselben Adresse an: Das Rate Limit am Login wird hier angehoben
      env: {
        RateLimiting__LoginPerMinute: '100000',
        // Die API legt die Demo-Konten mit diesen Passwörtern an (nur in der Umgebung Development, nur beim ersten Start)
        Seed__AdminPassword: process.env.E2E_ADMIN_PASSWORD ?? '',
        Seed__EmployeePassword: process.env.E2E_EMPLOYEE_PASSWORD ?? '',
      },
      ignoreHTTPSErrors: true,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --port 5176 --strictPort',
      url: 'http://localhost:5176',
      // Nie einen fremden Server auf dem Port wiederverwenden: Es soll genau diese App getestet werden.
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
