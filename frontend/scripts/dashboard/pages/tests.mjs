// Seite "Tests": alle Tests als durchsuchbare, filterbare und sortierbare Liste.
// Die Zeilen stehen fertig im HTML, das Skript blendet sie nur aus. Ohne JavaScript bleibt die ganze Liste sichtbar.
import { LAYERS, SUITES, dauer, fehler, gesamt, gruppe, istFehler, istOk, label, results, suiteVon } from '../data.mjs';
import { esc, seite } from '../layout.mjs';

const LANGSAM = 2; // ab so vielen Sekunden gilt ein Test als langsam

const zeilen = results
  .map((t) => ({
    status: istOk(t) ? 'passed' : istFehler(t) ? 'failed' : 'other',
    name: t.name,
    gruppe: gruppe(t),
    suite: suiteVon(t),
    ebene: label(t, 'layer') ?? '',
    sekunden: dauer(t) / 1000,
    meldung: t.statusDetails?.message ?? '',
  }))
  // Fehlschläge zuerst, danach nach Suite und Name
  .sort((a, b) => (a.status === 'failed') !== (b.status === 'failed') ? (a.status === 'failed' ? -1 : 1)
    : (SUITES.indexOf(a.suite) - SUITES.indexOf(b.suite)) || `${a.gruppe}${a.name}`.localeCompare(`${b.gruppe}${b.name}`));

const langsamAnzahl = zeilen.filter((z) => z.sekunden >= LANGSAM).length;

function zeile(z) {
  const statusText = z.status === 'passed' ? 'Passed' : z.status === 'failed' ? 'Failed' : 'Skipped';
  const punkt = z.status === 'passed' ? 'ok' : z.status === 'failed' ? 'fehl' : 'sonst';
  const text = `${z.gruppe} ${z.name} ${z.suite?.name ?? ''}`.toLowerCase();
  return `<tr data-suite="${esc(z.suite?.key ?? '')}" data-ebene="${esc(z.ebene)}" data-status="${z.status}" data-slow="${z.sekunden >= LANGSAM ? 1 : 0}" data-zeit="${z.sekunden}" data-text="${esc(text)}">
    <td class="nowrap"><span class="punkt ${punkt}" aria-hidden="true"></span>${statusText}</td>
    <td>${esc(z.gruppe ? `${z.gruppe} · ${z.name}` : z.name)}${z.status === 'failed' ? `<details open><summary>Failure message</summary><pre>${esc(z.meldung.slice(0, 600))}</pre></details>` : ''}</td>
    <td>${esc(z.suite?.kurz ?? '')}</td>
    <td>${z.ebene ? `<span class="tag ${esc(z.ebene)}">${esc(z.ebene)}</span>` : ''}</td>
    <td class="zahl">${z.sekunden.toFixed(z.sekunden < 10 ? 2 : 1)} s</td>
  </tr>`;
}

const SKRIPT = `
(() => {
  const q = document.getElementById('q'), suite = document.getElementById('suite'), ebene = document.getElementById('ebene');
  const knoepfe = [...document.querySelectorAll('.segment button')];
  const tbody = document.querySelector('#tests tbody'), anzahl = document.getElementById('anzahl');
  const zeilen = [...tbody.rows];
  let status = '';
  function filtern() {
    const text = q.value.trim().toLowerCase();
    let sichtbar = 0;
    for (const z of zeilen) {
      const d = z.dataset;
      const zeigen = (!text || d.text.includes(text)) && (!suite.value || d.suite === suite.value) && (!ebene.value || d.ebene === ebene.value)
        && (!status || (status === 'slow' ? d.slow === '1' : d.status === status));
      z.hidden = !zeigen;
      if (zeigen) sichtbar++;
    }
    anzahl.textContent = 'Showing ' + sichtbar + ' of ' + zeilen.length + ' tests';
  }
  q.addEventListener('input', filtern); suite.addEventListener('change', filtern); ebene.addEventListener('change', filtern);
  for (const k of knoepfe) k.addEventListener('click', () => {
    status = k.dataset.status;
    for (const x of knoepfe) x.setAttribute('aria-pressed', String(x === k));
    filtern();
  });
  // Sortieren nach Zeit (auf- und absteigend), ein dritter Klick stellt die Ausgangsreihenfolge wieder her
  const sortKnopf = document.getElementById('sortZeit');
  const original = zeilen.slice();
  let richtung = 0;
  sortKnopf.addEventListener('click', () => {
    richtung = (richtung + 1) % 3;
    const liste = richtung === 0 ? original : zeilen.slice().sort((a, b) => (a.dataset.zeit - b.dataset.zeit) * (richtung === 1 ? -1 : 1));
    tbody.append(...liste);
    sortKnopf.setAttribute('aria-sort', richtung === 0 ? 'none' : richtung === 1 ? 'descending' : 'ascending');
  });
  filtern();
})();
`;

export function testsSeite() {
  const optionen = (liste) => liste.map((o) => `<option value="${esc(o.key)}">${esc(o.name)}</option>`).join('');
  const inhalt = `
  <h2 class="seite">All tests</h2>
  <section class="karte" aria-label="List of tests">
    <div class="filter" role="search">
      <label class="sr-only" for="q">Search tests</label><input id="q" type="search" placeholder="Search tests" autocomplete="off">
      <label class="sr-only" for="suite">Suite</label><select id="suite"><option value="">All suites</option>${optionen(SUITES)}</select>
      <label class="sr-only" for="ebene">Layer</label><select id="ebene"><option value="">All layers</option>${optionen(LAYERS)}</select>
      <div class="segment" role="group" aria-label="Status">
        <button type="button" data-status="" aria-pressed="true">All ${gesamt}</button>
        <button type="button" data-status="failed" aria-pressed="false">Failed ${fehler.length}</button>
        <button type="button" data-status="slow" aria-pressed="false">Slow (${LANGSAM} s or more) ${langsamAnzahl}</button>
      </div>
    </div>
    <p id="anzahl" class="hinweis" role="status" aria-live="polite">Showing ${gesamt} of ${gesamt} tests</p>
    <div class="tabelle">
      <table id="tests">
        <thead><tr><th scope="col">Status</th><th scope="col">Test</th><th scope="col">Suite</th><th scope="col">Layer</th><th scope="col" class="zahl"><button type="button" class="sort" id="sortZeit" aria-label="Sort by time">Time</button></th></tr></thead>
        <tbody>${zeilen.map(zeile).join('')}</tbody>
      </table>
    </div>
    <p class="hinweis">Steps, attachments and Playwright traces of a test are in the <a href="index.html">Allure test report</a>.</p>
  </section>`;
  return seite({ titel: 'Tests', aktiv: 'tests', inhalt, skript: SKRIPT });
}
