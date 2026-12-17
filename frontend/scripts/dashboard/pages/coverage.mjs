// Seite "Coverage": Abdeckung des Frontends je Datei und je Ordner (das Backend misst keine Abdeckung)
import { abdeckung, abdeckungDateien } from '../data.mjs';
import { esc, prozent, seite } from '../layout.mjs';

const SCHWELLE = 80; // darunter gilt eine Datei als schwach abgedeckt

const farbe = (p) => (p === null ? '' : p < 50 ? 'rot' : p < SCHWELLE ? 'schwach' : '');
// Balken und Wert stehen links in der Zelle, der Wert hat eine feste Breite: So bleiben die Balken untereinander ausgerichtet
const zelle = (p) => (p === null
  ? '<td class="pct gedaempft" data-wert="-1">n/a</td>'
  : `<td class="pct" data-wert="${p}"><span class="mini" aria-hidden="true"><i class="${farbe(p)}" style="width:${p}%"></i></span><span class="pw">${prozent(p, 1)}</span></td>`);

// Ordner-Zusammenfassung: Summen aus den Zählern der Dateien, nicht Mittelwerte der Prozente
function proOrdner() {
  const ordner = new Map();
  for (const d of abdeckungDateien) {
    const teile = d.datei.split('/');
    const name = teile.length > 2 ? `${teile[0]}/${teile[1]}` : teile[0];
    const o = ordner.get(name) ?? { name, dateien: 0, st: [0, 0], br: [0, 0], fn: [0, 0] };
    o.dateien++;
    for (const [feld, m] of [['st', d.m.statements], ['br', d.m.branches], ['fn', d.m.functions]]) { o[feld][0] += m.covered; o[feld][1] += m.total; }
    ordner.set(name, o);
  }
  const p = ([ok, ges]) => (ges ? (ok / ges) * 100 : null);
  return [...ordner.values()].map((o) => ({ ...o, st: p(o.st), br: p(o.br), fn: p(o.fn) })).sort((a, b) => a.name.localeCompare(b.name));
}

const SKRIPT = `
(() => {
  const tbody = document.querySelector('#dateien tbody'), anzahl = document.getElementById('anzahl');
  const zeilen = [...tbody.rows], original = zeilen.slice();
  const nurSchwach = document.getElementById('schwach'), q = document.getElementById('q');
  function filtern() {
    const text = q.value.trim().toLowerCase();
    let n = 0;
    for (const z of zeilen) {
      const zeigen = (!text || z.dataset.text.includes(text)) && (!nurSchwach.checked || z.dataset.schwach === '1');
      z.hidden = !zeigen; if (zeigen) n++;
    }
    anzahl.textContent = 'Showing ' + n + ' of ' + zeilen.length + ' files';
  }
  q.addEventListener('input', filtern); nurSchwach.addEventListener('change', filtern);
  // Sortieren: Klick auf eine Spaltenüberschrift (auf-, absteigend, dritter Klick = Ausgangsreihenfolge)
  for (const k of document.querySelectorAll('#dateien .sort')) {
    let richtung = 0;
    k.addEventListener('click', () => {
      for (const x of document.querySelectorAll('#dateien .sort')) if (x !== k) x.setAttribute('aria-sort', 'none');
      richtung = (richtung + 1) % 3;
      const i = Number(k.dataset.spalte);
      const wert = (z) => (i === 0 ? z.cells[0].textContent.toLowerCase() : Number(z.cells[i].dataset.wert));
      const liste = richtung === 0 ? original : zeilen.slice().sort((a, b) => {
        const x = wert(a), y = wert(b);
        return (x < y ? -1 : x > y ? 1 : 0) * (richtung === 1 ? 1 : -1);
      });
      tbody.append(...liste);
      k.setAttribute('aria-sort', richtung === 0 ? 'none' : richtung === 1 ? 'ascending' : 'descending');
    });
  }
  filtern();
})();
`;

export function coverageSeite() {
  if (!abdeckung) {
    return seite({ titel: 'Coverage', aktiv: 'coverage', inhalt: '<h2 class="seite">Coverage</h2><section class="karte"><p class="leer">No coverage data. Run <code>npm run test:report</code>.</p></section>' });
  }
  const s = abdeckung.summe;
  const kpi = (titel, m) => `<div class="kpi"><small>${titel}</small><strong>${prozent(m.pct, 1)}</strong><span>${m.covered} of ${m.total}</span></div>`;
  // Standardreihenfolge: schwächste Dateien zuerst
  const dateien = [...abdeckungDateien].sort((a, b) => (a.anweisungen ?? 101) - (b.anweisungen ?? 101) || a.datei.localeCompare(b.datei));
  const schwach = dateien.filter((d) => (d.anweisungen ?? 100) < SCHWELLE).length;

  const inhalt = `
  <h2 class="seite">Frontend coverage</h2>
  <section class="kpis" aria-label="Totals">
    ${kpi('Statements', s.statements)}${kpi('Branches', s.branches)}${kpi('Functions', s.functions)}${kpi('Lines', s.lines)}
  </section>
  <section class="karte" aria-labelledby="h-ordner"><h2 id="h-ordner">By folder</h2>
    <div class="tabelle"><table>
      <thead><tr><th scope="col">Folder</th><th scope="col" class="zahl">Files</th><th scope="col">Statements</th><th scope="col">Branches</th><th scope="col">Functions</th></tr></thead>
      <tbody>${proOrdner().map((o) => `<tr><td>${esc(o.name)}</td><td class="zahl">${o.dateien}</td>${zelle(o.st)}${zelle(o.br)}${zelle(o.fn)}</tr>`).join('')}</tbody>
    </table></div>
  </section>
  <section class="karte" aria-labelledby="h-dateien"><h2 id="h-dateien">By file</h2>
    <div class="filter">
      <label class="sr-only" for="q">Search files</label><input id="q" type="search" placeholder="Search files" autocomplete="off">
      <label><input type="checkbox" id="schwach"> Only files below ${SCHWELLE} % statements (${schwach})</label>
    </div>
    <p id="anzahl" class="hinweis" role="status" aria-live="polite">Showing ${dateien.length} of ${dateien.length} files</p>
    <div class="tabelle"><table id="dateien">
      <thead><tr>
        <th scope="col"><button type="button" class="sort" data-spalte="0">File</button></th>
        <th scope="col"><button type="button" class="sort" data-spalte="1">Statements</button></th>
        <th scope="col"><button type="button" class="sort" data-spalte="2">Branches</button></th>
        <th scope="col"><button type="button" class="sort" data-spalte="3">Functions</button></th>
        <th scope="col"><button type="button" class="sort" data-spalte="4">Lines</button></th>
        <th scope="col" class="zahl"><button type="button" class="sort" data-spalte="5">Uncovered statements</button></th>
      </tr></thead>
      <tbody>${dateien.map((d) => `<tr data-text="${esc(d.datei.toLowerCase())}" data-schwach="${(d.anweisungen ?? 100) < SCHWELLE ? 1 : 0}">
        <td>${esc(d.datei)}</td>${zelle(d.anweisungen)}${zelle(d.zweige)}${zelle(d.funktionen)}${zelle(d.zeilen)}<td class="zahl" data-wert="${d.offen}">${d.offen} of ${d.gesamt}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="hinweis">The report only counts the frontend (Vitest). Files without a value for branches or functions have none. Bars: green from ${SCHWELLE} %, amber below, red below 50 %.</p>
  </section>`;
  return seite({ titel: 'Coverage', aktiv: 'coverage', inhalt, skript: SKRIPT });
}
