// Baut aus den Allure-Ergebnissen ein eigenes Test-Dashboard als einzelne HTML-Datei:
//   npm run test:dashboard   (nach npm run test:report; wird dort automatisch aufgerufen)
// Eingaben:  allure-results/ (diese Läufe), allure-history.jsonl (frühere Läufe), frontend/coverage/coverage-summary.json,
//            npm audit und dotnet list package --vulnerable (Sicherheits-Scan)
// Ausgabe:   allure-report/checkin-dashboard.html, ohne externe Dateien oder Skripte
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const frontend = resolve(import.meta.dirname, '..');
const root = resolve(frontend, '..');
const resultsDir = join(root, 'allure-results');
const historyFile = join(root, 'allure-history.jsonl');
const coverageFile = join(frontend, 'coverage', 'coverage-summary.json');
const outDir = join(root, 'allure-report');
const outFile = join(outDir, 'checkin-dashboard.html');

const SUITES = [
  { key: 'xUnit.net', name: 'Backend (xUnit)' },
  { key: 'vitest', name: 'Frontend (Vitest)' },
  { key: 'playwright', name: 'Browser (Playwright)' },
];
const LAYERS = [
  { key: 'e2e', name: 'End-to-end' },
  { key: 'integration', name: 'Integration' },
  { key: 'unit', name: 'Unit' },
];

// ---------- Daten einlesen ----------
const label = (t, name) => t.labels?.find((l) => l.name === name)?.value;

const results = existsSync(resultsDir)
  ? readdirSync(resultsDir).filter((f) => f.endsWith('-result.json')).map((f) => JSON.parse(readFileSync(join(resultsDir, f), 'utf8')))
  : [];
if (results.length === 0) {
  console.error('Keine Ergebnisse in allure-results/. Zuerst: npm run test:report');
  process.exit(1);
}

const dauer = (t) => Math.max(0, (t.stop ?? t.start ?? 0) - (t.start ?? 0));
const istOk = (t) => t.status === 'passed';
const istFehler = (t) => t.status === 'failed' || t.status === 'broken';

// Zeitspanne einer Test-Gruppe von der ersten bis zur letzten Ausführung (die Tests laufen teilweise parallel)
const spanne = (liste) => (liste.length ? Math.max(...liste.map((t) => t.stop ?? 0)) - Math.min(...liste.map((t) => t.start ?? 0)) : 0);

