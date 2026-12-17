// Baut aus den Allure-Ergebnissen das eigene Test-Dashboard: vier eigenständige HTML-Seiten ohne externe Dateien.
//   npm run test:dashboard   (nach npm run test:report; wird dort automatisch aufgerufen)
// Ausgabe in allure-report/: checkin-dashboard.html, checkin-tests.html, checkin-coverage.html, checkin-runs.html
// Daten:     scripts/dashboard/data.mjs      Eingaben lesen und Kennzahlen berechnen
// Rahmen:    scripts/dashboard/layout.mjs    Kopfleiste, Navigation, Stile
// Seiten:    scripts/dashboard/pages/*.mjs   je eine Seite
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './dashboard/data.mjs';
import { SEITEN } from './dashboard/layout.mjs';
import { coverageSeite } from './dashboard/pages/coverage.mjs';
import { dashboardSeite } from './dashboard/pages/dashboard.mjs';
import { runsSeite } from './dashboard/pages/runs.mjs';
import { testsSeite } from './dashboard/pages/tests.mjs';

const outDir = join(root, 'allure-report');
mkdirSync(outDir, { recursive: true });

const seiten = { dashboard: dashboardSeite, tests: testsSeite, coverage: coverageSeite, runs: runsSeite };
for (const s of SEITEN) {
  writeFileSync(join(outDir, s.datei), seiten[s.key]());
  console.log(`Dashboard: ${join(outDir, s.datei)}`);
}
