// Wie viel ist es insgesamt, wo liegt es, wohin läuft es?
import { el, seite, geld, zahl, prozent, reich, posten, blatt, melde, eingabe, tagMonat, monatLang } from '../ui.js';
import { depotverlauf } from '../bilder.js';
import { gesamt, depot, uebrig, summe, monat, prognose } from '../rechnen.js';
import { aeltester } from './heute.js';

const RENDITE = 0.07, INFLATION = 0.02; // Rendite vor Inflation, langfristiger Durchschnitt weltweiter Aktien

export default function vermoegen(d) {
  const [vor, jetzt] = d.verlauf.slice(-2), plus = jetzt && vor ? jetzt.gesamt - vor.gesamt : null;
  const bis = d.vertrag.bis, punkte = prognose(d, { rendite: RENDITE, bis }), z = punkte.at(-1), kaufkraft = z.mitte / (1 + INFLATION) ** ((punkte.length - 1) / 12);
  const grob = (n, auf) => geld(Math.round(n / auf) * auf);
  return seite([
    el('h1', null, geld(gesamt(d)), el('br'), 'Vermögen'),
    plus != null && el('p', null, `${geld(Math.abs(plus))} ${plus < 0 ? 'weniger' : 'mehr'} als im ${monatLang(vor.monat).split(' ')[0]}.`),
    depotverlauf({
      vorher: d.verlauf.filter((v) => monat(v.monat) < monat(d.stand)).map((v) => ({ m: monat(v.monat), wert: v.etf })), punkte,
      jetzt: ['Depot heute', geld(depot(d))], ende: [monatLang(bis), `etwa ${grob(z.mitte, 100)}`],
    }),
    el('p', { class: 'fuss' }, `Zum Vertragsende, mit ${prozent(RENDITE)} im Jahr und ${grob(z.ein - depot(d), 100)} aus dem Sparplan. Nach heutiger Kaufkraft rund ${grob(kaufkraft, 100)}, bei ${prozent(INFLATION)} Inflation. In 8 von 10 Fällen werden es ${grob(z.unten, 1000)} bis ${grob(z.oben, 1000)}.`),
  ], [
    el('section', null, el('h2', null, 'Wo es liegt'),
      [...d.vermoegen].sort((a, b) => b.wert - a.wert).map((v) => konto(d, v)),
      el('p', { class: 'neben' }, `Ältester Kontostand vom ${tagMonat(aeltester(d))}.`),
      el('button', { class: 'leise', onclick: () => staendeMelden(d) }, 'Kontostände melden')),
    positionen(d),
    schulden(d),
  ]);
}

function konto(d, v) {
  if (v.art === 'depot') return posten('Aktien-ETFs', geld(v.wert));
  if (v.art === 'notgroschen') {
    const ziel = d.ziele.find((z) => /Notgroschen/.test(z.was))?.wert;
    return posten('Notgroschen', geld(v.wert), { unten: ziel && (v.wert >= ziel ? 'Ziel erreicht' : `Ziel ${geld(ziel)}`) });
  }
  return posten(v.name, geld(v.wert), { unten: v.teile && reich(v.teile.replace(/, (?:Stand|Kurs) [^+−]*?\d\d\.\d\d\.\d{4}/g, '')) });
}

function positionen(d) {
  const pos = [...d.depot.positionen].sort((a, b) => b.wert - a.wert), gewinn = summe(pos, (p) => p.gewinn);
  const satz = (g, wert) => `${g < 0 ? '−' : '+'}${prozent(Math.abs(g) / (wert - g))}`;
  return el('section', null, el('h2', null, 'Depot'),
    el('p', null, `${geld(Math.abs(gewinn))} ${gewinn < 0 ? 'Verlust' : 'Gewinn'} seit dem Kauf, ${satz(gewinn, summe(pos, (p) => p.wert))}.`),
    el('div', null, pos.map((p) => posten(p.name.replace(/ \((?:thes\.|Einzelaktie)\)/, ''), geld(p.wert), { mitte: p.gewinn != null && satz(p.gewinn, p.wert) }))));
}

function schulden(d) {
  if (!d.verbindlichkeiten.length) return null;
  const nachzahlung = d.steuer.find((s) => s.nachzahlung)?.nachzahlung;
  return el('section', null, el('h2', null, 'Noch zu zahlen'), d.verbindlichkeiten.map((v) => {
    const ende = v.ende.split(/ \(|: /)[0];
    return posten(v.was.split(':')[0].replace(/ \(erwartet\)/, ''), /^siehe/.test(v.rate) ? (nachzahlung ? `grob ${geld(nachzahlung)}` : 'offen') : reich(v.rate.replace('/Monat', ' im Monat')),
      { unten: /^(mit|nach|ab|bis) /.test(ende) ? ende[0].toUpperCase() + ende.slice(1) : `Bis ${ende}` });
  }));
}

/** Kurzer Weg zurück: Stände eintippen, als Text an Claude geben, Claude pflegt Daten und App. */
export function staendeMelden(d) {
  const konten = d.vermoegen.filter((v) => v.art === 'konto');
  const felder = konten.flatMap((k) => d.lira && /TRY/.test(k.teile ?? '')
    ? [{ n: `${k.name} in €`, k, alt: k.wert - d.lira.betrag / d.lira.kurs, w: 'EUR' }, { n: `${k.name} in ₺`, k, alt: d.lira.betrag, w: 'TRY', kurs: d.lira.kurs }]
    : [{ n: /im Pocket/.test(k.teile ?? '') ? `${k.name} (mit Pocket)` : k.name, k, alt: k.wert, w: 'EUR' }]);
  const vorschau = el('output');
  const rechne = () => {
    const neu = felder.map((f) => ({ ...f, neu: eingabe(f.i.value) }));
    const plus = summe(neu, (f) => f.neu == null ? 0 : (f.neu - f.alt) / (f.kurs ?? 1));
    vorschau.replaceChildren(plus ? `Damit bleiben bis zum Gehalt ${geld(uebrig(d) + plus)} statt ${geld(uebrig(d))}.` : 'Leere Felder bleiben, wie sie sind.');
    return neu.filter((f) => f.neu != null);
  };
  for (const f of felder) f.i = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: geld(f.alt, 2).replace(/\s?€$/, ''), oninput: rechne });
  const b = blatt('Kontostände melden',
    el('p', null, 'Trag ein, was sich geändert hat, und gib den Text im Claude-Projekt weiter.'),
    felder.map((f) => el('label', { class: 'feld' }, f.n, f.i)), vorschau,
    el('button', { class: 'knopf', onclick: async () => {
      const neu = rechne();
      if (!neu.length) return melde('Noch kein Stand eingetragen.');
      const text = `Neue Kontostände vom ${new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}: ${neu.map((f) => `${f.n.replace(/ in [€₺]$/, '')} ${zahl(f.neu, 2)} ${f.w}`).join(', ')}. Bitte eintragen.`;
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
        else { await navigator.clipboard.writeText(text); melde('Text kopiert.'); }
        b.close();
      } catch (e) { if (e.name !== 'AbortError') { await navigator.clipboard?.writeText(text).catch(() => {}); melde('Text kopiert.'); } }
    } }, 'Text weitergeben'));
  rechne();
}