const history = existsSync(historyFile)
  ? readFileSync(historyFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  : [];

function lauf(testResults, zeit) {
  const liste = Object.values(testResults);
  return {
    zeit,
    gesamt: liste.length,
    ok: liste.filter(istOk).length,
    fehler: liste.filter(istFehler).length,
    sonst: liste.filter((t) => !istOk(t) && !istFehler(t)).length,
    sekunden: SUITES.reduce((s, x) => s + spanne(liste.filter((t) => label(t, 'framework') === x.key)), 0) / 1000,
  };
}
const verlauf = history.slice(-15).map((h) => lauf(h.testResults ?? {}, h.timestamp));

// ---------- Kennzahlen ----------
const gesamt = results.length;
const ok = results.filter(istOk).length;
const fehler = results.filter(istFehler);
const quote = gesamt ? (ok / gesamt) * 100 : 0;

const proSuite = SUITES.map((s) => {
  const liste = results.filter((t) => label(t, 'framework') === s.key);
  return { ...s, anzahl: liste.length, ok: liste.filter(istOk).length, sekunden: spanne(liste) / 1000 };
});
const summeSekunden = proSuite.reduce((s, x) => s + x.sekunden, 0);

const proEbene = LAYERS.map((l) => {
  const liste = results.filter((t) => label(t, 'layer') === l.key);
  return { ...l, anzahl: liste.length, ok: liste.filter(istOk).length };
});

// Lesbare Gruppe eines Tests: Die Adapter legen Datei, Beschreibung und Klasse in unterschiedlichen Labels ab
const gruppe = (t) => {
  const fw = label(t, 'framework');
  if (fw === 'playwright') return label(t, 'subSuite') ?? label(t, 'suite') ?? '';
  if (fw === 'vitest') return label(t, 'suite') ?? label(t, 'parentSuite') ?? '';
  return label(t, 'subSuite') ?? label(t, 'suite') ?? '';
};

const langsamste = [...results].sort((a, b) => dauer(b) - dauer(a)).slice(0, 8).map((t) => ({
  name: t.name,
  gruppe: gruppe(t),
  suite: SUITES.find((s) => s.key === label(t, 'framework'))?.name ?? '',
  sekunden: dauer(t) / 1000,
}));

const barrierefreiheit = results.filter((t) => /accessibility/i.test(`${gruppe(t)} ${t.fullName ?? ''}`));

// Abdeckung (nur Frontend, das Backend misst keine)
let abdeckung = null;
if (existsSync(coverageFile)) {
  const z = JSON.parse(readFileSync(coverageFile, 'utf8')).total;
  abdeckung = { anweisungen: z.statements.pct, zweige: z.branches.pct, funktionen: z.functions.pct, zeilen: z.lines.pct };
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
  let gesamtFunde = 0;
  for (const projekt of ['backend/backend.csproj', 'backend.Tests/backend.Tests.csproj']) {
    try {
      const out = JSON.parse(lauft('dotnet', ['list', projekt, 'package', '--vulnerable', '--include-transitive', '--format', 'json'], root));
      for (const p of out.projects ?? [])
        for (const f of p.frameworks ?? [])
          for (const pk of [...(f.topLevelPackages ?? []), ...(f.transitivePackages ?? [])]) gesamtFunde += (pk.vulnerabilities ?? []).length;
    } catch {
      return null;
    }
  }
  return { gesamt: gesamtFunde };
}
const npm = npmScan();
const nuget = nugetScan();

// ---------- Metadaten ----------
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout.trim();
// In der CI ist HEAD bei Pull Requests ein losgelöster Merge-Commit, dort sagen die Umgebungsvariablen mehr
const branch = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || git('rev-parse', '--abbrev-ref', 'HEAD');
const commit = git('rev-parse', '--short', 'HEAD');
const lauf_url = process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  : null;
const erzeugt = new Date();

// ---------- HTML ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const prozent = (n, stellen = 0) => `${n.toFixed(stellen).replace(/\.0+$/, '')} %`;
const zeitText = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${s.toFixed(s < 10 ? 1 : 0)} s`);
const datum = (ms) => new Date(ms).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function pyramide() {
  const max = Math.max(...proEbene.map((e) => e.anzahl), 1);
  return proEbene.map((e) => {
    // Wurzel, damit die kleinen Ebenen lesbar bleiben; mindestens 45 % für Beschriftung und Quote
    const breite = Math.max(45, Math.round(Math.sqrt(e.anzahl / max) * 100));
    const q = e.anzahl ? (e.ok / e.anzahl) * 100 : 0;
    return `<div class="pyr ${e.key}" style="width:${breite}%"><span>${esc(e.name)} · ${e.anzahl}</span><small>${prozent(q)}</small></div>`;
  }).join('');
}

function suiteBalken() {
  const max = Math.max(...proSuite.map((s) => s.sekunden), 1);
  return proSuite.map((s) => `
    <div class="zeile"><span>${esc(s.name)}</span>
      <span class="spur"><i style="width:${Math.max(2, (s.sekunden / max) * 100)}%"></i></span>
      <b>${zeitText(s.sekunden)}</b></div>`).join('');
}

// Verlauf: zwei getrennte Diagramme mit eigener Skala statt einer Linie über den Balken.
// Oben die Anzahl der Tests je Lauf (gestapelt), unten die Dauer je Lauf als Fläche mit Punkten und Werten.
function verlaufSvg() {
  if (verlauf.length < 2) return '<p class="leer">The trend needs at least two runs. Run <code>npm run test:report</code> again.</p>';
  const n = verlauf.length;
  // Schmale Zeichenfläche: Auf dem Handy bleibt die Schrift dadurch gut lesbar (kaum verkleinert)
  const b = 360, links = 34, rechts = 10;
  const spalte = (b - links - rechts) / n;
  const mitte = (i) => links + spalte * i + spalte / 2;
  // Bei vielen Läufen nur jede n-te Beschriftung (immer der letzte Lauf), nur das Datum und nur den letzten Wert
  const dicht = n > 6;
  const schritt = Math.ceil(n / 5);
  const zeigeX = (i) => (n - 1 - i) % schritt === 0;
  // Beschriftungen am Rand nicht abschneiden
  const ankerFuer = (x) => (x > b - 50 ? 'end' : x < links + 20 ? 'start' : 'middle');
  const xLabel = (v) => (dicht ? datum(v.zeit).split(',')[0] : datum(v.zeit).replace(',', ''));

  // --- Oberes Diagramm: Tests je Lauf ---
  const h1 = 120, oben1 = 18, unten1 = 6;
  const maxTests = Math.max(...verlauf.map((v) => v.gesamt), 1);
  const y1 = (wert) => h1 - unten1 - (wert / maxTests) * (h1 - oben1 - unten1);
  const balken = verlauf.map((v, i) => {
    const w = Math.min(46, spalte * 0.55), x = mitte(i) - w / 2;
    const yOk = y1(v.ok), yFehler = y1(v.ok + v.fehler), ySonst = y1(v.ok + v.fehler + v.sonst);
    return `<rect x="${x}" y="${yOk}" width="${w}" height="${h1 - unten1 - yOk}" rx="3" fill="#10B981"/>`
      + (v.fehler ? `<rect x="${x}" y="${yFehler}" width="${w}" height="${yOk - yFehler}" fill="#EF4444"/>` : '')
      + (v.sonst ? `<rect x="${x}" y="${ySonst}" width="${w}" height="${yFehler - ySonst}" fill="#9CA3AF"/>` : '')
      // Fehlschläge sind im Verhältnis zur Gesamtzahl kaum zu sehen, deshalb steht die Zahl in Rot über dem Balken
      + (v.fehler ? `<text x="${mitte(i)}" y="${ySonst - 5}" text-anchor="middle" class="wert fehlt">${v.fehler} failed</text>`
        : (!dicht || i === n - 1 ? `<text x="${mitte(i)}" y="${ySonst - 5}" text-anchor="${ankerFuer(mitte(i))}" class="wert">${v.gesamt}</text>` : ''))
      + `<title>${esc(xLabel(v))}: ${v.ok} of ${v.gesamt} passed${v.fehler ? `, ${v.fehler} failed` : ''}</title>`;
  }).join('');
  const achse1 = [0, maxTests].map((t) => `<line x1="${links}" y1="${y1(t)}" x2="${b - rechts}" y2="${y1(t)}" class="gitter"/><text x="${links - 6}" y="${y1(t) + 3}" text-anchor="end" class="skala">${t}</text>`).join('');

  // --- Unteres Diagramm: Dauer je Lauf ---
  const h2 = 130, oben2 = 22, unten2 = 28;
  const maxSek = Math.max(...verlauf.map((v) => v.sekunden), 1) * 1.15;
  const y2 = (s) => h2 - unten2 - (s / maxSek) * (h2 - oben2 - unten2);
  const punkte = verlauf.map((v, i) => [mitte(i), y2(v.sekunden)]);
  const linie = punkte.map((p) => p.join(',')).join(' ');
  const flaeche = `${punkte[0][0]},${y2(0)} ${linie} ${punkte[n - 1][0]},${y2(0)}`;
  const punkteSvg = punkte.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === n - 1 ? 5 : 3.5}" class="dauer-punkt"/>`
    + (!dicht || i === n - 1 ? `<text x="${x}" y="${y - 9}" text-anchor="${ankerFuer(x)}" class="wert">${esc(zeitText(verlauf[i].sekunden))}</text>` : '')).join('');
  const xLabels = verlauf.map((v, i) => (zeigeX(i) ? `<text x="${mitte(i)}" y="${h2 - 8}" text-anchor="middle" class="skala">${esc(xLabel(v))}</text>` : '')).join('');
  const achse2 = `<line x1="${links}" y1="${y2(0)}" x2="${b - rechts}" y2="${y2(0)}" class="gitter"/><text x="${links - 6}" y="${y2(0) + 3}" text-anchor="end" class="skala">0</text>`;

  // --- Veränderung zum vorigen Lauf ---
  const letzter = verlauf[n - 1], vorher = verlauf[n - 2];
  const dSek = letzter.sekunden - vorher.sekunden;
  const dTests = letzter.gesamt - vorher.gesamt;
  const dText = (wert, einheit) => (wert === 0 ? `unchanged` : `${wert > 0 ? '+' : '−'}${einheit(Math.abs(wert))}`);
  const aenderung = `Last run vs. the run before: ${letzter.ok} of ${letzter.gesamt} passed (${dText(dTests, (x) => `${x} tests`)}), duration ${zeitText(letzter.sekunden)} (${dText(Math.round(dSek), zeitText)}).`;
  const beschr = verlauf.map((v) => `${datum(v.zeit)}: ${v.ok} of ${v.gesamt} passed, ${zeitText(v.sekunden)}`).join('; ');

  return `
  <p class="teil">Tests per run</p>
  <svg viewBox="0 0 ${b} ${h1}" role="img" aria-label="Tests per run: ${esc(beschr)}">${achse1}${balken}</svg>
  <p class="legende"><i style="background:#10B981"></i>passed <i style="background:#EF4444"></i>failed <i style="background:#9CA3AF"></i>skipped or unknown</p>
  <p class="teil">Duration per run</p>
  <svg viewBox="0 0 ${b} ${h2}" role="img" aria-label="Duration per run: ${esc(beschr)}">${achse2}<polygon points="${flaeche}" class="dauer-flaeche"/><polyline points="${linie}" class="dauer-linie"/>${punkteSvg}${xLabels}</svg>
  <p class="hinweis">${esc(aenderung)}</p>`;
}

