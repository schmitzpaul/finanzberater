import { el, abschnitt, kopfzahl, spur, geld, geldPlus, prozent, zahl, zeile, notiz, monatLang, tagKurz, reich, blatt, eingabe, melde, aufklapp } from '../ui.js';
import { linien, vergleich } from '../bilder.js';
import { gesamt, depot, notgroschen, frei, summe, monat, rate, tageBis, phase, offeneAkte } from '../rechnen.js';

export default function vermoegen(d) {
  const [vor, jetzt] = d.verlauf.slice(-2);
  const konten = d.vermoegen.filter((v) => v.art === 'konto');
  const pos = d.depot.positionen, buch = summe(pos, (p) => p.gewinn), einsatz = summe(pos, (p) => p.wert) - buch;
  const ziel = d.ziele.find((z) => /Notgroschen/.test(z.was) && z.wert);
  const p = phase(d, monat(d.stand) + 1), kosten = p.miete + p.leben, akte = offeneAkte(d);
  const steuer = d.abzuege.find((a) => /Steuer/.test(a.name))?.wert, steuerZiel = d.ziele.find((z) => /Steuer/.test(z.was))?.wert;

  return [
    el('div', { class: 'breit' },
      kopfzahl('Vermögen', geld(gesamt(d)), jetzt && vor && el('p', null, `${geldPlus(jetzt.gesamt - vor.gesamt)} seit ${monatLang(vor.monat)}.`)),
      spur([
        { name: 'Aktien-ETFs', kurz: 'ETFs', wert: depot(d), farbe: 'kobalt' },
        { name: 'Notgroschen', wert: notgroschen(d), farbe: 'tuerkis' },
        { name: 'Alltagskonten', kurz: 'Alltag', wert: summe(konten, (k) => k.wert), farbe: 'ocker' },
      ], { randlos: true, anteil: true, titel: 'Vermögen' })),

    abschnitt('Ist gegen Plan', istGegenPlan(d)),

    abschnitt('Konten',
      d.vermoegen.filter((v) => v.art !== 'depot').map((v) => {
        const k = d.konten.find((x) => x.name.startsWith(v.name.split(' ')[0])), alt = -tageBis(v.stand);
        return zeile(v.name, geld(v.wert, 2), [v.teile ? [reich(v.teile), '. '] : k?.zweck && `${k.zweck}. `, el('span', { class: alt > 35 ? 'eilt' : null }, `Stand ${tagKurz(v.stand)}`)]);
      }),
      el('button', { class: 'knopf', onclick: () => staendeMelden(d, konten) }, 'Neue Stände melden')),

    abschnitt('Depot',
      el('p', null, `Buchgewinn ${geldPlus(buch)}, das sind ${prozent(buch / einsatz)} auf ${geld(einsatz)} Einsatz.`),
      pos.map((x) => el('div', { class: 'zeile' }, el('span', null, x.name, ' ', el('span', { class: 'marke' }, x.k)), el('span', { class: 'zahl' }, geld(x.wert)),
        el('span', { class: 'unten' }, `${zahl(x.stueck, x.stueck % 1 ? 2 : 0)} Stück`, x.gewinn != null && `, ${geldPlus(x.gewinn)} (${x.gewinn >= 0 ? '+' : ''}${prozent(x.gewinn / (x.wert - x.gewinn))})`),
        el('i', { class: 'balken f-kobalt', stil: { width: `${x.wert / Math.max(...pos.map((y) => y.wert)) * 100}%` } })))),

    d.depot.mix.heute && d.depot.mix.welt && abschnitt('Depot gegen Weltmarkt',
      vergleich([['USA', 'usa'], ['Deutschland', 'de'], ['Schwellenländer', 'em']].map(([name, f]) => ({ name, heute: d.depot.mix.heute[f], plan: d.depot.mix.plan?.[f], welt: d.depot.mix.welt[f] })), 70),
      notiz('Grobe Anteile aus Tab 03. Der Rest sind andere Industrieländer.')),

    abschnitt('Rücklagen',
      ziel && fortschritt('Notgroschen', notgroschen(d), ziel.wert, `Deckt ${zahl(notgroschen(d) / kosten, 1)} Monate Miete und Leben (${geld(kosten)} im Monat).`),
      steuer && steuerZiel && fortschritt(akte ? `Steuer ${akte.jahr}` : 'Steuer', steuer, steuerZiel, akte?.nachzahlung && `Erwartete Nachzahlung grob ${geld(akte.nachzahlung)}.`),
      aufklapp('Alle Ziele', d.ziele.map((z) => zeile(z.was, null, [reich(z.betrag), '. ', reich(z.status), '.'])))),

    abschnitt('Verbindlichkeiten', d.verbindlichkeiten.map((v) => el('div', { class: 'zeile' }, el('span', null, reich(v.was.split(':')[0])), el('span', { class: 'zahl' }, /^siehe/.test(v.rate) && akte?.nachzahlung ? `grob ${geld(akte.nachzahlung)}` : reich(v.rate)), el('span', { class: 'unten' }, [v.was.includes(':') && [reich(v.was.split(/:\s*/).slice(1).join(': ')), '. '], 'Ende: ', reich(v.ende), '.'])))),

    d.versicherungen?.length > 0 && abschnitt('Absicherung', d.versicherungen.map((v) => zeile(v.was, el('span', { class: v.status === 'offen' ? 'eilt' : null }, v.status), v.hinweis && v.hinweis !== 'prüfen' && reich(v.hinweis, { marken: false }))),
      el('p', null, el('a', { class: 'verweis', href: '#/nachschlagen/06' }, 'Alles zur Absicherung'))),
  ];
}

