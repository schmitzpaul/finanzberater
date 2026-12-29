// Was kann ich ausgeben, reicht es für etwas Bestimmtes, was steht an?
import { el, seite, geld, zahl, reich, posten, aufklapp, wahl, eingabe, tagMonat, tagLang, monatLang } from '../ui.js';
import { frei, uebrig, liquide, tageBis } from '../rechnen.js';
import { staendeMelden } from './vermoegen.js';

export default function heute(d) {
  return seite([
    kopf(d),
    rechnung(d),
    preisfrage(d),
  ], aufgaben(d));
}

function kopf(d) {
  const g = d.bisGehalt, rest = uebrig(d), tage = g ? tageBis(g.d) : null;
  const wann = tage === 1 ? 'bis morgen' : tage > 1 ? `bis zum ${+g.d.slice(8)}.` : 'übrig'; // das nächste Gehalt ist nie weiter als einen Monat weg
  const satz = !g ? '' : tage < 0 ? `Das Gehalt war für den ${tagMonat(g.d)} erwartet. Mit neuen Kontoständen stimmt die Zahl wieder.`
    : rest <= 0 ? 'Bis zum Gehalt ist schon alles verplant.'
      : tage < 2 ? `${tage ? 'Dann' : 'Heute'} kommt das Gehalt.` : `Rund ${geld(rest / tage)} am Tag, dann kommt das Gehalt.`;
  const stand = aeltester(d);
  return [
    el('h1', null, geld(rest), el('br'), wann),
    el('p', null, satz, tageBis(stand) < 0 && ` Kontostände vom ${tagMonat(stand)}.`),
  ];
}
/** Ältester Stand der Konten, von denen der Alltag bezahlt wird. */
export const aeltester = (d) => d.vermoegen.filter((v) => v.art === 'konto').map((v) => v.stand).sort()[0];

let offen = false;
function rechnung(d) {
  const minus = (a) => posten(a.name, geld(-a.wert, 2));
  const zettel = el('div', { id: 'rechnung', hidden: !offen },
    posten('Auf den Konten', geld(liquide(d), 2)), d.abzuege.map(minus),
    posten('Frei', geld(frei(d), 2), { summe: true }), (d.bisGehalt?.vorgesehen ?? []).map(minus),
    d.bisGehalt?.vorgesehen.length > 0 && posten('Bis zum Gehalt', geld(uebrig(d), 2), { summe: true }));
  const knopf = el('button', { class: 'leise', 'aria-expanded': String(offen), 'aria-controls': 'rechnung', onclick: () => { offen = zettel.hidden; zettel.hidden = !offen; knopf.setAttribute('aria-expanded', String(offen)); knopf.textContent = name(); } });
  const name = () => offen ? 'Rechnung schließen' : 'Rechnung zeigen';
  knopf.textContent = name();
  return [el('div', { class: 'knoepfe' }, knopf, el('button', { class: 'leise', onclick: () => staendeMelden(d) }, 'Kontostände melden')), zettel];
}

// --- „Was kostet es?“ -------------------------------------------------------------------------------
let preis = '', lira = true; // bleibt stehen, wenn neue Daten eintreffen
function preisfrage(d) {
  const antwort = el('output', { for: 'preis' });
  const feld = el('input', { id: 'preis', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: preis, placeholder: 'Betrag', oninput: () => { preis = feld.value; rechne(); } });
  const mitLira = () => lira && d.lira;
  function rechne() {
    const roh = eingabe(preis);
    if (!roh || roh < 0) return antwort.replaceChildren();
    const inEuro = mitLira() ? roh / d.lira.kurs : roh, rest = uebrig(d) - inEuro;
    const monate = rest < 0 && d.ueberschuss ? Math.ceil(-rest / d.ueberschuss) : null;
    antwort.replaceChildren(mitLira() ? `Das sind ${zahl(inEuro, inEuro < 100 ? 2 : 0)} €. ` : '',
      rest >= 0 ? `Danach bleiben ${geld(rest)}.`
        : `Dafür fehlen ${geld(-rest)}.${monate ? ` Bei rund ${geld(d.ueberschuss)} Überschuss im Monat dauert das ${monate === 1 ? 'einen Monat' : `${monate} Monate`}.` : ''}`);
  }
  rechne();
  return el('div', { class: 'preis' }, el('label', { for: 'preis' }, 'Was kostet es?'),
    el('div', { class: 'eingabe' }, feld, d.lira && wahl('Währung', [['TRY', '₺', 'Lira'], ['EUR', '€', 'Euro']], lira ? 'TRY' : 'EUR', (w) => { lira = w === 'TRY'; rechne(); })), antwort);
}

