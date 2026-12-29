import { el, abschnitt, kopfzahl, spur, geld, abstand, tagKurz, tagLang, reich, regler, eingabe, zahl, notiz, aufklapp, wahl } from '../ui.js';
import { tageBis, verkauf, offeneAkte } from '../rechnen.js';
import { bloecke } from './nachschlagen.js';

export default function steuern(d) {
  if (!d.steuer.length) return [abschnitt('Steuern', notiz('Es gibt noch keine Steuerakte.'))];
  const k = el('div', { class: 'unterseite' });
  const zeige = (jahr) => k.replaceChildren(...akte(d, d.steuer.find((s) => s.jahr === jahr)).flat(Infinity).filter(Boolean));
  const start = offeneAkte(d).jahr;
  zeige(start);
  return [d.steuer.length > 1 && wahl('Steuerjahr', d.steuer.map((s) => [String(s.jahr), String(s.jahr)]), String(start), (j) => zeige(+j)), k];
}

function akte(d, s) {
  const fertig = s.liste.filter((x) => x.ok).length, offen = s.liste.filter((x) => !x.ok);
  const fristen = d.termine.filter((t) => !t.ok && [s.tab, '05'].includes(t.tab)).map((t) => ({ ...t, tage: tageBis(t.d) })).sort((a, b) => a.tage - b.tage);
  const tab = d.tabs.find((t) => t.nr === s.tab), grund = d.tabs.find((t) => t.nr === '05');
  const ruecklage = d.abzuege.find((a) => /Steuer/.test(a.name))?.wert ?? 0;
  const teil = (name) => { const i = tab.b.findIndex((b) => b[0] === 'h' && name.test(b[2])); if (i < 0) return []; const j = tab.b.findIndex((b, k) => k > i && b[0] === 'h' && b[1] <= tab.b[i][1]); return tab.b.slice(i + 1, j < 0 ? undefined : j); };
  const nachUeberschrift = (liste, e) => liste.reduce((a, b) => { if (b[0] === 'h' && b[1] === e) a.push({ t: b[2], b: [] }); else a.at(-1)?.b.push(b); return a; }, []);

  return [
    el('div', { class: 'breit' },
      kopfzahl(`Steuerjahr ${s.jahr}`, `${fertig} von ${s.liste.length}`, el('p', null, `Punkte der Checkliste erledigt. Abgabe bis ${tagKurz(s.frist)}, ${abstand(tageBis(s.frist))}.`)),
      spur([{ name: 'erledigt', wert: fertig, text: String(fertig), farbe: 'tuerkis' }, { name: 'offen', wert: offen.length, text: String(offen.length), farbe: 'grau' }], { randlos: true, liste: false, titel: 'Checkliste' })),

    fristen.length > 0 && abschnitt('Fristen', fristen.map((t) => el('div', { class: 'zeile' }, el('span', null, reich(t.was, { marken: false })), el('span', { class: 'unten' }, el('span', { class: t.tage <= 7 ? 'eilt' : null }, `${t.d.length === 7 ? t.d.split('-').reverse().join('/') : tagLang(t.d) + (t.d.slice(0, 4) === d.stand.slice(0, 4) ? '' : ' ' + t.d.slice(0, 4))}, ${abstand(Math.max(t.tage, t.d.length === 7 ? 0 : t.tage))}`))))),

    Object.keys(d.depot.kaeufe).length > 0 && abschnitt('Freibetrag nutzen', freibetrag(d, s)),

    abschnitt('Checkliste', el('ul', { class: 'haken' }, offen.map((x) => el('li', null, reich(x.was)))),
      fertig > 0 && aufklapp(`Erledigt, ${fertig} Punkte`, el('ul', { class: 'haken fertig' }, s.liste.filter((x) => x.ok).map((x) => el('li', null, reich(x.was)))))),

    s.nachzahlung && abschnitt('Nachzahlung', el('p', null, `Erwartet werden grob ${geld(s.nachzahlung)}, zurückgelegt sind ${geld(ruecklage)}.`,
      ruecklage >= s.nachzahlung ? ` Das reicht, ${geld(ruecklage - s.nachzahlung)} Luft.` : ` Es fehlen ${geld(s.nachzahlung - ruecklage)}.`)),

    abschnitt('Belege', s.belege.filter(fehlt).map(beleg), s.belege.some((b) => !fehlt(b)) && aufklapp(`Erledigt, ${s.belege.filter((b) => !fehlt(b)).length} Belege`, s.belege.filter((b) => !fehlt(b)).map(beleg))),

    abschnitt('Werte für ELSTER', nachUeberschrift(teil(/^Werte für ELSTER/), 3).map((x) => aufklapp(x.t, bloecke(x.b)))),
    grund && abschnitt('Grundlagen', nachUeberschrift(grund.b, 2).map((x) => aufklapp(x.t, bloecke(x.b)))),
    abschnitt(null, notiz('Rechenhilfe auf Basis deiner Unterlagen, keine Steuerberatung.')),
  ];
}

