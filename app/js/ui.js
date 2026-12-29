// Bausteine der Oberfläche. Texte aus den Daten landen immer als Text im DOM, nie als HTML.

const SVG = 'http://www.w3.org/2000/svg';

function fuelle(k, attrs, kinder) {
  for (const [n, w] of Object.entries(attrs ?? {})) {
    if (w == null || w === false) continue;
    if (n.startsWith('on')) k.addEventListener(n.slice(2), w);
    else k.setAttribute(n, w === true ? '' : w);
  }
  k.append(...kinder.flat(Infinity).filter((x) => x != null && x !== false));
  return k;
}
export const el = (name, attrs, ...kinder) => fuelle(document.createElement(name), attrs, kinder);
export const sv = (name, attrs, ...kinder) => fuelle(document.createElementNS(SVG, name), attrs, kinder);

/** Jede Seite hat zwei Teile: gelb die Antwort, weiß der Beleg dazu. */
export const seite = (antwort, beleg) => [el('div', { class: 'antwort' }, antwort), el('div', { class: 'beleg' }, beleg)];

// --- Beträge, auf Wunsch verdeckt -------------------------------------------------------
let verdeckt = false;
try { verdeckt = localStorage.getItem('verdeckt') === '1'; } catch { /* Speicher gesperrt */ }
export const istVerdeckt = () => verdeckt;
export function verdecke(an) {
  verdeckt = an;
  try { localStorage.setItem('verdeckt', an ? '1' : '0'); } catch { /* egal */ }
}
const nf = [0, 1, 2].map((n) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n }));
export const zahl = (n, stellen = 0) => nf[stellen].format(Math.abs(n) < 0.5 / 10 ** stellen ? 0 : n).replace('-', '−');
export const geld = (n, stellen = 0) => (verdeckt ? '•••' : zahl(n, stellen)) + '\u00a0€';
export const prozent = (n, stellen = 0) => zahl(n * 100, stellen) + '\u00a0%';

// --- Datum --------------------------------------------------------------------------------
const df = (o) => { const f = new Intl.DateTimeFormat('de-DE', o); return (iso) => f.format(new Date(iso + (iso.length === 7 ? '-01' : '') + 'T12:00:00')); };
const fest = (f) => (iso) => f(iso).replace(/(\d\.) /, '$1\u00a0'); // „30. Januar“ nicht umbrechen
export const monatLang = df({ month: 'long', year: 'numeric' });
export const tagMonat = fest(df({ day: 'numeric', month: 'long' }));
export const tagLang = fest(df({ weekday: 'long', day: 'numeric', month: 'long' }));

// --- Text aus den Unterlagen: fett, Beträge, Verweise ------------------------------------------------
const QUELLEN = { F: 'Angabe von dir', S: 'Schätzung', R: 'Recherche', IBKR: 'live von IBKR' };
let titel = new Map(); // Nummer → Name der Unterlage. Die Nummern stehen in den Texten, gezeigt wird der Name.
export const merkeTitel = (tabs) => { titel = new Map(tabs.map((t) => [t.nr, t.titel])); };
export const verweis = (nr) => titel.has(nr) ? el('a', { href: `#/nachschlagen/${nr}` }, titel.get(nr)) : nr;

const MUSTER = /\[(B-\d+|F|S|R|IBKR)\]|\b(B-\d{3})\b|(siehe |in |\()(0\d|1\d)(?![\d.,/:%]| ?(?:Tage|Monat|Jahr|Woche|Rate))\b|[−+-]?\d[\d.]*(?:,\d+)? (?:€|TRY|TL)/;
export function reich(text, { marken = true, verweise = true, suche } = {}) {
  return String(text).replace(/\bca\. (?=\d)/g, 'ca.\u00a0').split('**').flatMap((stueck, i) => {
    const knoten = [];
    let rest = stueck;
    for (let m; (m = rest.match(MUSTER));) {
      const [ganz, quelle, beleg, davor, nr] = m;
      let vorher = rest.slice(0, m.index), neu;
      const b = beleg ?? (quelle?.startsWith('B-') && quelle);
      if (quelle && !marken) vorher = vorher.trimEnd();
      if (quelle && !marken) neu = null;
      else if (b) neu = verweise ? el('a', { class: quelle ? 'quelle' : null, href: `#/nachschlagen/07/${b}` }, b) : b;
      else if (quelle) neu = el('span', { class: 'quelle', title: QUELLEN[quelle] }, quelle);
      else if (nr) neu = !titel.has(nr) || (davor === 'in ' && nr[0] === '1') ? ganz : [davor, verweise ? verweis(nr) : titel.get(nr)];
      else neu = verdeckt ? '•••' + ganz.slice(ganz.lastIndexOf(' ')) : hell(ganz.replace(' ', '\u00a0'), suche);
      if (vorher) knoten.push(...hell(vorher, suche));
      if (neu) knoten.push(...[neu].flat());
      rest = rest.slice(m.index + ganz.length);
    }
    if (rest) knoten.push(...hell(rest, suche));
    return i % 2 ? [el('strong', null, knoten)] : knoten;
  });
}
function hell(t, suche) {
  if (!suche) return [t];
  const aus = [], klein = t.toLowerCase();
  let i = 0;
  for (let j; (j = klein.indexOf(suche, i)) >= 0; i = j + suche.length) aus.push(t.slice(i, j), el('mark', null, t.slice(j, j + suche.length)));
  return [...aus, t.slice(i)];
}

// --- Kleinteile -------------------------------------------------------------------------------------
/** Ein Posten mit Betrag. Ein Strich steht nur über einer Summe. */
export const posten = (name, betrag, { mitte, unten, summe } = {}) => el('div', { class: `posten${summe ? ' summe' : ''}${mitte ? ' dreier' : ''}` },
  el('span', null, name), mitte && el('span', { class: 'zahl neben' }, mitte), el('span', { class: 'zahl' }, betrag), unten && el('span', { class: 'neben unten' }, unten));
export const aufklapp = (name, ...inhalt) => el('details', { class: 'aufklapp' }, el('summary', null, name), el('div', null, inhalt));

export function wahl(name, optionen, wert, beiWahl) {
  return el('div', { class: 'wahl', role: 'radiogroup', 'aria-label': name }, optionen.map(([w, t, lang]) =>
    el('label', null, el('input', { type: 'radio', name, value: w, checked: w === wert, 'aria-label': lang, onchange: () => beiWahl(w) }), el('span', null, t))));
}

export function blatt(name, ...inhalt) {
  const d = el('dialog', { class: 'blatt', 'aria-label': name, onclick: (e) => { if (e.target === d) d.close(); }, onclose: () => d.remove() },
    el('div', { class: 'blatt-kopf' }, el('h2', null, name), el('button', { class: 'leise', onclick: () => d.close() }, 'Schließen')), inhalt);
  document.body.append(d);
  d.showModal();
  return d;
}
let meldung;
export function melde(t) {
  meldung?.remove();
  meldung = el('p', { class: 'meldung', role: 'status' }, t);
  (document.querySelector('dialog[open]') ?? document.body).append(meldung); // über einem offenen Blatt sichtbar
  setTimeout((m) => m.remove(), 4000, meldung);
}

/** Deutsche Eingabe „1.234,50“ → 1234.5; leer oder unlesbar → null */
export function eingabe(s) {
  const t = s.replace(/[\s€₺]/g, '');
  if (!t) return null;
  const n = Number(/,/.test(t) ? t.replaceAll('.', '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t);
  return Number.isFinite(n) ? n : null;
}
