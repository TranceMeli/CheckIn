// Seite "Runs": Tabelle aller bisher gespeicherten Läufe (Historie), neueste zuerst
import { SUITES, alleLaeufe } from '../data.mjs';
import { datumLang, esc, prozent, seite, zeitText } from '../layout.mjs';

const MAX = 50;

const aenderung = (wert, einheit) => (wert === 0 ? '<span class="gedaempft">no change</span>' : `${wert > 0 ? '+' : '−'}${einheit(Math.abs(wert))}`);

export function runsSeite() {
  const laeufe = alleLaeufe.slice(-MAX);
  if (laeufe.length === 0) {
    return seite({ titel: 'Runs', aktiv: 'runs', inhalt: '<h2 class="seite">Runs</h2><section class="karte"><p class="leer">No runs recorded yet. Run <code>npm run test:report</code>.</p></section>' });
  }

  const zeilen = laeufe.map((l, i) => {
    // Vorheriger Lauf: auch für den ersten angezeigten Lauf, wenn die Historie länger ist als die Tabelle
    const vorher = laeufe[i - 1] ?? alleLaeufe[alleLaeufe.length - laeufe.length - 1] ?? null;
    const neu = vorher ? [...l.ids].filter((id) => !vorher.ids.has(id)).length : 0;
    const entfallen = vorher ? [...vorher.ids].filter((id) => !l.ids.has(id)).length : 0;
    const quote = l.gesamt ? (l.ok / l.gesamt) * 100 : 0;
    const ergebnis = l.fehler ? `<span class="tag fehl">${l.fehler} failed</span>` : '<span class="tag ok">All passed</span>';
    const tests = vorher
      ? aenderung(l.gesamt - vorher.gesamt, (x) => `${x}`) + (neu || entfallen ? ` <span class="gedaempft">(${neu} new, ${entfallen} removed)</span>` : '')
      : '<span class="gedaempft">first run</span>';
    const dauer = vorher ? aenderung(Math.round(l.sekunden - vorher.sekunden), zeitText) : '<span class="gedaempft">–</span>';
    return `<tr>
      <td class="nowrap">${esc(datumLang(l.zeit))}</td>
      <td>${ergebnis}</td>
      <td class="zahl">${l.gesamt}</td><td class="zahl">${l.ok}</td><td class="zahl">${l.fehler}</td><td class="zahl">${l.sonst}</td>
      <td class="zahl">${prozent(quote, quote === 100 ? 0 : 1)}</td>
      <td class="zahl">${zeitText(l.sekunden)}</td>
      ${SUITES.map((s) => `<td class="zahl gedaempft">${zeitText(l.proSuite.find((x) => x.key === s.key).sekunden)}</td>`).join('')}
      <td>${tests}</td><td>${dauer}</td>
    </tr>`;
  }).reverse();

  const inhalt = `
  <h2 class="seite">Runs</h2>
  <section class="karte" aria-label="Recorded runs">
    <div class="tabelle"><table>
      <thead><tr>
        <th scope="col">When</th><th scope="col">Result</th>
        <th scope="col" class="zahl">Tests</th><th scope="col" class="zahl">Passed</th><th scope="col" class="zahl">Failed</th><th scope="col" class="zahl">Other</th>
        <th scope="col" class="zahl">Success</th><th scope="col" class="zahl">Duration</th>
        ${SUITES.map((s) => `<th scope="col" class="zahl">${esc(s.kurz)}</th>`).join('')}
        <th scope="col">Tests vs. before</th><th scope="col">Duration vs. before</th>
      </tr></thead>
      <tbody>${zeilen.join('')}</tbody>
    </table></div>
    <p class="hinweis">${laeufe.length} of ${alleLaeufe.length} recorded runs, newest first. Every <code>npm run test:report</code> and every CI run adds one. Duration is the time from the first to the last test of each suite, added up.</p>
  </section>`;
  return seite({ titel: 'Runs', aktiv: 'runs', inhalt });
}
