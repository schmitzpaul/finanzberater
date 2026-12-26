import { el, abschnitt, kopfzahl, geld, geldPlus, prozent, notiz, monatLang, monatKurz, wahl, regler, zahl, aufklapp } from '../ui.js';
import { linien } from '../bilder.js';
import { prognose, erreicht, monat, monatText, depot, phase, notgroschen } from '../rechnen.js';

export default function prognoseSeite(d) {
  const ende = monat(d.vertrag.bis), letzte = d.phasen.at(-1).sparen;
  const bis = monatText(ende + 12 * (d.vertrag.plusJahre ?? 3));
  const wege = {
    bleiben: { name: 'Verlängern', danach: letzte, text: `${d.vertrag.plusJahre ?? 3} weitere Jahre im Ausland mit gleichem Netto und gleicher Sparrate.` },
    zurueck: { name: 'Zurück', danach: 300, text: `In Deutschland bleiben netto grob ${geld(d.danach.netto)} statt ${geld(phase(d, ende).netto)}. Wie viel davon übrig bleibt, stellst du unten ein.` },
    alg: { name: 'Ohne Job', danach: -300, text: `Arbeitslosengeld grob ${geld(d.danach.alg)} für höchstens ${d.danach.algMonate} Monate. Ein Minus heißt: du lebst teils vom Depot.` },
  };
  const s = { weg: 'zurueck', rendite: 0.05, extra: 0, danach: wege.zurueck.danach, ziel: 100000 };
  const oben = el('div', { class: 'breit' }), bild = el('div'), wegText = el('p'), tafel = el('div', { class: 'tafel' });

  function rechne() {
    const punkte = prognose(d, { rendite: s.rendite, extra: s.extra, danach: s.danach, bis });
    const v = punkte.find((p) => p.m === ende) ?? punkte[0], z = punkte.at(-1), wann = erreicht(punkte, s.ziel);
    oben.replaceChildren(kopfzahl(`Depot im ${monatLang(d.vertrag.bis)}`, geld(Math.round(v.mitte / 100) * 100),
      el('p', null, `Bei ${prozent(s.rendite, Math.round(s.rendite * 1000) % 10 ? 1 : 0)} im Jahr und ${geld(v.ein - depot(d))} neuen Einzahlungen. In 8 von 10 Fällen liegt es zwischen ${geld(Math.round(v.unten / 1000) * 1000)} und ${geld(Math.round(v.oben / 1000) * 1000)}.`)));
    bild.replaceChildren(linien({
      punkte, name: 'Prognose für das Depot, Monat wählen', hoehe: 290, anfang: z.m, band: ['unten', 'oben', '8 von 10 Fällen'],
      reihen: [{ feld: 'ein', farbe: 'tinte', name: 'nur Einzahlungen', art: 'strich' }, { feld: 'mitte', farbe: 'kobalt', name: 'mittlerer Verlauf' }],
      marken: [{ m: ende, text: 'Vertragsende' }],
      lies: (p) => `Mitte ${geld(p.mitte)}, Spanne ${geld(p.unten)} bis ${geld(p.oben)}, eingezahlt ${geld(p.ein)}.`,
    }), el('p', { class: 'marke-satz' }, wann ? `${geld(s.ziel)} erreichst du im mittleren Verlauf im ${monatLang(monatText(wann))}.` : `${geld(s.ziel)} erreichst du bis ${monatLang(bis)} im mittleren Verlauf nicht.`));
    wegText.textContent = wege[s.weg].text;
    tafel.replaceChildren(el('table', null, el('thead', null, el('tr', null, ['in €', 'unten', 'Mitte', 'oben', 'eingezahlt'].map((t, i) => el('th', { class: i ? 'zahl' : null }, t)))),
      el('tbody', null, punkte.filter((p) => p.m === ende || p.m % 6 === 0 || p === z).map((p) => el('tr', null, el('td', null, `${monatKurz(monatText(p.m))} ${monatText(p.m).slice(2, 4)}`), [p.unten, p.mitte, p.oben, p.ein].map((w) => el('td', { class: 'zahl' }, geld(w).slice(0, -2))))))));
  }
  let takt;
  const bald = () => { cancelAnimationFrame(takt); takt = requestAnimationFrame(rechne); };

  const danachRegler = regler('Sparrate ab August 2028', { min: -1500, max: 3500, schritt: 50, wert: s.danach, text: (w) => geldPlus(w).replace('+', ''), beiAenderung: (w) => { s.danach = w; bald(); } });
  danachRegler.querySelector('.regler-kopf span').textContent = `Sparrate ab ${monatLang(monatText(ende + 1))}`;
  rechne();
  const kosten = phase(d, ende).miete + phase(d, ende).leben;

  return [
    oben,
    el('section', { class: 'abschnitt breit' }, bild),
    abschnitt('Nach dem Vertrag', wahl('Nach dem Vertrag', Object.entries(wege).map(([k, w]) => [k, w.name]), s.weg, (w) => { s.weg = w; s.danach = wege[w].danach; danachRegler.setze(s.danach); rechne(); }), wegText, danachRegler),
    abschnitt('Annahmen',
      regler('Rendite pro Jahr', { min: 0, max: 0.09, schritt: 0.005, wert: s.rendite, text: (w) => prozent(w, 1), beiAenderung: (w) => { s.rendite = w; bald(); } }),
      regler('Sparrate bis Vertragsende', { min: -1500, max: 1000, schritt: 50, wert: 0, text: (w) => w ? `${geldPlus(w)} zum Plan` : 'wie geplant', beiAenderung: (w) => { s.extra = w; bald(); } }),
      regler('Zielmarke', { min: 50000, max: 300000, schritt: 10000, wert: s.ziel, text: (w) => geld(w), beiAenderung: (w) => { s.ziel = w; bald(); } }),
      notiz('Modell, keine Vorhersage: feste Durchschnittsrendite, Schwankung 15\u00a0% im Jahr, ohne Steuern, Gebühren und Inflation. Nur das Depot, Notgroschen und Konten kommen dazu.')),
    abschnitt('Reserve',
      el('p', null, `Der Notgroschen von ${geld(notgroschen(d))} deckt ${zahl(notgroschen(d) / kosten, 1)} Monate Miete und Leben (${geld(kosten)} im Monat). Fällt die Börse um 40\u00a0%, verliert das Depot auf dem Papier ${geld(depot(d) * 0.4)}.`)),
    abschnitt(null, aufklapp('Werte als Tabelle', tafel)),
  ];
}
