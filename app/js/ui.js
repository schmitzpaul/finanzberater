// Bausteine der Oberfläche. Texte aus den Daten landen immer als Text im DOM, nie als HTML.

const SVG = 'http://www.w3.org/2000/svg';

function fuelle(k, attrs, kinder) {
  for (const [n, w] of Object.entries(attrs ?? {})) {
    if (w == null || w === false) continue;
    if (n.startsWith('on')) k.addEventListener(n.slice(2), w);
    else if (n === 'stil') for (const [e, x] of Object.entries(w)) k.style.setProperty(e, x);
    else k.setAttribute(n, w === true ? '' : w);
  }
  k.append(...kinder.flat(Infinity).filter((x) => x != null && x !== false));
  return k;
}
export const el = (name, attrs, ...kinder) => fuelle(document.createElement(name), attrs, kinder);
export const sv = (name, attrs, ...kinder) => fuelle(document.createElementNS(SVG, name), attrs, kinder);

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
export const geldPlus = (n, stellen = 0) => (verdeckt ? '' : n > 0 ? '+' : '') + geld(n, stellen);
export const prozent = (n, stellen = 0) => zahl(n * 100, stellen) + '\u00a0%';

// --- Datum --------------------------------------------------------------------------------
const alsDatum = (iso) => new Date(iso + (iso.length === 7 ? '-01' : '') + 'T12:00:00');
const df = (o) => { const f = new Intl.DateTimeFormat('de-DE', o); return (iso) => f.format(alsDatum(iso)); };
export const monatLang = df({ month: 'long', year: 'numeric' });
export const monatKurz = df({ month: 'short' });
export const tagMonat = df({ day: 'numeric', month: 'long' });
export const tagLang = df({ weekday: 'long', day: 'numeric', month: 'long' });
export const tagKurz = df({ day: '2-digit', month: '2-digit', year: 'numeric' });
export function abstand(tage) {
  if (tage < -1) return `seit ${-tage} Tagen überfällig`;
  if (tage === -1) return 'seit gestern überfällig';
  if (tage === 0) return 'heute';
  if (tage === 1) return 'morgen';
  if (tage < 21) return `in ${tage} Tagen`;
  if (tage < 60) return `in ${Math.round(tage / 7)} Wochen`;
  const monate = Math.round(tage / 30.44);
  return monate < 24 ? `in ${monate} Monaten` : `in ${zahl(tage / 365.25, 1).replace(',0', '')} Jahren`;
}

// --- Text aus den Unterlagen: fett, Beträge, Verweise ------------------------------------------------
const MARKEN = { F: 'Angabe von dir', S: 'Schätzung', R: 'Recherche', IBKR: 'live von IBKR' };
export function reich(text, { marken = true, suche } = {}) {
  const teile = [];
  for (const [i, stueck] of String(text).split('**').entries()) {
    const knoten = [];
    let rest = stueck;
    const muster = /\[(B-\d+|F|S|R|IBKR)\]|\b(B-\d{3})\b|\b(siehe |in )(0\d|1\d)(?![\d.,/:%]| ?(?:Tage|Monat|Jahr|Woche|Rate))\b|[−+-]?\d[\d.]*(?:,\d+)? (?:€|TRY|TL)/;
    for (let m; (m = rest.match(muster));) {
      if (m.index) knoten.push(...hell(rest.slice(0, m.index), suche));
      if (m[2]) knoten.push(el('a', { class: 'beleg', href: `#/nachschlagen/07/${m[2]}` }, m[2]));
      else if (m[1]?.startsWith('B-')) marken && knoten.push(el('a', { class: 'marke', href: `#/nachschlagen/07/${m[1]}` }, m[1]));
      else if (m[1]) marken && knoten.push(el('span', { class: 'marke', title: MARKEN[m[1]] }, m[1]));
      else if (m[4]) knoten.push(m[4][0] === '0' || m[3] === 'siehe ' ? el('a', { href: `#/nachschlagen/${m[4]}` }, m[0]) : m[0]);
      else knoten.push(verdeckt ? '•••' + m[0].slice(m[0].indexOf(' ')) : hell(m[0].replace(' ', '\u00a0'), suche));
      rest = rest.slice(m.index + m[0].length);
      if (!marken && m[1]) { const l = knoten.at(-1); if (typeof l === 'string') knoten[knoten.length - 1] = l.trimEnd(); }
    }
    if (rest) knoten.push(...hell(rest, suche));
    teile.push(i % 2 ? el('strong', null, knoten) : knoten);
  }
  return teile.flat();
}
function hell(text, suche) {
  if (!suche) return [text];
  const aus = [], t = text.toLowerCase();
  let i = 0;
  for (let j; (j = t.indexOf(suche, i)) >= 0; i = j + suche.length) aus.push(text.slice(i, j), el('mark', null, text.slice(j, j + suche.length)));
  return [...aus, text.slice(i)];
}