// --- Was ansteht --------------------------------------------------------------------------------------
const WOCHE = 7, MINDESTENS = 3;

function aufgaben(d) {
  const alle = d.termine.filter((t) => !t.ok).map((t) => ({ ...t, tage: tageBis(t.d) })).sort((a, b) => a.tage - b.tage);
  let n = alle.filter((t) => t.tage <= WOCHE).length;
  if (n < MINDESTENS) n = Math.min(MINDESTENS, alle.length);
  while (n && n < alle.length && alle[n].d === alle[n - 1].d) n++; // einen Tag nie zerreißen
  const bald = alle.slice(0, n), spaeter = alle.slice(n);
  const heutige = bald.filter((t) => t.tage === 0);
  const pruefung = d.check && tageBis(d.check.d);
  return [
    gruppe('Überfällig', bald.filter((t) => t.tage < 0), 'eilt'),
    el('section', null, el('h2', null, 'Heute'), heutige.length ? liste(heutige) : el('p', null, 'Nichts zu tun.'),
      d.check && el('p', { class: 'neben' }, pruefung === 0 ? reich(d.check.text.replace(/^Heute nichts zu tun\.?\s*/, '').replace(/(?<=[^.!?])$/, '.'), { marken: false }) : `Letzter Morgencheck am ${tagMonat(d.check.d)}.`)),
    tageweise(bald.filter((t) => t.tage > 0)),
    (spaeter.length > 0 || d.aufgaben.length > 0) && el('div', { class: 'mehrteile' },
      spaeter.length > 0 && aufklapp(`Später (${spaeter.length})`, tageweise(spaeter)),
      d.aufgaben.length > 0 && aufklapp(`Ohne Termin (${d.aufgaben.length})`, liste(d.aufgaben))),
  ];
}
const gruppe = (titel, termine, klasse) => termine.length > 0 && el('section', null, el('h2', { class: klasse }, titel), liste(termine));
const tageweise = (termine) => [...new Set(termine.map((t) => t.d))].map((tag) => gruppe(tagName(tag), termine.filter((t) => t.d === tag)));
function tagName(iso) {
  if (iso.length === 7) return `Bis Ende ${monatLang(iso)}`;
  const jahr = tageBis(iso) > 300 ? ` ${iso.slice(0, 4)}` : '';
  return (tageBis(iso) === 1 ? `Morgen, ${tagMonat(iso)}` : tagLang(iso)) + jahr;
}
const liste = (t) => el('ul', { class: 'aufgaben' }, t.map((x) => el('li', null, aufgabe(x))));

/** Die Sache selbst steht da, Begründung und Nebenschritte erst auf Tippen. */
function aufgabe(t) {
  const [, was, tag, monat, jahr] = t.was.match(/^(.*?)(?: \(spätestens (\d\d)\.(\d\d)\.(\d{4})\))?$/s);
  const bis = jahr && `${jahr}-${monat}-${tag}`, automatisch = / ?\(automatisch\)/.test(was);
  const [satz, rest] = teile(was.replace(/ ?\(automatisch\)| ?\[(?:B-\d+|F|S|R|IBKR)\]/g, ''));
  const kurz = [reich(satz), (bis || automatisch) && el('span', { class: 'neben' }, bis ? ` bis ${tagMonat(bis)}${tageBis(bis) > 300 ? ` ${jahr}` : ''}` : ' läuft automatisch')];
  if (!rest) return kurz;
  return el('details', null, el('summary', null, kurz, ' ', el('span', { class: 'mehr' }, 'mehr')), el('p', { class: 'neben' }, reich(rest)));
}
/** Teilt nach dem ersten Satz oder Strichpunkt. Abkürzungen und Daten wie „06.01.“ zählen nicht als Satzende. */
function teile(s) {
  const m = s.match(/(?<=\p{Ll}{2}|[€)])(?<!\b(?:ca|inkl|bzw|evtl|usw|ggf|max|mind))(?:\. (?=\p{Lu})|; )/u);
  return m ? [s.slice(0, m.index), s.slice(m.index + m[0].length).replace(/^\p{Ll}/u, (x) => x.toUpperCase())] : [s.replace(/(?<=[\p{L}€)])\.$/u, ''), ''];
}
