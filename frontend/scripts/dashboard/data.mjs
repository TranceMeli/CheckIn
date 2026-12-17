// Liest alle Eingaben des Test-Dashboards und berechnet die Kennzahlen, die die Seiten gemeinsam brauchen.
// Eingaben: allure-results/ (dieser Lauf), allure-history.jsonl (frühere Läufe), frontend/coverage/coverage-summary.json,
//           npm audit und dotnet list package --vulnerable (Sicherheits-Scan)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const frontend = resolve(import.meta.dirname, '..', '..');
export const root = resolve(frontend, '..');
const resultsDir = join(root, 'allure-results');
const historyFile = join(root, 'allure-history.jsonl');
const coverageFile = join(frontend, 'coverage', 'coverage-summary.json');

export const SUITES = [
  { key: 'xUnit.net', name: 'Backend (xUnit)', kurz: 'Backend' },
  { key: 'vitest', name: 'Frontend (Vitest)', kurz: 'Frontend' },
  { key: 'playwright', name: 'Browser (Playwright)', kurz: 'Browser' },
];
export const LAYERS = [
  { key: 'e2e', name: 'End-to-end' },
  { key: 'integration', name: 'Integration' },
  { key: 'unit', name: 'Unit' },
];

export const label = (t, name) => t.labels?.find((l) => l.name === name)?.value;
export const dauer = (t) => Math.max(0, (t.stop ?? t.start ?? 0) - (t.start ?? 0));
export const istOk = (t) => t.status === 'passed';
export const istFehler = (t) => t.status === 'failed' || t.status === 'broken';

// Zeitspanne einer Test-Gruppe von der ersten bis zur letzten Ausführung (die Tests laufen teilweise parallel)
const spanne = (liste) => (liste.length ? Math.max(...liste.map((t) => t.stop ?? 0)) - Math.min(...liste.map((t) => t.start ?? 0)) : 0);

// Lesbare Gruppe eines Tests: Die Adapter legen Datei, Beschreibung und Klasse in unterschiedlichen Labels ab
export const gruppe = (t) => {
  const fw = label(t, 'framework');
  if (fw === 'playwright') return label(t, 'subSuite') ?? label(t, 'suite') ?? '';
  if (fw === 'vitest') return label(t, 'suite') ?? label(t, 'parentSuite') ?? '';
  return label(t, 'subSuite') ?? label(t, 'suite') ?? '';
};
export const suiteVon = (t) => SUITES.find((s) => s.key === label(t, 'framework'));

// ---------- Ergebnisse dieses Laufs ----------
export const results = existsSync(resultsDir)
  ? readdirSync(resultsDir).filter((f) => f.endsWith('-result.json')).map((f) => JSON.parse(readFileSync(join(resultsDir, f), 'utf8')))
  : [];
if (results.length === 0) {
  console.error('Keine Ergebnisse in allure-results/. Zuerst: npm run test:report');
  process.exit(1);
}

export const gesamt = results.length;
export const fehler = results.filter(istFehler);
export const quote = (results.filter(istOk).length / gesamt) * 100;

export const proSuite = SUITES.map((s) => {
  const liste = results.filter((t) => label(t, 'framework') === s.key);
  return { ...s, anzahl: liste.length, ok: liste.filter(istOk).length, sekunden: spanne(liste) / 1000 };
});
export const summeSekunden = proSuite.reduce((s, x) => s + x.sekunden, 0);

export const proEbene = LAYERS.map((l) => {
  const liste = results.filter((t) => label(t, 'layer') === l.key);
  return { ...l, anzahl: liste.length, ok: liste.filter(istOk).length };
});

export const langsamste = [...results].sort((a, b) => dauer(b) - dauer(a)).slice(0, 8).map((t) => ({
  name: t.name, gruppe: gruppe(t), suite: suiteVon(t)?.name ?? '', sekunden: dauer(t) / 1000,
}));