// --- Spur: ein Ganzes, geschnitten in Clips -----------------------------------------------------
/** teile: [{ name, wert, farbe, text? }]. Die Liste darunter nennt jeden Teil mit Betrag. */
export function spur(teile, { randlos = false, liste = true, stellen = 2, anteil = false, titel = 'Aufteilung' } = {}) {
  const sichtbar = teile.filter((t) => t.wert > 0);
  const ganz = sichtbar.reduce((s, t) => s + t.wert, 0);
  const zeilen = new Map();
  const zeige = (t) => () => { for (const [x, z] of zeilen) z.classList.toggle('leise', t != null && x !== t); };
  const clips = el('div', { class: 'clips' + (randlos ? ' randlos' : ''), role: 'img', 'aria-label': `${titel}: ` + sichtbar.map((t) => `${t.name} ${t.text ?? geld(t.wert)}, ${prozent(t.wert / ganz)}`).join('; ') },
    sichtbar.map((t) => el('span', { class: `clip f-${t.farbe}`, stil: { 'flex-grow': t.wert / ganz * 1000 }, onpointerenter: zeige(t), onpointerleave: zeige(null), onclick: zeige(t) },
      el('span', { class: 'clip-name' }, t.kurz ?? t.name), el('span', { class: 'clip-wert' }, t.text ?? geld(t.wert)))));
  passe(clips);
  if (!liste) return clips;
  return el('figure', { class: 'spur' }, clips, el('ul', { class: 'legende' }, teile.map((t) => {
    const z = el('li', { class: t.stark ? 'stark' : null }, el('span', { class: `probe f-${t.farbe}` }), el('span', null, t.name),
      anteil && el('span', { class: 'anteil' }, prozent(t.wert / ganz)), el('span', { class: 'zahl' }, geld(t.wert, stellen)));
    zeilen.set(t, z);
    return z;
  })));
}
/** Beschriftung nur dort, wo sie ganz hineinpasst. */
function passe(clips) {
  new ResizeObserver(() => {
    for (const c of clips.children) {
      const b = c.clientWidth - 14, [n, w] = c.children;
      c.classList.toggle('ohne-name', n.offsetWidth > b);
      c.classList.toggle('ohne-wert', w.offsetWidth > b);
    }
  }).observe(clips);
}

// --- Kleinteile -------------------------------------------------------------------------------------
export const abschnitt = (titel, ...inhalt) => el('section', { class: 'abschnitt' }, titel && el('h2', null, titel), inhalt);
export const kopfzahl = (name, wert, ...unten) => el('header', { class: 'kopfzahl' }, el('h1', null, name), el('p', { class: 'riesig' }, wert), unten);
export const notiz = (...t) => el('p', { class: 'notiz' }, t);
export const zeile = (links, rechts, unten) => el('div', { class: 'zeile' }, el('span', null, links), el('span', { class: 'zahl' }, rechts), unten && el('span', { class: 'unten' }, unten));
export const aufklapp = (titel, ...inhalt) => el('details', null, el('summary', null, titel), el('div', { class: 'innen' }, inhalt));

export function wahl(name, optionen, wert, beiWahl) {
  return el('div', { class: 'wahl', role: 'radiogroup', 'aria-label': name }, optionen.map(([w, t]) =>
    el('label', null, el('input', { type: 'radio', name, value: w, checked: w === wert, onchange: () => beiWahl(w) }), el('span', null, t))));
}

/** Regler im Stil eines Faders, mit laufender Anzeige des Werts. */
export function regler(name, { min, max, schritt, wert, text, beiAenderung, hinweis }) {
  const anzeige = el('output', { class: 'zahl' }, text(wert));
  const r = el('input', { type: 'range', min, max, step: schritt, value: wert, 'aria-label': name, 'aria-valuetext': text(wert), oninput: () => {
    const w = +r.value;
    faerbe(); anzeige.textContent = text(w); r.setAttribute('aria-valuetext', text(w)); beiAenderung(w);
  } });
  const faerbe = () => r.style.setProperty('--stand', `${(r.value - min) / (max - min) * 100}%`);
  faerbe();
  const k = el('div', { class: 'regler' }, el('div', { class: 'regler-kopf' }, el('span', null, name), anzeige), r, hinweis && el('p', { class: 'notiz' }, hinweis));
  k.setze = (w) => { r.value = w; faerbe(); anzeige.textContent = text(w); r.setAttribute('aria-valuetext', text(w)); };
  return k;
}

export function blatt(titel, ...inhalt) {
  const d = el('dialog', { class: 'blatt', 'aria-label': titel, onclick: (e) => { if (e.target === d) d.close(); }, onclose: () => d.remove() },
    el('div', { class: 'blatt-kopf' }, el('h2', null, titel), el('button', { class: 'knopf-leise', onclick: () => d.close() }, 'Schließen')), inhalt);
  document.body.append(d);
  d.showModal();
  return d;
}
let toast;
export function melde(text) {
  toast?.remove();
  toast = el('p', { class: 'meldung', role: 'status' }, text);
  document.body.append(toast);
  setTimeout((t) => t.remove(), 4000, toast);
}

/** Deutsche Eingabe „1.234,50“ → 1234.5; leer oder unlesbar → null */
export function eingabe(s) {
  const t = s.replace(/[\s€₺]/g, '');
  if (!t) return null;
  const n = Number(/,/.test(t) ? t.replaceAll('.', '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t);
  return Number.isFinite(n) ? n : null;
}