const fehlt = (b) => /beschaffen|fehlen|offen|erwartet/.test(b.status);
const beleg = (b) => el('div', { class: 'zeile' }, el('span', null, b.was), b.id && el('a', { class: 'marke zahl', href: `#/nachschlagen/07/${b.id}` }, b.id), el('span', { class: 'unten' }, b.status));

function freibetrag(d, s) {
  const k = Object.keys(d.depot.kaeufe).find((x) => x === s.vorschlag?.k) ?? Object.keys(d.depot.kaeufe)[0];
  const pos = d.depot.positionen.find((p) => p.k === k), lose = d.depot.kaeufe[k];
  const diesesJahr = new Date().getFullYear() === s.jahr;
  const [sicher, hoechstens] = diesesJahr && s.freibetrag ? [s.freibetrag.von, s.freibetrag.bis] : [1000, 1000];
  const st = { stueck: Math.min(diesesJahr && s.vorschlag ? s.vorschlag.stueck : 0, Math.floor(pos.stueck)), kurs: pos.wert / pos.stueck };
  const bild = el('div'), text = el('output', { class: 'ablesung knapp' });
  const kurs = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: zahl(st.kurs, 2), oninput: () => { const w = eingabe(kurs.value); if (w > 0) { st.kurs = w; rechne(); } } });
  function rechne() {
    const r = verkauf(lose, st.stueck, st.kurs, s.vorab ?? 0), p = r.steuerpflichtig;
    bild.replaceChildren(spur([
      { name: 'Steuerpflichtiger Gewinn', kurz: 'Gewinn', wert: Math.min(p, hoechstens), farbe: 'kobalt' },
      { name: 'Sicher noch frei', kurz: 'frei', wert: Math.max(0, sicher - p), farbe: 'tuerkis' },
      { name: 'Vielleicht noch frei', kurz: 'vielleicht', wert: Math.max(0, hoechstens - Math.max(sicher, p)), farbe: 'grau' },
    ].filter((t) => t.wert > 0), { stellen: 0, titel: 'Sparerpauschbetrag' }));
    text.replaceChildren(el('strong', null, `${st.stueck} Stück ${k}: Erlös ${geld(r.erloes)}, Gewinn ${geld(r.gewinn)}.`),
      p > hoechstens ? `${geld(p - hoechstens)} liegen über dem Freibetrag, darauf fallen grob ${geld((p - hoechstens) * 0.26375)} Steuer an (ohne Kirchensteuer).`
        : p > sicher ? `Das sind ${geld(p - sicher)} mehr als der sicher freie Teil von ${geld(sicher)}, aber weniger als die höchstens freien ${geld(hoechstens)}.`
          : `Bleibt im sicher freien Teil von ${geld(sicher)}.`);
  }
  rechne();
  return [
    el('p', null, `${geld(1000)} Kapitalerträge im Jahr sind steuerfrei. ${diesesJahr && s.freibetrag ? `Davon sind ${s.jahr} noch ${geld(s.freibetrag.von)} bis ${geld(s.freibetrag.bis)} übrig.` : `Für ${new Date().getFullYear()} geht davon noch die Vorabpauschale ab.`}`),
    bild, text,
    regler(`Stück ${k} verkaufen`, { min: 0, max: Math.floor(pos.stueck), schritt: 1, wert: st.stueck, text: (w) => `${w} von ${zahl(pos.stueck, pos.stueck % 1 ? 1 : 0)}`, beiAenderung: (w) => { st.stueck = w; rechne(); } }),
    el('label', { class: 'feld' }, 'Kurs in €', kurs),
    notiz(`Zuerst gekaufte Anteile gelten als zuerst verkauft, 30\u00a0% des Gewinns sind steuerfrei${s.vorab ? `, versteuerte Vorabpauschalen sind mit ${geld(s.vorab)} je Stück geschätzt` : ''}.${diesesJahr && s.vorschlag ? ` Voreingestellt ist der vorgemerkte Verkauf.` : ''} Entscheiden musst du selbst.`),
  ];
}