function langsameTabelle() {
  return `<table><thead><tr><th scope="col">Test</th><th scope="col">Suite</th><th scope="col" class="zahl">Time</th></tr></thead><tbody>${
    langsamste.map((t) => `<tr><td>${esc(t.gruppe ? `${t.gruppe} · ${t.name}` : t.name)}</td><td>${esc(t.suite)}</td><td class="zahl">${t.sekunden.toFixed(1)} s</td></tr>`).join('')
  }</tbody></table>`;
}

function balkenWert(titel, wert) {
  return `<div class="zeile"><span>${esc(titel)}</span><span class="spur"><i class="gruen" style="width:${wert}%"></i></span><b>${prozent(wert, 1)}</b></div>`;
}

function fehlerListe() {
  if (fehler.length === 0) return '';
  return `<section class="karte fehler" aria-labelledby="h-fehler"><h2 id="h-fehler">${fehler.length} failed ${fehler.length === 1 ? 'test' : 'tests'}</h2><ul>${
    fehler.slice(0, 12).map((t) => `<li><b>${esc(t.name)}</b> <small>${esc(SUITES.find((s) => s.key === label(t, 'framework'))?.name ?? '')}</small><pre>${esc((t.statusDetails?.message ?? '').slice(0, 400))}</pre></li>`).join('')
  }</ul></section>`;
}

