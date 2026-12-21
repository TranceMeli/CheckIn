// Startseite: Freigabe-Status, Kennzahlen, aktuelle Fehler und Ergebnisse je Bereich, darunter die Diagramme
import {
  abdeckung, barrierefreiheit, fehler, gesamt, gruppe, istOk, langsamste, laufUrl, nuget, npm, proEbene, proSuite, quote, results, suiteVon, summeSekunden, verlauf,
} from '../data.mjs';
import { datum, esc, prozent, seite, zeitText } from '../layout.mjs';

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
  const dText = (wert, einheit) => (wert === 0 ? 'unchanged' : `${wert > 0 ? '+' : '−'}${einheit(Math.abs(wert))}`);
  const aenderung = `Last run vs. the run before: ${letzter.ok} of ${letzter.gesamt} passed (${dText(dTests, (x) => `${x} tests`)}), duration ${zeitText(letzter.sekunden)} (${dText(Math.round(dSek), zeitText)}).`;
  const beschr = verlauf.map((v) => `${datum(v.zeit)}: ${v.ok} of ${v.gesamt} passed, ${zeitText(v.sekunden)}`).join('; ');

  return `
  <p class="teil">Tests per run</p>
  <svg viewBox="0 0 ${b} ${h1}" role="img" aria-label="Tests per run: ${esc(beschr)}">${achse1}${balken}</svg>
  <p class="legende"><i style="background:#10B981"></i>passed <i style="background:#EF4444"></i>failed <i style="background:#9CA3AF"></i>skipped or unknown</p>
  <p class="teil">Duration per run</p>
  <svg viewBox="0 0 ${b} ${h2}" role="img" aria-label="Duration per run: ${esc(beschr)}">${achse2}<polygon points="${flaeche}" class="dauer-flaeche"/><polyline points="${linie}" class="dauer-linie"/>${punkteSvg}${xLabels}</svg>
  <p class="hinweis">${esc(aenderung)} <a href="checkin-runs.html">All runs</a></p>`;
}

function langsameTabelle() {
  return `<div class="tabelle"><table><thead><tr><th scope="col">Test</th><th scope="col">Suite</th><th scope="col" class="zahl">Time</th></tr></thead><tbody>${
    langsamste.map((t) => `<tr><td>${esc(t.gruppe ? `${t.gruppe} · ${t.name}` : t.name)}</td><td>${esc(t.suite)}</td><td class="zahl">${t.sekunden.toFixed(1)} s</td></tr>`).join('')
  }</tbody></table></div><p class="hinweis"><a href="checkin-tests.html">All ${gesamt} tests</a></p>`;
}

function balkenWert(titel, wert) {
  return `<div class="zeile"><span>${esc(titel)}</span><span class="spur"><i class="gruen" style="width:${wert}%"></i></span><b>${prozent(wert, 1)}</b></div>`;
}

// Ab dieser Abdeckung gilt das Frontend als ausreichend getestet (gleiche Schwelle wie auf der Coverage-Seite)
const SCHWELLE = 80;
const uebersprungen = results.filter((t) => !istOk(t) && !fehler.includes(t)).length;
const flaky = results.filter((t) => t.flaky === true);

// Freigabe-Empfehlung: Fehler sperren, zu geringe Abdeckung verlangt einen Blick, sonst frei
function freigabe() {
  if (fehler.length) return { stufe: 'rot', text: `Release not recommended: ${fehler.length} ${fehler.length === 1 ? 'test' : 'tests'} failed` };
  if (abdeckung && abdeckung.anweisungen < SCHWELLE) return { stufe: 'warn', text: `Check before release: frontend coverage is below ${SCHWELLE} %` };
  return { stufe: 'ok', text: `Release recommended: all ${gesamt} tests passed` };
}

function trendZeile() {
  const letzte = verlauf.slice(-5);
  if (letzte.length < 2) return '';
  const q = (v) => (v.gesamt ? (v.ok / v.gesamt) * 100 : 0);
  const zahl = (x) => prozent(x, x === 100 ? 0 : 1);
  const dauern = letzte.map((v) => zeitText(v.sekunden)).join(' → ');
  return `<p class="trend"><span>Last ${letzte.length} runs:</span> ${letzte.map((v) => zahl(q(v))).join(' → ')} <span class="gedaempft">· duration ${esc(dauern)}</span> <a href="checkin-runs.html">All runs</a></p>`;
}

function fehlerBereich() {
  if (fehler.length === 0) return '<p class="leer">No failures in this run. Failed tests appear here first, with their message.</p>';
  return `<div class="tabelle"><table><thead><tr><th scope="col">Test</th><th scope="col">Area</th><th scope="col">Message</th></tr></thead><tbody>${
    fehler.slice(0, 12).map((t) => `<tr><td>${esc(gruppe(t) ? `${gruppe(t)} · ${t.name}` : t.name)}</td><td>${esc(suiteVon(t)?.name ?? '')}</td><td><pre>${esc((t.statusDetails?.message ?? '').slice(0, 300))}</pre></td></tr>`).join('')
  }</tbody></table></div><p class="hinweis"><a href="checkin-tests.html">Open the list of tests</a> · <a href="index.html">Allure test report</a></p>`;
}

function stufeFuer(q) { return q >= 100 ? 'ok' : q >= 95 ? 'warn' : 'fehl'; }
const stufeText = { ok: 'green', warn: 'yellow', fehl: 'red' };

