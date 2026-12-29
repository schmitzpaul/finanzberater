import { el, abschnitt, reich, notiz, tagKurz } from '../ui.js';

const RANG = ['04', '06', '05', 'akte', '02', '03', '01', '09', '08', '07', '00']; // Reihenfolge der Treffer: Geltendes vor Archiv
const rang = (t) => RANG.indexOf(+t.nr >= 10 ? 'akte' : t.nr);

export default function nachschlagen(d, { pfad, geh }) {
  const [nr, ziel] = pfad;
  const tab = d.tabs.find((t) => t.nr === nr);
  if (tab) return tabSeite(d, tab, ziel);

  const treffer = el('div'), feld = el('input', { type: 'search', placeholder: 'Zum Beispiel Notgroschen', autocomplete: 'off', 'aria-label': 'Suche', enterkeyhint: 'search', oninput: () => suche() });
  const liste = el('nav', { class: 'tabliste' }, [...d.tabs.filter((t) => t.nr !== '00'), ...d.tabs.filter((t) => t.nr === '00')].map((t) => el('a', { href: `#/nachschlagen/${t.nr}` }, el('b', null, t.nr), el('span', null, t.titel), t.stand && el('small', null, tagKurz(t.stand)))));
  let merker = '';
  try { merker = sessionStorage.getItem('suche') ?? ''; } catch { /* egal */ }
  feld.value = merker;
  function suche() {
    const q = feld.value.trim().toLowerCase();
    try { sessionStorage.setItem('suche', feld.value.trim()); } catch { /* egal */ }
    liste.hidden = q.length > 1; treffer.hidden = !liste.hidden;
    if (q.length < 2) return treffer.replaceChildren();
    const gruppen = [...d.tabs].sort((a, b) => rang(a) - rang(b)).map((t) => ({ t, f: stellen(t, q) })).filter((g) => g.f.length);
    treffer.replaceChildren(...(gruppen.length ? gruppen.map(({ t, f }) => abschnitt(`${t.titel}`, f.slice(0, 6).map((s) => el('a', { class: 'treffer', href: `#/nachschlagen/${t.nr}` }, s.ueber && el('small', null, s.ueber), el('span', null, reich(kuerze(s.text, q), { suche: q, marken: false })))), f.length > 6 && notiz(`${f.length - 6} weitere Stellen in Tab ${t.nr}.`)))
      : [notiz(`Nichts zu „${feld.value.trim()}“ gefunden.`)]));
  }
  suche();
  return [el('div', { class: 'breit' }, el('h1', { class: 'seitentitel' }, 'Nachschlagen'), el('label', { class: 'feld suchfeld' }, 'Suche in allen Unterlagen', feld)), treffer, liste];
}

function stellen(t, q) {
  const aus = [];
  let ueber = '';
  for (const b of t.b) {
    if (b[0] === 'h') { ueber = b[2]; if (b[2].toLowerCase().includes(q)) aus.push({ ueber: '', text: b[2] }); }
    else if (b[0] === 't') { for (const z of b[2]) { const s = z.filter((x) => x && x !== '–').join(', '); if (s.toLowerCase().replaceAll('**', '').includes(q)) aus.push({ ueber, text: s.replaceAll('**', '') }); } }
    else { const s = String(b.at(-1)).replaceAll('**', ''); if (s.toLowerCase().includes(q)) aus.push({ ueber, text: s }); }
  }
  return t.nr === '07' || t.nr === '08' || t.nr === '09' ? aus.reverse() : aus;
}
function kuerze(s, q, n = 170) {
  if (s.length <= n) return s;
  const i = Math.max(0, s.toLowerCase().indexOf(q) - 50);
  return (i ? '… ' : '') + s.slice(i, i + n).trim() + (i + n < s.length ? ' …' : '');
}

function tabSeite(d, tab, ziel) {
  const i = d.tabs.indexOf(tab), vor = d.tabs[i - 1], nach = d.tabs[i + 1];
  const k = el('div', { class: 'doc' }, bloecke(tab.b, ziel));
  if (ziel) requestAnimationFrame(() => document.getElementById(ziel)?.scrollIntoView({ block: 'center' }));
  return [
    el('div', { class: 'breit' }, el('p', null, el('a', { class: 'verweis', href: '#/nachschlagen' }, 'Alle Unterlagen')), el('h1', { class: 'seitentitel' }, tab.titel)),
    k,
    el('nav', { class: 'blaettern' }, vor ? el('a', { href: `#/nachschlagen/${vor.nr}` }, el('small', null, 'Zurück'), vor.titel) : el('span'), nach ? el('a', { href: `#/nachschlagen/${nach.nr}` }, el('small', null, 'Weiter'), nach.titel) : el('span')),
  ];
}

/** Blöcke aus den Unterlagen. Breite Tabellen werden auf dem Handy zu Karteikarten. */
export function bloecke(liste, ziel) {
  const aus = [];
  let punkte = null;
  for (const b of liste) {
    if (b[0] === 'l' || b[0] === 'c') {
      const art = b[0] === 'c' ? 'haken' : 'punkte';
      if (!punkte || !punkte.classList.contains(art)) aus.push(punkte = el('ul', { class: art }));
      punkte.append(el('li', { class: (b[0] === 'c' ? (b[1] ? 'ok' : '') : `e${b[1]}`) || null }, reich(b[2])));
      continue;
    }
    punkte = null;
    if (b[0] === 'h') aus.push(el(b[1] <= 2 ? 'h2' : 'h3', null, reich(b[2])));
    else if (b[0] === 'p') aus.push(el('p', null, reich(b[1])));
    else if (b[0] === 't') aus.push(tabelle(b[1], b[2], ziel));
  }
  return aus;
}
function tabelle(kopf, zeilen, ziel) {
  const breit = kopf.length > 3;
  const istZahl = (x) => /^\**(ca\. )?[−+]?\d[\d.,]*( ?[€%])?\**$/.test(x ?? '');
  const zahlSpalte = kopf.map((_, i) => i > 0 && zeilen.filter((z) => istZahl(z[i])).length > zeilen.length / 2);
  return el('div', { class: 'tafel' + (breit ? ' karten' : '') }, el('table', null,
    el('thead', null, el('tr', null, kopf.map((k, i) => el('th', { class: zahlSpalte[i] ? 'zahl' : null }, k)))),
    el('tbody', null, zeilen.map((z) => {
      const id = z[0]?.match(/^B-\d+$/)?.[0];
      return el('tr', { id: id ?? null, class: id && id === ziel ? 'ziel' : null }, z.map((x, i) => el('td', { 'data-k': kopf[i], class: [zahlSpalte[i] && istZahl(x) ? 'zahl' : '', !x || x === '–' ? 'leer' : ''].join(' ').trim() || null }, reich(x))));
    }))));
}