function qualitaet() {
  const teile = [];
  teile.push(`<li><span>Accessibility checks (axe)</span><b>${barrierefreiheit.filter(istOk).length} of ${barrierefreiheit.length} passed</b></li>`);
  teile.push(`<li><span>npm audit</span><b>${npm ? (npm.gesamt === 0 ? 'no findings' : `${npm.gesamt} findings (${npm.kritisch} high or critical)`) : 'not available'}</b></li>`);
  teile.push(`<li><span>NuGet vulnerabilities</span><b>${nuget ? (nuget.gesamt === 0 ? 'no findings' : `${nuget.gesamt} findings`) : 'not available'}</b></li>`);
  return `<ul class="liste">${teile.join('')}</ul>`;
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CheckIn test dashboard</title>
<style>
  :root { --bg:#F0FDFB; --karte:#fff; --rand:#D1E8E6; --text:#1A2E2D; --gedaempft:#4F6B6A; --nav:#263445; --primaer:#0F766E; --spur:#E3F4F1; --tabelle:#F6FBFA; --dauer:#B45309; --fehler:#B91C1C; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#0f1a1a; --karte:#17262b; --rand:#2a4046; --text:#E6F2F0; --gedaempft:#A9C2C0; --spur:#223a40; --tabelle:#1c2f34; --primaer:#2DD4BF; --dauer:#FBBF24; --fehler:#FCA5A5; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  header { background:var(--nav); color:#fff; padding:14px 24px; display:flex; flex-wrap:wrap; gap:8px 16px; align-items:center; }
  header h1 { margin:0; font-size:18px; font-weight:600; }
  header .meta { color:#E6EEF0; font-size:13px; flex:1; }
  header a { color:#99F6E4; font-size:13px; margin-left:12px; }
  .pille { font-size:12px; font-weight:600; padding:3px 12px; border-radius:999px; background:#047857; color:#fff; }
  .pille.rot { background:#B91C1C; }
  main { max-width:1100px; margin:0 auto; padding:20px 16px 32px; display:grid; gap:12px; }
  .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; }
  .kpi { background:var(--karte); border:1px solid var(--rand); border-left:4px solid var(--primaer); border-radius:10px; padding:10px 14px; }
  .kpi:nth-child(2) { border-left-color:#10B981; } .kpi:nth-child(3) { border-left-color:#F59E0B; } .kpi:nth-child(4) { border-left-color:var(--nav); }
  .kpi small { display:block; font-size:11px; letter-spacing:.05em; text-transform:uppercase; color:var(--gedaempft); }
  .kpi strong { font-size:26px; font-weight:600; }
  .raster { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:12px; }
  .karte { background:var(--karte); border:1px solid var(--rand); border-radius:12px; padding:14px 16px; }
  .karte h2 { margin:0 0 10px; font-size:12px; letter-spacing:.05em; text-transform:uppercase; color:var(--gedaempft); font-weight:600; }
  .pyr { margin:0 auto 5px; border-radius:5px; padding:6px 10px; display:flex; justify-content:space-between; gap:8px; font-size:13px; white-space:nowrap; }
  .pyr.e2e { background:#0F766E; color:#fff; } .pyr.integration { background:#5EEAD4; color:#042F2E; } .pyr.unit { background:#99F6E4; color:#042F2E; }
  .zeile { display:grid; grid-template-columns:130px 1fr 80px; gap:10px; align-items:center; font-size:13px; margin:7px 0; }
  .zeile b { text-align:right; font-weight:600; }
  .spur { background:var(--spur); border-radius:5px; height:10px; display:block; overflow:hidden; }
  .spur i { display:block; height:100%; background:#F59E0B; border-radius:5px; } .spur i.gruen { background:var(--primaer); }
  svg { width:100%; height:auto; color:var(--gedaempft); }
  svg text { fill:var(--gedaempft); font-size:11px; }
  svg text.wert { fill:var(--text); font-size:12px; font-weight:600; }
  svg text.fehlt { fill:var(--fehler); }
  svg .gitter { stroke:var(--rand); stroke-width:1; }
  svg .dauer-linie { fill:none; stroke:var(--dauer); stroke-width:2.5; stroke-linejoin:round; }
  svg .dauer-flaeche { fill:var(--dauer); opacity:.15; }
  svg .dauer-punkt { fill:var(--karte); stroke:var(--dauer); stroke-width:2.5; }
  .teil { margin:10px 0 2px; font-size:13px; font-weight:600; }
  .legende { display:flex; flex-wrap:wrap; gap:4px 14px; align-items:center; font-size:12px; color:var(--gedaempft); margin:2px 0 0; }
  .legende i { display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; vertical-align:-1px; }
  .hinweis, .leer { font-size:12px; color:var(--gedaempft); margin:8px 0 0; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th { text-align:left; font-weight:600; color:var(--gedaempft); font-size:12px; padding:4px 6px; border-bottom:1px solid var(--rand); }
  td { padding:5px 6px; border-bottom:1px solid var(--rand); } tr:nth-child(even) td { background:var(--tabelle); }
  .zahl { text-align:right; white-space:nowrap; }
  .liste { list-style:none; margin:0; padding:0; font-size:13px; }
  .liste li { display:flex; justify-content:space-between; gap:12px; padding:6px 0; border-bottom:1px solid var(--rand); } .liste li:last-child { border-bottom:0; }
  .fehler { border-color:#B91C1C; } .fehler ul { margin:0; padding-left:18px; } .fehler pre { white-space:pre-wrap; font-size:12px; background:var(--tabelle); padding:6px 8px; border-radius:6px; }
  code { background:var(--tabelle); padding:1px 5px; border-radius:4px; }
  footer { text-align:center; font-size:12px; color:var(--gedaempft); padding:0 16px 24px; }
  footer a, .karte a { color:var(--primaer); }
  @media (max-width:520px) { .zeile { grid-template-columns:100px 1fr 64px; } }
</style>
</head>
<body>
<header>
  <h1>CheckIn · Test dashboard</h1>
  <span class="meta">${esc(branch)} @ ${esc(commit)} · ${esc(erzeugt.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
  <span class="pille${fehler.length ? ' rot' : ''}">${fehler.length ? `${fehler.length} failed` : 'All passed'}</span>
  <nav aria-label="Reports"><a href="index.html">Test report</a>${lauf_url ? `<a href="${esc(lauf_url)}">CI run</a>` : ''}</nav>
</header>
<main>
  <section class="kpis" aria-label="Key figures">
    <div class="kpi"><small>Tests</small><strong>${gesamt}</strong></div>
    <div class="kpi"><small>Success rate</small><strong>${prozent(quote, quote === 100 ? 0 : 1)}</strong></div>
    <div class="kpi"><small>Duration</small><strong>${zeitText(summeSekunden)}</strong></div>
    <div class="kpi"><small>Frontend coverage</small><strong>${abdeckung ? prozent(abdeckung.anweisungen) : 'n/a'}</strong></div>
  </section>
  ${fehlerListe()}
  <div class="raster">
    <section class="karte" aria-labelledby="h-pyr"><h2 id="h-pyr">Testing pyramid</h2>${pyramide()}<p class="hinweis">A wider bar means more tests, the percentage is the success rate of the layer.</p></section>
    <section class="karte" aria-labelledby="h-dauer"><h2 id="h-dauer">Duration by suite</h2>${suiteBalken()}<p class="hinweis">Time from the first to the last test of a suite.</p></section>
  </div>
  <div class="raster">
    <section class="karte" aria-labelledby="h-verlauf"><h2 id="h-verlauf">Trend over the runs</h2>${verlaufSvg()}</section>
    <section class="karte" aria-labelledby="h-langsam"><h2 id="h-langsam">Slowest tests</h2>${langsameTabelle()}</section>
  </div>
  <section class="karte" aria-labelledby="h-qual"><h2 id="h-qual">Quality</h2>
    <div class="raster">
      <div>${abdeckung ? `${balkenWert('Statements', abdeckung.anweisungen)}${balkenWert('Branches', abdeckung.zweige)}${balkenWert('Functions', abdeckung.funktionen)}${balkenWert('Lines', abdeckung.zeilen)}<p class="hinweis">Frontend only, the backend does not measure coverage.</p>` : '<p class="leer">No coverage data. Run <code>npm run test:report</code>.</p>'}</div>
      <div>${qualitaet()}</div>
    </div>
  </section>
</main>
<footer>Generated by <code>npm run test:dashboard</code> from the Allure results. Details of every test: <a href="index.html">test report</a>.</footer>
</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, html);
console.log(`Dashboard: ${outFile}`);