function bereiche() {
  const zeile = (name, anzahl, wert) => {
    const stufe = stufeFuer(wert);
    return `<tr><td>${esc(name)}</td><td class="zahl">${anzahl ?? '–'}</td><td class="zahl">${prozent(wert, wert === 100 ? 0 : 1)}</td><td><span class="tag ${stufe}">${stufeText[stufe]}</span></td></tr>`;
  };
  const suiten = proSuite.map((s) => zeile(s.name, s.anzahl, s.anzahl ? (s.ok / s.anzahl) * 100 : 0)).join('');
  const axe = barrierefreiheit.length ? zeile('of which accessibility (axe)', barrierefreiheit.length, (barrierefreiheit.filter(istOk).length / barrierefreiheit.length) * 100) : '';
  const abd = abdeckung ? `<tr><td>Frontend coverage (statements)</td><td class="zahl">–</td><td class="zahl">${prozent(abdeckung.anweisungen, 1)}</td><td><span class="tag ${abdeckung.anweisungen >= SCHWELLE ? 'ok' : 'warn'}">${abdeckung.anweisungen >= SCHWELLE ? 'green' : 'yellow'}</span></td></tr>` : '';
  return `<div class="tabelle"><table><thead><tr><th scope="col">Area</th><th scope="col" class="zahl">Tests</th><th scope="col" class="zahl">Pass rate</th><th scope="col">Status</th></tr></thead><tbody>${suiten}${axe}${abd}</tbody></table></div>`;
}

function flakyBereich() {
  if (flaky.length === 0) return '<p class="leer">No unstable tests reported in this run.</p>';
  return `<ul class="liste">${flaky.map((t) => `<li><span>${esc(gruppe(t) ? `${gruppe(t)} · ${t.name}` : t.name)}</span><b>${esc(suiteVon(t)?.name ?? '')}</b></li>`).join('')}</ul>`;
}

function qualitaet() {
  const teile = [];
  teile.push(`<li><span>Accessibility checks (axe)</span><b>${barrierefreiheit.filter(istOk).length} of ${barrierefreiheit.length} passed</b></li>`);
  teile.push(`<li><span>npm audit</span><b>${npm ? (npm.gesamt === 0 ? 'no findings' : `${npm.gesamt} findings (${npm.kritisch} high or critical)`) : 'not available'}</b></li>`);
  teile.push(`<li><span>NuGet vulnerabilities</span><b>${nuget ? (nuget.gesamt === 0 ? 'no findings' : `${nuget.gesamt} findings`) : 'not available'}</b></li>`);
  return `<ul class="liste">${teile.join('')}</ul>`;
}

export function dashboardSeite() {
  const f = freigabe();
  const symbol = { ok: '✓', warn: '!', rot: '✕' }[f.stufe];
  const inhalt = `
  <section class="freigabe ${f.stufe}" aria-labelledby="h-frei"><span class="sym" aria-hidden="true">${symbol}</span><h2 id="h-frei">${esc(f.text)}</h2></section>
  <section class="kpis" aria-label="Key figures">
    <div class="kpi"><small>Total</small><strong>${gesamt}</strong></div>
    <div class="kpi gruen"><small>Passed</small><strong>${gesamt - fehler.length - uebersprungen}</strong><span>${prozent(quote, quote === 100 ? 0 : 1)}</span></div>
    <div class="kpi ${fehler.length ? 'rot' : 'gruen'}"><small>Failed</small><strong>${fehler.length}</strong></div>
    <div class="kpi"><small>Skipped</small><strong>${uebersprungen}</strong></div>
    <div class="kpi ${flaky.length ? 'gelb' : ''}"><small>Flaky</small><strong>${flaky.length}</strong></div>
    <div class="kpi gelb"><small>Duration</small><strong>${zeitText(summeSekunden)}</strong></div>
  </section>
  ${trendZeile()}
  <section class="karte" aria-labelledby="h-fehler"><h2 id="h-fehler">Current failures</h2>${fehlerBereich()}</section>
  <div class="raster">
    <section class="karte" aria-labelledby="h-bereiche"><h2 id="h-bereiche">Results by area</h2>${bereiche()}</section>
    <section class="karte" aria-labelledby="h-flaky"><h2 id="h-flaky">Flaky tests</h2>${flakyBereich()}
      <h2 id="h-links" class="unter">Quick links</h2>
      <ul class="links"><li><a href="index.html">Allure test report</a></li><li><a href="checkin-tests.html">All tests</a></li><li><a href="checkin-coverage.html">Coverage by file</a></li><li><a href="checkin-runs.html">History of runs</a></li>${laufUrl ? `<li><a href="${esc(laufUrl)}">CI run</a></li>` : ''}</ul>
    </section>
  </div>
  <h2 class="abschnitt">More detail</h2>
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
      <div>${abdeckung ? `${balkenWert('Statements', abdeckung.anweisungen)}${balkenWert('Branches', abdeckung.zweige)}${balkenWert('Functions', abdeckung.funktionen)}${balkenWert('Lines', abdeckung.zeilen)}<p class="hinweis">Frontend only, the backend does not measure coverage. <a href="checkin-coverage.html">Coverage by file</a></p>` : '<p class="leer">No coverage data. Run <code>npm run test:report</code>.</p>'}</div>
      <div>${qualitaet()}</div>
    </div>
  </section>
  <details class="umgebung"><summary>Test environment</summary>
    <p>Browser tests: Chromium, German and English. Runtime: Node ${esc(process.version)}, ${esc(process.platform)}. Test data: seed data of the app (fictional employees). Backend tests run against SQL Server (LocalDB locally, SQL Server 2022 container in CI).</p>
  </details>`;
  return seite({ titel: 'Dashboard', aktiv: 'dashboard', inhalt });
}
