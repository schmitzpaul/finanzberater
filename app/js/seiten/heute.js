import { el, abschnitt, kopfzahl, spur, geld, geldPlus, abstand, monatLang, monatKurz, tagMonat, reich, aufklapp, notiz } from '../ui.js';
import { zeitleiste } from '../bilder.js';
import { frei, uebrig, liquide, verplant, gesamt, tageBis, heuteIso } from '../rechnen.js';

export const FARBE_ABZUG = (name) => /Notgroschen/.test(name) ? 'tuerkis' : /Puffer/.test(name) ? 'grau' : 'mangan';

const FARBE_VORGESEHEN = (name) => /Notgroschen|Rücklage/.test(name) ? 'tuerkis' : /Sparplan|Sparrate/.test(name) ? 'kobalt' : /Lücke/.test(name) ? 'grau' : 'schiefer';

export default function heute(d) {
  const offen = d.termine.filter((t) => !t.ok).map((t) => ({ ...t, tage: tageBis(t.d) })).sort((a, b) => a.tage - b.tage);
  const bald = offen.filter((t) => t.tage <= 16), spaeter = offen.filter((t) => t.tage > 16);
  const [vor, jetzt] = d.verlauf.slice(-2);
  const g = d.bisGehalt;
  const stand = d.vermoegen.filter((v) => v.art !== 'depot').map((v) => v.stand).sort()[0], alt = -tageBis(stand);

  return [
    el('div', { class: 'breit' },
      kopfzahl(g ? 'Bis zum Gehalt übrig' : 'Frei verfügbar', geld(uebrig(d)),
        el('p', null, g && bisGehalt(uebrig(d), g.d), alt > 3 && el('span', { class: alt > 14 ? 'eilt' : null }, ` Stand vom ${tagMonat(stand)}.`))),
      g && spur([
        ...g.vorgesehen.map((a) => ({ name: a.name, kurz: a.name.split(' ')[0], wert: a.wert, farbe: FARBE_VORGESEHEN(a.name) })),
        { name: 'Bis zum Gehalt übrig', kurz: 'Übrig', wert: uebrig(d), farbe: 'ocker', stark: true },
      ], { randlos: true, titel: 'Frei verfügbares Geld' })),

    abschnitt('Geld auf den Konten',
      el('p', null, `Von ${geld(liquide(d))} sind ${geld(verplant(d))} fest zurückgelegt oder geschuldet. Frei verfügbar sind ${geld(frei(d))}${g?.vorgesehen.length ? ', davon ist ein Teil schon vorgesehen (oben)' : ''}.`),
      spur([
        ...d.abzuege.map((a) => ({ name: a.name, kurz: a.name.split(' ')[0], wert: a.wert, farbe: FARBE_ABZUG(a.name) })),
        { name: 'Frei verfügbar', kurz: 'Frei', wert: Math.max(0, frei(d)), farbe: 'ocker', stark: true },
      ], { titel: 'Geld auf den Konten' })),

    abschnitt('Als Nächstes',
      d.check && el('p', { class: 'check' }, el('strong', null, `Morgencheck ${tageBis(d.check.d) === 0 ? 'von heute' : `vom ${tagMonat(d.check.d)}`}: `), reich(d.check.text, { marken: false }), '.'),
      bald.length ? el('ol', { class: 'termine' }, bald.map(termin)) : notiz('In den nächsten zwei Wochen steht nichts an.'),
      spaeter.length > 0 && aufklapp(`Später, ${spaeter.length} Termine`, el('ol', { class: 'termine' }, spaeter.map(termin))),
      d.aufgaben.length > 0 && aufklapp(`Ohne Termin, ${d.aufgaben.length} Aufgaben`, el('ul', { class: 'punkte' }, d.aufgaben.map((a) => el('li', null, reich(a.was, { marken: false }), verweis(a.tab)))))),

    abschnitt('Deine Vertragszeit', notiz('Zieh über die Leiste, um einen Monat anzusehen.'), zeitleiste(d)),

    abschnitt(null, el('a', { class: 'grosszeile', href: '#/vermoegen' }, el('span', null, 'Vermögen'), el('strong', null, geld(gesamt(d))),
      jetzt && vor && el('span', { class: 'unten' }, `${geldPlus(jetzt.gesamt - vor.gesamt)} seit ${monatLang(vor.monat).split(' ')[0]}`))),
  ];
}

function bisGehalt(rest, iso) {
  const tage = tageBis(iso), am = tagMonat(iso);
  if (tage < 0) return `Das Gehalt war für den ${am} erwartet. Melde Claude deine Kontostände, dann stimmt die Zahl wieder.`;
  if (rest <= 0) return `Bis zum Gehalt am ${am} ist schon alles verplant.`;
  if (tage < 2) return `Das Gehalt kommt voraussichtlich ${tage ? 'morgen' : 'heute'}.`;
  return `Rund ${geld(rest / tage)} am Tag bis zum Gehalt am ${am}.`;
}

function termin(t) {
  const nurMonat = t.d.length === 7;
  return el('li', null,
    el('time', { datetime: t.d }, el('b', null, nurMonat ? monatKurz(t.d) : String(+t.d.slice(8))), el('span', null, nurMonat ? t.d.slice(0, 4) : t.d.slice(0, 4) === heuteIso().slice(0, 4) || t.tage < 60 ? monatKurz(t.d) : `${monatKurz(t.d)} ${t.d.slice(2, 4)}`)),
    el('div', null, el('p', null, reich(t.was, { marken: false })),
      el('p', { class: 'unten' }, el('span', { class: t.tage <= 7 ? 'eilt' : null }, nurMonat ? `${abstand(Math.max(0, t.tage)).replace(/^in/, 'bis Monatsende, in')}` : abstand(t.tage)), verweis(t.tab))));
}
const verweis = (tab) => tab && el('a', { class: 'verweis', href: +tab >= 10 ? '#/steuern' : `#/nachschlagen/${tab}` }, 'Details');
