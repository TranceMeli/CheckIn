// Gemeinsamer Rahmen aller Dashboard-Seiten: Kopfleiste mit Navigation, Fußzeile, Stile und kleine Formatierer.
import { branch, commit, erzeugt, fehler, laufUrl } from './data.mjs';

export const SEITEN = [
  { key: 'dashboard', datei: 'checkin-dashboard.html', name: 'Dashboard' },
  { key: 'tests', datei: 'checkin-tests.html', name: 'Tests' },
  { key: 'coverage', datei: 'checkin-coverage.html', name: 'Coverage' },
  { key: 'runs', datei: 'checkin-runs.html', name: 'Runs' },
];

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const prozent = (n, stellen = 0) => `${n.toFixed(stellen).replace(/\.0+$/, '')} %`;
export const zeitText = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s` : `${s.toFixed(s < 10 ? 1 : 0)} s`);
export const datum = (ms) => new Date(ms).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const datumLang = (ms) => new Date(ms).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const STILE = `
  :root { --bg:#F0FDFB; --karte:#fff; --rand:#D1E8E6; --text:#1A2E2D; --gedaempft:#4F6B6A; --nav:#263445; --primaer:#0F766E; --spur:#E3F4F1; --tabelle:#F6FBFA; --dauer:#B45309; --fehler:#B91C1C; --knopf:#0F766E; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#0f1a1a; --karte:#17262b; --rand:#2a4046; --text:#E6F2F0; --gedaempft:#A9C2C0; --spur:#223a40; --tabelle:#1c2f34; --primaer:#2DD4BF; --dauer:#FBBF24; --fehler:#FCA5A5; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  :focus-visible { outline:2px solid var(--primaer); outline-offset:2px; }
  .sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  header { background:var(--nav); color:#fff; padding:14px 24px 10px; display:flex; flex-wrap:wrap; gap:8px 16px; align-items:center; }
  header h1 { margin:0; font-size:18px; font-weight:600; }
  header .meta { color:#E6EEF0; font-size:13px; flex:1; }
  .tabs { flex-basis:100%; display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; }
  .tabs a { color:#E6EEF0; font-size:14px; padding:6px 12px; border-radius:8px; text-decoration:none; }
  .tabs a:hover { background:rgba(255,255,255,.12); }
  .tabs a[aria-current="page"] { background:#0F766E; color:#fff; font-weight:600; }
  .tabs a.extern { color:#99F6E4; } .tabs a.rechts { margin-left:auto; }
  .tabs a.extern + a.extern { margin-left:0; }
  .pille { font-size:12px; font-weight:600; padding:3px 12px; border-radius:999px; background:#047857; color:#fff; }
  .pille.rot { background:#B91C1C; }
  main { max-width:1100px; margin:0 auto; padding:20px 16px 32px; display:grid; gap:12px; }
  h2.seite { margin:0; font-size:20px; font-weight:600; }
  .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:12px; margin-bottom:14px; }
  .kpi { background:var(--karte); border:1px solid var(--rand); border-left:4px solid var(--primaer); border-radius:10px; padding:10px 14px; }
  .kpi:nth-child(2) { border-left-color:#10B981; } .kpi:nth-child(3) { border-left-color:#F59E0B; } .kpi:nth-child(4) { border-left-color:var(--nav); }
  .kpi.gruen { border-left-color:#10B981; } .kpi.rot { border-left-color:#EF4444; } .kpi.gelb { border-left-color:#F59E0B; }
  .freigabe { display:flex; align-items:center; gap:12px; padding:14px 18px; margin-bottom:14px; border-radius:12px; border:1px solid; }
  .freigabe h2 { margin:0; font-size:18px; }
  .freigabe .sym { flex:none; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:700; border:2px solid currentColor; }
  .freigabe.ok { background:#D1FAE5; color:#065F46; border-color:#6EE7B7; } .freigabe.warn { background:#FEF3C7; color:#92400E; border-color:#FCD34D; } .freigabe.rot { background:#FEE2E2; color:#991B1B; border-color:#FCA5A5; }
  .trend { margin:0 0 14px; font-size:14px; } .trend span:first-child { color:var(--gedaempft); }
  h2.abschnitt { font-size:16px; margin:22px 0 10px; } h2.unter, .karte h2.unter { margin:22px 0 8px; }
  .links { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:6px 16px; font-size:14px; }
  .umgebung { margin:18px 0 0; font-size:13px; color:var(--gedaempft); } .umgebung summary { cursor:pointer; } .umgebung p { margin:8px 0 0; }
  .tag.warn { background:#FEF3C7; color:#92400E; }
  @media (prefers-color-scheme: dark) { .freigabe.ok { background:#064E3B; color:#A7F3D0; border-color:#047857; } .freigabe.warn { background:#451A03; color:#FDE68A; border-color:#92400E; } .freigabe.rot { background:#450A0A; color:#FECACA; border-color:#991B1B; } .tag.warn { background:#451A03; color:#FDE68A; } }
  .kpi small { display:block; font-size:11px; letter-spacing:.05em; text-transform:uppercase; color:var(--gedaempft); }
  .kpi strong { font-size:26px; font-weight:600; } .kpi span { display:block; font-size:12px; color:var(--gedaempft); }
  .raster { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:12px; }
  .karte { background:var(--karte); border:1px solid var(--rand); border-radius:12px; padding:14px 16px; }
  .karte h2 { margin:0 0 10px; font-size:12px; letter-spacing:.05em; text-transform:uppercase; color:var(--gedaempft); font-weight:600; }
  .pyr { margin:0 auto 5px; border-radius:5px; padding:6px 10px; display:flex; justify-content:space-between; gap:8px; font-size:13px; white-space:nowrap; }
  .pyr.e2e { background:#0F766E; color:#fff; } .pyr.integration { background:#5EEAD4; color:#042F2E; } .pyr.unit { background:#99F6E4; color:#042F2E; }
  .zeile { display:grid; grid-template-columns:130px 1fr 80px; gap:10px; align-items:center; font-size:13px; margin:7px 0; }
  .zeile b { text-align:right; font-weight:600; }
  .spur { background:var(--spur); border-radius:5px; height:10px; display:block; overflow:hidden; }
  .spur i { display:block; height:100%; background:#F59E0B; border-radius:5px; } .spur i.gruen { background:var(--primaer); } .spur i.rot { background:#EF4444; }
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
  .tabelle { overflow-x:auto; }
  table { width:100%; border-collapse:collapse; font-size:13px; }
  th { text-align:left; font-weight:600; color:var(--gedaempft); font-size:12px; padding:6px 8px; border-bottom:1px solid var(--rand); white-space:nowrap; }
  td { padding:6px 8px; border-bottom:1px solid var(--rand); vertical-align:top; } tbody tr:nth-child(even) td { background:var(--tabelle); }
  .zahl { text-align:right; white-space:nowrap; }
  .sort { font:inherit; color:inherit; background:none; border:0; padding:0; cursor:pointer; font-weight:600; }
  /* Die Pfeile sind nur Zierde: Der Text nach dem Schrägstrich ist leer, damit Screenreader sie nicht vorlesen (aria-sort sagt die Richtung) */
  .sort::after { content:" \\2195"; content:" \\2195" / ""; opacity:.6; }
  .sort[aria-sort="ascending"]::after { content:" \\2191"; content:" \\2191" / ""; opacity:1; }
  .sort[aria-sort="descending"]::after { content:" \\2193"; content:" \\2193" / ""; opacity:1; }
  .liste { list-style:none; margin:0; padding:0; font-size:13px; }
  .liste li { display:flex; justify-content:space-between; gap:12px; padding:6px 0; border-bottom:1px solid var(--rand); } .liste li:last-child { border-bottom:0; }
  .fehler { border-color:#B91C1C; } .fehler ul { margin:0; padding-left:18px; } .fehler pre, td pre { white-space:pre-wrap; font-size:12px; background:var(--tabelle); padding:6px 8px; border-radius:6px; margin:6px 0 0; }
  code { background:var(--tabelle); padding:1px 5px; border-radius:4px; }
  .filter { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:10px; }
  .filter input[type=search], .filter select { height:36px; border:1.5px solid var(--rand); border-radius:8px; background:var(--karte); color:var(--text); padding:0 10px; font:inherit; font-size:13px; }
  .filter input[type=search] { flex:1; min-width:180px; }
  .segment { display:inline-flex; border:1.5px solid var(--rand); border-radius:8px; overflow:hidden; }
  .segment button { font:inherit; font-size:13px; padding:7px 12px; border:0; background:var(--karte); color:var(--gedaempft); cursor:pointer; }
  .segment button[aria-pressed="true"] { background:var(--knopf); color:#fff; font-weight:600; }
  .punkt { display:inline-block; width:9px; height:9px; border-radius:50%; margin-right:6px; vertical-align:0; }
  .punkt.ok { background:#10B981; } .punkt.fehl { background:#EF4444; } .punkt.sonst { background:#9CA3AF; }
  .tag { display:inline-block; font-size:11px; padding:1px 8px; border-radius:999px; background:var(--spur); color:var(--text); white-space:nowrap; }
  .tag.ok { background:#D1FAE5; color:#065F46; } .tag.fehl { background:#FEE2E2; color:#991B1B; }
  .tag.e2e { background:#0F766E; color:#fff; } .tag.integration { background:#5EEAD4; color:#042F2E; } .tag.unit { background:#99F6E4; color:#042F2E; }
  @media (prefers-color-scheme: dark) { .tag.ok { background:#064E3B; color:#A7F3D0; } .tag.fehl { background:#450A0A; color:#FECACA; } }
  .mini { display:inline-block; width:70px; height:8px; background:var(--spur); border-radius:4px; vertical-align:middle; margin-right:8px; overflow:hidden; }
  .mini i { display:block; height:100%; background:var(--primaer); } .mini i.schwach { background:#F59E0B; } .mini i.rot { background:#EF4444; }
  td.pct { white-space:nowrap; } .pw { display:inline-block; min-width:3.9em; text-align:right; }
  .gedaempft { color:var(--gedaempft); } td.nowrap { white-space:nowrap; }
  footer { text-align:center; font-size:12px; color:var(--gedaempft); padding:0 16px 24px; }
  footer a, .karte a, .trend a { color:var(--primaer); }
  @media (max-width:520px) { .zeile { grid-template-columns:100px 1fr 64px; } header { padding:12px 16px 8px; } }
`;

// Eine Seite mit Kopfleiste, Navigation und Fußzeile; "skript" ist optionales Inline-JavaScript der Seite
export function seite({ titel, aktiv, inhalt, skript = '' }) {
  const tabs = SEITEN.map((s) => `<a href="${s.datei}"${s.key === aktiv ? ' aria-current="page"' : ''}>${s.name}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CheckIn test dashboard · ${esc(titel)}</title>
<style>${STILE}</style>
</head>
<body>
<header>
  <h1>CheckIn · Test dashboard</h1>
  <span class="meta">${esc(branch)} @ ${esc(commit)} · ${esc(erzeugt.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</span>
  <span class="pille${fehler.length ? ' rot' : ''}">${fehler.length ? `${fehler.length} failed` : 'All passed'}</span>
  <nav class="tabs" aria-label="Pages">${tabs}<a class="extern rechts" href="index.html">Allure test report</a>${laufUrl ? `<a class="extern" href="${esc(laufUrl)}">CI run</a>` : ''}</nav>
</header>
<main>
${inhalt}
</main>
<footer>Generated by <code>npm run test:dashboard</code> from the Allure results. Steps, attachments and traces of every test: <a href="index.html">Allure test report</a>.</footer>
${skript ? `<script>${skript}</script>` : ''}
</body>
</html>
`;
}
