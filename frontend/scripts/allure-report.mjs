// Führt alle Tests mit Allure-Ergebnissen aus und erzeugt einen gemeinsamen Bericht.
//   npm run test:report              Backend, Frontend und Browser-Tests
//   npm run test:report -- --no-e2e  ohne Browser-Tests (brauchen LocalDB)
//   npm run test:report -- --report-only  nur den Bericht aus vorhandenen Ergebnissen neu bauen
// Der Bericht landet in allure-report/ im Repository-Hauptordner, die Rohdaten in allure-results/.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const frontend = resolve(import.meta.dirname, '..');
const root = resolve(frontend, '..');
const results = join(root, 'allure-results');
const report = join(root, 'allure-report');
const ohneE2e = process.argv.includes('--no-e2e');
const nurBericht = process.argv.includes('--report-only');

rmSync(report, { recursive: true, force: true });
if (!nurBericht) {
  rmSync(results, { recursive: true, force: true });
  mkdirSync(results, { recursive: true });
}

// Test-Ebene für die Testpyramide und die Dauer-Diagramme: Die Adapter setzen sie nicht selbst,
// deshalb ergänzen wir das Label "layer" aus dem Framework (und beim Backend aus dem Namensraum).
function ebeneHinzufuegen() {
  for (const datei of readdirSync(results).filter((f) => f.endsWith('-result.json'))) {
    const pfad = join(results, datei);
    const ergebnis = JSON.parse(readFileSync(pfad, 'utf8'));
    const label = (name) => ergebnis.labels?.find((l) => l.name === name)?.value;
    if (label('layer')) continue;
    let ebene = null;
    if (label('framework') === 'vitest') ebene = 'unit';
    else if (label('framework') === 'playwright') ebene = 'e2e';
    else if (label('framework') === 'xUnit.net') ebene = (label('suite') ?? '').includes('Integration') ? 'integration' : 'unit';
    if (!ebene) continue;
    ergebnis.labels = [...(ergebnis.labels ?? []), { name: 'layer', value: ebene }];
    writeFileSync(pfad, JSON.stringify(ergebnis));
  }
}

// Allure.Xunit liest den Ergebnisordner aus einer Konfigurationsdatei, deren Pfad in ALLURE_CONFIG steht
const configDir = mkdtempSync(join(tmpdir(), 'checkin-allure-'));
const xunitConfig = join(configDir, 'allureConfig.json');
writeFileSync(xunitConfig, JSON.stringify({ allure: { directory: results } }));

function run(titel, command, args, cwd, env = {}) {
  console.log(`\n=== ${titel} ===`);
  const ergebnis = spawnSync([command, ...args].join(' '), { cwd, stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  return { titel, ok: ergebnis.status === 0 };
}

const laeufe = nurBericht ? [] : [
  run('Backend (xUnit)', 'dotnet', ['test', 'backend.Tests/backend.Tests.csproj'], root, { ALLURE_CONFIG: xunitConfig }),
  run('Frontend (Vitest)', 'npx', ['vitest', 'run', '--coverage'], frontend, { ALLURE_RESULTS_DIR: results }),
];
if (!ohneE2e && !nurBericht) {
  laeufe.push(run('Browser (Playwright)', 'npx', ['playwright', 'test'], frontend, { ALLURE_RESULTS_DIR: results }));
}

// Der Bericht entsteht auch dann, wenn ein Lauf fehlgeschlagen ist: Dort will man ihn am meisten sehen
console.log('\n=== Allure-Bericht ===');
ebeneHinzufuegen();
const bericht = spawnSync(`npx allure generate "${results}" --config allurerc.mjs --clean`, {
  cwd: frontend, stdio: 'inherit', shell: true,
});
rmSync(configDir, { recursive: true, force: true });

// Eigenes Dashboard aus denselben Ergebnissen (Allure-Bericht und Historie sind jetzt fertig)
const dashboard = bericht.status === 0
  ? spawnSync('node scripts/test-dashboard.mjs', { cwd: frontend, stdio: 'inherit', shell: true })
  : { status: 1 };

console.log('\nErgebnis:');
for (const l of laeufe) console.log(`  ${l.ok ? 'ok    ' : 'FEHLER'} ${l.titel}`);
if (bericht.status === 0) console.log(`\nBericht: ${join(report, 'index.html')}\nDashboard: ${join(report, 'checkin-dashboard.html')}\nAnsehen: cd frontend && npx allure open ../allure-report`);
process.exit(laeufe.every((l) => l.ok) && bericht.status === 0 && dashboard.status === 0 ? 0 : 1);