export const barrierefreiheit = results.filter((t) => /accessibility/i.test(`${gruppe(t)} ${t.fullName ?? ''}`));

// ---------- Frühere Läufe ----------
function laufVon(testResults, zeit) {
  const liste = Object.values(testResults);
  const sek = (s) => spanne(liste.filter((t) => label(t, 'framework') === s.key)) / 1000;
  return {
    zeit,
    ids: new Set(Object.keys(testResults)),
    gesamt: liste.length,
    ok: liste.filter(istOk).length,
    fehler: liste.filter(istFehler).length,
    sonst: liste.filter((t) => !istOk(t) && !istFehler(t)).length,
    proSuite: SUITES.map((s) => ({ ...s, sekunden: sek(s) })),
    sekunden: SUITES.reduce((summe, s) => summe + sek(s), 0),
  };
}
const historie = existsSync(historyFile)
  ? readFileSync(historyFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  : [];
export const alleLaeufe = historie.map((h) => laufVon(h.testResults ?? {}, h.timestamp));
export const verlauf = alleLaeufe.slice(-15);

// ---------- Abdeckung (nur Frontend, das Backend misst keine) ----------
export let abdeckung = null;
export let abdeckungDateien = [];
if (existsSync(coverageFile)) {
  const roh = JSON.parse(readFileSync(coverageFile, 'utf8'));
  const z = roh.total;
  abdeckung = { anweisungen: z.statements.pct, zweige: z.branches.pct, funktionen: z.functions.pct, zeilen: z.lines.pct, summe: z };
  const prefix = (frontend + '/').replace(/\\/g, '/');
  // json-summary liefert "Unknown" statt einer Zahl, wenn eine Datei keine Zweige oder Funktionen hat
  const pct = (m) => (typeof m.pct === 'number' ? m.pct : null);
  abdeckungDateien = Object.entries(roh)
    .filter(([pfad]) => pfad !== 'total')
    .map(([pfad, m]) => ({
      datei: pfad.replace(/\\/g, '/').replace(prefix, ''),
      anweisungen: pct(m.statements), zweige: pct(m.branches), funktionen: pct(m.functions), zeilen: pct(m.lines),
      offen: m.statements.total - m.statements.covered,
      gesamt: m.statements.total,
      m,
    }));
}

// ---------- Sicherheits-Scan ----------
function lauft(command, args, cwd) {
  // Ein Befehlsstring statt Argumentliste: npm und dotnet brauchen unter Windows die Shell
  const r = spawnSync([command, ...args].join(' '), { cwd, encoding: 'utf8', shell: true });
  return r.status === 0 || r.stdout ? r.stdout : null;
}
function npmScan() {
  try {
    const m = JSON.parse(lauft('npm', ['audit', '--json'], frontend)).metadata.vulnerabilities;
    return { gesamt: m.total, kritisch: m.critical + m.high };
  } catch {
    return null;
  }
}
function nugetScan() {
  let funde = 0;
  for (const projekt of ['backend/backend.csproj', 'backend.Tests/backend.Tests.csproj']) {
    try {
      const out = JSON.parse(lauft('dotnet', ['list', projekt, 'package', '--vulnerable', '--include-transitive', '--format', 'json'], root));
      for (const p of out.projects ?? [])
        for (const f of p.frameworks ?? [])
          for (const pk of [...(f.topLevelPackages ?? []), ...(f.transitivePackages ?? [])]) funde += (pk.vulnerabilities ?? []).length;
    } catch {
      return null;
    }
  }
  return { gesamt: funde };
}
export const npm = npmScan();
export const nuget = nugetScan();

// ---------- Metadaten ----------
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.trim();
// In der CI ist HEAD bei Pull Requests ein losgelöster Merge-Commit, dort sagen die Umgebungsvariablen mehr
export const branch = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || git('rev-parse', '--abbrev-ref', 'HEAD');
export const commit = git('rev-parse', '--short', 'HEAD');
export const laufUrl = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : null;
export const erzeugt = new Date();