export function fortschritt(name, ist, soll, unten) {
  return el('div', { class: 'zeile' }, el('span', null, name), el('span', { class: 'zahl' }, `${geld(ist)} von ${geld(soll)}`),
    el('span', { class: 'fuellung' }, el('i', { class: 'f-tuerkis', stil: { width: `${Math.min(100, ist / soll * 100)}%` } })), unten && el('span', { class: 'unten' }, unten));
}

function istGegenPlan(d) {
  // Startpunkt ist der letzte Stand vor Beginn der neuen Sparrate; danach zählt der Plan nur Einzahlungen.
  const beginn = monat(d.phasen.find((p) => p.von)?.von ?? d.stand) - 1;
  const basis = d.verlauf.filter((v) => monat(v.monat) <= beginn).at(-1) ?? d.verlauf[0];
  const m0 = monat(d.verlauf[0].monat), b = monat(basis.monat), m1 = Math.max(monat(d.vertrag.bis), monat(d.verlauf.at(-1).monat));
  const punkte = [];
  let plan = basis.gesamt;
  for (let m = m0; m <= m1; m++) {
    if (m > b) plan += rate(d, m);
    punkte.push({ m, plan: m >= b ? plan : null, ist: d.verlauf.find((v) => monat(v.monat) === m)?.gesamt ?? null });
  }
  return [
    linien({
      punkte, name: 'Vermögen im Vergleich zum Plan, Monat wählen', anfang: monat(d.verlauf.at(-1).monat),
      reihen: [{ feld: 'plan', farbe: 'tinte', name: 'Plan', art: 'strich' }, { feld: 'ist', farbe: 'kobalt', name: 'Ist', punkte: true }],
      marken: [{ m: monat(d.vertrag.bis), text: 'Vertragsende' }],
      lies: (p) => [p.ist != null && `Ist ${geld(p.ist)}. `, p.plan != null && `Plan ${geld(p.plan)}.`, p.ist != null && p.plan != null && p.m > b && ` Abstand ${geldPlus(p.ist - p.plan)}.`].filter(Boolean),
    }),
    notiz(`Der Plan startet mit dem Stand ${monatLang(basis.monat)} und zählt nur deine Sparraten dazu, keine Kursgewinne.`),
  ];
}

// Kurzer Weg zurück: Stände eintippen, als Text an Claude geben, Claude pflegt das Doc und die App.
function staendeMelden(d, konten) {
  const felder = konten.flatMap((k) => d.lira && /TRY/.test(k.teile ?? '')
    ? [{ n: `${k.name} in €`, k, alt: k.wert - d.lira.betrag / d.lira.kurs, w: 'EUR' }, { n: `${k.name} in ₺`, k, alt: d.lira.betrag, w: 'TRY', kurs: d.lira.kurs }]
    : [{ n: k.name, k, alt: k.wert, w: 'EUR' }]);
  const vorschau = el('output', { class: 'ablesung knapp' });
  const rechne = () => {
    const neu = felder.map((f) => ({ ...f, neu: eingabe(f.i.value) }));
    const plus = summe(neu, (f) => f.neu == null ? 0 : (f.neu - f.alt) / (f.kurs ?? 1));
    vorschau.replaceChildren(el('strong', null, `Frei verfügbar ${geld(frei(d) + plus)}`), plus ? `${geldPlus(plus)} gegenüber jetzt.` : 'Leere Felder bleiben, wie sie sind.');
    return neu.filter((f) => f.neu != null);
  };
  for (const f of felder) f.i = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: zahl(f.alt, 2), oninput: rechne });
  const blattEl = blatt('Neue Stände melden',
    el('p', null, 'Trag ein, was sich geändert hat, und gib den Text im Claude-Projekt weiter. Claude pflegt das Doc und die App.'),
    felder.map((f) => el('label', { class: 'feld' }, f.n, f.i)), vorschau,
    el('button', { class: 'knopf', onclick: async () => {
      const neu = rechne();
      if (!neu.length) return melde('Noch kein Stand eingetragen.');
      const text = `Neue Kontostände vom ${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}: ${neu.map((f) => `${f.k.name} ${zahl(f.neu, 2)} ${f.w}`).join(', ')}. Bitte im Doc eintragen und die App aktualisieren.`;
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); melde('Text kopiert.'); }
        blattEl.close();
      } catch (e) { if (e.name !== 'AbortError') { await navigator.clipboard?.writeText(text).catch(() => {}); melde('Text kopiert.'); } }
    } }, 'Text weitergeben'));
  rechne();
}
