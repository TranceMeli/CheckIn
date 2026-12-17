import { defineConfig } from "allure";

// Konfiguration für den Allure-Testbericht, erzeugt mit: npm run test:report
// Jede Test-Art ist eine eigene "Environment"-Ansicht, erkannt am Framework-Label des Adapters.
// Die Diagramme (Pyramide, Verlauf, Qualität) stehen im eigenen Dashboard: scripts/test-dashboard.mjs
const framework = (name) => ({ labels }) => labels.some((l) => l.name === "framework" && l.value === name);

export default defineConfig({
  name: "CheckIn tests",
  output: "../allure-report",
  // Frühere Läufe: Allure schreibt jeden Lauf hierhin, das eigene Dashboard liest den Verlauf daraus
  historyPath: "../allure-history.jsonl",
  appendHistory: true,
  environments: {
    backend: { name: "Backend (xUnit)", matcher: framework("xUnit.net") },
    frontend: { name: "Frontend (Vitest)", matcher: framework("vitest") },
    browser: { name: "Browser (Playwright)", matcher: framework("playwright") },
  },
  plugins: {
    awesome: {
      options: {
        reportLanguage: "en",
      },
    },
  },
});
