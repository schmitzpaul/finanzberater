import { el, abschnitt, kopfzahl, spur, geld, prozent, zeile, notiz, monatLang, monatKurz, reich, wahl, eingabe, zahl, aufklapp } from '../ui.js';
import { phase, monat, monatText, heuteIso, uebrig, summe } from '../rechnen.js';

const kurz = (iso) => monatLang(iso).replace(/(\p{L}{3})\p{L}* (\d{2})(\d{2})/u, '$1 $3');
const titel = (p) => p.von && p.von === p.bis ? kurz(p.von) : !p.von ? `bis ${kurz(p.bis)}` : !p.bis ? `ab ${kurz(p.von)}` : `${p.von.slice(0, 4) === p.bis.slice(0, 4) ? kurz(p.von).slice(0, 3) : kurz(p.von)} bis ${kurz(p.bis)}`;

export default function monatSeite(d) {
  const jetzt = monat(heuteIso());
  let p = phase(d, jetzt);
  const oben = el('div', { class: 'breit' });
  const zeige = () => oben.replaceChildren(
    kopfzahl('Sparen im Monat', geld(p.sparen), el('p', null, `${prozent(p.sparen / p.netto)} von ${geld(p.netto)} netto.`)),
    spur([
      { name: 'Miete und Nebenkosten', kurz: 'Miete', wert: p.miete, farbe: 'schiefer' },
      { name: 'Tilgung der Vorschüsse', kurz: 'Tilgung', wert: p.tilgung, farbe: 'mangan' },
      { name: 'Leben und Anschaffungen', kurz: 'Leben', wert: p.leben, farbe: 'ocker' },
      ...p.sonst.map((s) => ({ name: s.name, wert: s.wert, farbe: 'schiefer' })),
      { name: 'Sparen', wert: p.sparen, farbe: 'kobalt' },
      { name: 'Rest', wert: Math.max(0, p.rest), farbe: 'grau' },
    ].filter((t) => t.wert > 0), { randlos: true, stellen: 0, anteil: true, titel: 'Netto eines Monats' }),
    ...d.phasen.length > 1 ? [wahl('Zeitraum', d.phasen.map((x, i) => [String(i), titel(x)]), String(d.phasen.indexOf(p)), (i) => { p = d.phasen[+i]; zeige(); oben.querySelector('input:checked')?.focus(); })] : []);
  zeige();

  const brutto = d.gehalt.find((g) => g.art === 'brutto'), netto = d.gehalt.find((g) => g.art === 'netto');
  const teile = d.gehalt.slice(0, d.gehalt.indexOf(brutto));
  const amVertrag = teile.filter((g) => /Ausland|Miet/.test(g.name));
  const regeln = d.tabs.find((t) => t.nr === '02')?.b ?? [];
  const i = regeln.findIndex((b) => b[0] === 'h' && /^Aufteilung/.test(b[2])), j = regeln.findIndex((b, k) => k > i && b[0] === 'h');

  return [
    oben,

    d.monatlich.length > 0 && abschnitt('Fest im Kalender', el('ol', { class: 'termine' }, d.monatlich.map((x) => {
      const tagIm = (m) => x.ausnahme && monat(x.ausnahme.monat) === m ? x.ausnahme.tag : x.tag;
      const m = jetzt + (+heuteIso().slice(8) > tagIm(jetzt) ? 1 : 0), tag = tagIm(m);
      return { m, tag, li: el('li', null, el('time', { datetime: `${monatText(m)}-${String(tag).padStart(2, '0')}` }, el('b', null, String(tag)), el('span', null, monatKurz(monatText(m)))),
        el('div', null, el('p', null, x.name, ' ', el('strong', null, geld(x.wert, x.wert % 1 ? 2 : 0))), el('p', { class: 'unten' }, tag === x.tag ? `Jeden Monat am ${x.tag}.` : `Danach jeden Monat am ${x.tag}.`))) };
    }).sort((a, b) => a.m - b.m || a.tag - b.tag).map((x) => x.li)), i >= 0 && aufklapp('Regeln fürs Geld', el('ul', { class: 'punkte' }, regeln.slice(i + 1, j).filter((b) => b[0] === 'l').map((b) => el('li', null, reich(b[2]))))),
    ),

    abschnitt('Kaufcheck', kaufcheck(d)),

    abschnitt('Gehalt',
      amVertrag.length > 0 && el('p', null, `${prozent(summe(amVertrag, (g) => g.wert) / brutto.wert)} vom Brutto (${geld(summe(amVertrag, (g) => g.wert))}) enden mit dem Auslandsvertrag.`),
      spur(teile.filter((g) => g.wert > 0).map((g) => ({ name: g.name, wert: g.wert, farbe: amVertrag.includes(g) ? 'tuerkis' : 'schiefer' })), { titel: 'Brutto' }),
      zeile('Brutto', geld(brutto.wert, 2)),
      d.gehalt.filter((g) => g !== brutto && g !== netto && !teile.includes(g)).map((g) => zeile(g.name, geld(g.wert, 2))),
      el('div', { class: 'zeile summe' }, el('span', null, 'Netto'), el('span', { class: 'zahl' }, geld(netto.wert, 2)))),
  ];
}

function kaufcheck(d) {
  let lira = false;
  const antwort = el('output', { class: 'ablesung knapp' });
  const feld = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '600', 'aria-label': 'Preis', oninput: () => rechne() });
  function rechne() {
    const roh = eingabe(feld.value);
    if (!roh || roh < 0) return antwort.replaceChildren('Preis eingeben, dann siehst du, ob das Geld bis zum Gehalt reicht.');
    const preis = lira ? roh / d.lira.kurs : roh, rest = uebrig(d) - preis;
    const kopf = lira ? `${zahl(roh)} ₺ sind ${geld(preis)}. ` : '';
    if (rest >= 0) return antwort.replaceChildren(el('strong', null, `${kopf}Passt.`), `Danach sind bis zum Gehalt noch ${geld(rest)} übrig.`);
    const monate = d.ueberschuss ? Math.ceil(-rest / d.ueberschuss) : null;
    antwort.replaceChildren(el('strong', null, `${kopf}Es fehlen ${geld(-rest)}.`),
      monate ? `Bei rund ${geld(d.ueberschuss)} Überschuss im Monat ist das in ${monate === 1 ? 'einem Monat' : `${monate} Monaten`} beisammen.` : '');
  }
  rechne();
  return [
    el('div', { class: 'reihe' }, el('label', { class: 'feld' }, 'Preis', feld),
      d.lira && wahl('Währung', [['EUR', '€'], ['TRY', '₺']], 'EUR', (w) => { lira = w === 'TRY'; rechne(); })),
    antwort,
    d.lira?.stand && notiz(`Kurs ${zahl(d.lira.kurs, 2)} ₺ je Euro vom ${d.lira.stand.split('-').reverse().join('.')}.`),
  ];
}
