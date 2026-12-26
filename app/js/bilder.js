// Zeitleiste und Liniendiagramme als SVG, gezeichnet in echter Pixelbreite.
import { el, sv, geld, zahl, monatLang, istVerdeckt } from './ui.js';
import { monat, monatText, rate, depot, phase, heuteIso } from './rechnen.js';

/** Zeichnet neu, sobald sich die Breite ändert. */
function breit(klasse, zeichne) {
  const k = el('div', { class: klasse });
  let zuletzt = 0;
  new ResizeObserver(([e]) => {
    const b = Math.round(e.contentRect.width);
    if (b && b !== zuletzt) { zuletzt = b; k.replaceChildren(zeichne(b)); }
  }).observe(k);
  return k;
}
/** Zeigerposition → Monat, ohne das senkrechte Scrollen zu stören. */
function ziehbar(k, beiX) {
  const an = (e) => { if (e.type === 'pointerdown') k.setPointerCapture?.(e.pointerId); if (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons) return; beiX(e.clientX - k.getBoundingClientRect().left); };
  k.addEventListener('pointerdown', an);
  k.addEventListener('pointermove', an);
}

// --- Zeitleiste: Vertrag, Raten und Fristen auf Spuren, darüber der Abspielkopf --------------------
export function zeitleiste(d) {
  const heute = heuteIso(), von = monat(d.vertrag.von), ende = monat(d.vertrag.bis), bis = ende + 2;
  const jetzt = monat(heute);
  let m = Math.min(Math.max(jetzt, von), bis);
  const RAND = 70, N = bis - von + 1;
  const offene = d.termine.filter((t) => !t.ok);

  // Phasen auf den Zeitraum zuschneiden
  const stuecke = (feld) => d.phasen.map((p) => ({ a: Math.max(von, p.von ? monat(p.von) : von), b: Math.min(ende, p.bis ? monat(p.bis) : ende), w: p[feld] })).filter((x) => x.a <= x.b && x.w > 0);
  const sparen = stuecke('sparen'), tilgen = stuecke('tilgung');
  const hoechste = Math.max(...sparen.map((s) => s.w), 1);

  let kopf, breiteMonat;
  const ausgabe = el('output', { class: 'ablesung' });
  const zurueck = el('button', { class: 'knopf-leise', onclick: () => stelle(Math.min(Math.max(jetzt, von), bis)) }, 'Zurück auf heute');

  const zeichne = (B) => {
    breiteMonat = (B - RAND) / N;
    const x = (mm) => RAND + (mm - von) * breiteMonat;
    const name = (t, y) => sv('text', { x: 0, y, class: 'spurname' }, t);
    const clip = (a, b, y, h, farbe, text) => {
      const br = (b - a + 1) * breiteMonat - 2;
      return [sv('rect', { x: x(a) + 1, y, width: Math.max(2, br), height: h, rx: 3, class: `f-${farbe}` }),
        text && br > text.length * 7 + 10 && sv('text', { x: x(a) + 8, y: y + h / 2 + 4.5, class: `clip-text auf-${farbe}` }, text)];
    };
    const k = sv('svg', { width: B, height: 190, viewBox: `0 0 ${B} 190`, 'aria-hidden': 'true' });
    for (let i = von; i <= bis; i++) {
      const jan = i % 12 === 0;
      k.append(sv('line', { x1: x(i), x2: x(i), y1: jan || i === von ? 4 : 18, y2: 26, class: 'strich' }));
      if (jan || i === von) k.append(sv('text', { x: x(i) + 5, y: 17, class: 'jahr' }, String(Math.floor(i / 12))));
    }
    k.append(sv('line', { x1: RAND, x2: B, y1: 26, y2: 26, class: 'strich' }));
    k.append(name('Vertrag', 53), ...clip(von, ende, 36, 26, 'schiefer').filter(Boolean),
      sv('text', { x: x(ende + 1) - 10, y: 53.5, class: 'clip-text rechts auf-schiefer' }, `bis ${monatLang(d.vertrag.bis)}`),
      sv('rect', { x: x(ende + 1) + 1.5, y: 36.5, width: 2 * breiteMonat - 3, height: 25, rx: 3, class: 'offen' }));
    k.append(name('Sparen', 93));
    for (const s of sparen) { const h = Math.max(16, 30 * s.w / hoechste); k.append(...clip(s.a, s.b, 102 - h, h, 'kobalt', istVerdeckt() ? '•••' : zahl(s.w)).filter(Boolean)); }
    k.append(name('Tilgen', 129));
    for (const s of tilgen) k.append(...clip(s.a, s.b, 112, 24, 'mangan', istVerdeckt() ? '•••' : zahl(s.w)).filter(Boolean));
    k.append(name('Fristen', 162));
    for (const t of offene) {
      const tag = t.d.length === 7 ? 15 : +t.d.slice(8), px = x(monat(t.d)) + (tag - 0.5) / 31 * breiteMonat;
      if (px > RAND) k.append(sv('path', { d: `M${px} 150l5 7-5 7-5-7z`, class: 'frist' }));
    }
    kopf = sv('g', { class: 'abspielkopf' }, sv('path', { d: 'M-7 0h14v7l-7 8-7-8z' }), sv('line', { x1: 0, x2: 0, y1: 10, y2: 178 }));
    k.append(kopf);
    stelle(m);
    return k;
  };

  function stelle(neu) {
    m = Math.min(Math.max(neu, von), bis);
    const teil = m === jetzt ? (+heute.slice(8) - 0.5) / 31 : 0.5;
    kopf?.setAttribute('transform', `translate(${RAND + (m - von + teil) * breiteMonat} 0)`);
    const wann = monatText(m), rest = ende - m;
    leiste.setAttribute('aria-valuenow', m - von);
    leiste.setAttribute('aria-valuetext', monatLang(wann));
    const faellig = offene.filter((t) => t.d.slice(0, 7) === wann);
    const alt = d.verlauf.find((v) => v.monat === wann);
    let ein = 0;
    for (let i = monat(d.stand) + 1; i <= Math.min(m, ende); i++) ein += rate(d, i);
    const p = phase(d, m);
    ausgabe.replaceChildren(...[
      el('strong', null, m === jetzt ? 'Heute' : monatLang(wann)),
      m > ende ? 'Nach dem Vertragsende, noch nicht entschieden.' : [
        rest ? `Noch ${rest} Monate Vertrag. ` : 'Letzter Vertragsmonat. ',
        `Sparrate ${geld(p.sparen)}${p.tilgung ? `, Tilgung ${geld(p.tilgung)}` : ''}. `,
        alt ? `Vermögen ${geld(alt.gesamt)}.` : m === jetzt ? `Depot zuletzt ${geld(depot(d))}.` : m < jetzt ? 'Für diesen Monat gibt es keinen Stand.' : `Depot bei gleichen Kursen ${geld(depot(d) + ein)}.`,
      ],
      faellig.length && m !== jetzt ? el('ul', null, faellig.map((t) => el('li', null, t.was.replace(/\s*\[[^\]]*\]/g, '')))) : null,
    ].flat().filter(Boolean));
    zurueck.hidden = m === jetzt;
  }

  const leiste = breit('zeitleiste', zeichne);
  Object.entries({ role: 'slider', tabindex: 0, 'aria-label': 'Zeitleiste, Monat wählen', 'aria-valuemin': 0, 'aria-valuemax': N - 1 }).forEach(([a, w]) => leiste.setAttribute(a, w));
  leiste.addEventListener('keydown', (e) => {
    const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 6, PageDown: -6 }[e.key];
    if (s) { e.preventDefault(); stelle(m + s); } else if (e.key === 'Home') stelle(jetzt);
  });
  ziehbar(leiste, (px) => stelle(von + Math.floor((px - RAND) / breiteMonat)));
  stelle(m);
  return el('div', null, leiste, ausgabe, zurueck);
}

// --- Liniendiagramm über Monate ---------------------------------------------------------------------
/**
 * punkte: [{ m, … }], reihen: [{ feld, farbe, name, art?: 'linie'|'strich'|'punkte' }], band?: [unten, oben],
 * marken?: [{ m, text }], ziel?: { wert, text }, lies(p) → Text für die Ablesezeile
 */
export function linien({ punkte, reihen, band, marken = [], ziel, lies, hoehe = 250, name, anfang }) {
  const werte = punkte.flatMap((p) => [...reihen.map((r) => p[r.feld]), ...(band ? band.map((b) => p[b]) : [])]).filter((x) => x != null);
  if (ziel) werte.push(ziel.wert);
  const roh = Math.min(...werte), hoch = Math.max(...werte);
  const schritt = [5e3, 1e4, 2e4, 2.5e4, 5e4, 1e5, 2e5, 5e5].find((s) => (hoch - (roh > hoch * 0.4 ? roh * 0.8 : 0)) / s <= 5) ?? 1e6;
  const yMin = roh > hoch * 0.4 ? Math.floor(roh * 0.9 / schritt) * schritt : 0, yMax = Math.ceil(hoch * 1.01 / schritt) * schritt;
  const m0 = punkte[0].m, m1 = punkte.at(-1).m;
  let gewaehlt = anfang ?? m1;
  const ablesung = el('output', { class: 'ablesung' });
  let fadenkreuz, X;

  const zeichne = (B) => {
    const L = 46, R = 10, O = marken.length ? 28 : 14, U = 26, H = hoehe + O - 14;
    X = (m) => L + (m - m0) / Math.max(1, m1 - m0) * (B - L - R);
    X.zurueck = (px) => Math.round(m0 + (px - L) / (B - L - R) * (m1 - m0));
    const Y = (w) => O + (yMax - w) / (yMax - yMin) * (H - O - U);
    const k = sv('svg', { width: B, height: H, viewBox: `0 0 ${B} ${H}`, 'aria-hidden': 'true' });
    for (let w = yMin; w <= yMax + 1; w += schritt) k.append(sv('line', { x1: L, x2: B - R, y1: Y(w), y2: Y(w), class: 'gitter' }), sv('text', { x: L - 8, y: Y(w) + 4, class: 'achse rechts' }, istVerdeckt() ? '•••' : w >= 1000 ? `${zahl(w / 1000)}k` : zahl(w)));
    const jahre = (m1 - m0) / 12, takt = jahre > 3 ? 12 : 6;
    for (let m = m0; m <= m1; m++) if (m % takt === 0) k.append(sv('text', { x: X(m), y: H - 6, class: 'achse mitte' }, m % 12 ? 'Juli' : String(m / 12)));
    const pfad = (f, liste = punkte) => liste.filter((p) => p[f] != null).map((p, i) => `${i ? 'L' : 'M'}${X(p.m).toFixed(1)} ${Y(p[f]).toFixed(1)}`).join('');
    if (band) k.append(sv('path', { d: pfad(band[1]) + pfad(band[0], [...punkte].reverse()).replace('M', 'L') + 'Z', class: 'band' }));
    if (ziel) k.append(sv('line', { x1: L, x2: B - R, y1: Y(ziel.wert), y2: Y(ziel.wert), class: 'referenz' }), sv('text', { x: L + 4, y: Y(ziel.wert) - 6, class: 'achse' }, ziel.text));
    for (const x of marken) if (x.m > m0 && x.m <= m1) { // Beschriftung über der obersten Linie, links vom Strich, wenn dort Platz ist
      const links = X(x.m) > 140;
      k.append(sv('line', { x1: X(x.m), x2: X(x.m), y1: O - 20, y2: H - U, class: 'referenz' }), sv('text', { x: X(x.m) + (links ? -6 : 6), y: O - 10, class: links ? 'achse rechts' : 'achse' }, x.text));
    }
    for (const r of reihen) {
      if (r.art !== 'punkte') k.append(sv('path', { d: pfad(r.feld), class: `linie s-${r.farbe}${r.art === 'strich' ? ' strichel' : ''}` }));
      if (r.art === 'punkte' || r.punkte) for (const p of punkte) if (p[r.feld] != null) k.append(sv('circle', { cx: X(p.m), cy: Y(p[r.feld]), r: 4.5, class: `punkt f-${r.farbe}` }));
    }
    fadenkreuz = sv('line', { y1: O, y2: H - U, class: 'fadenkreuz' });
    k.append(fadenkreuz);
    waehle(gewaehlt);
    return k;
  };
  function waehle(m) {
    gewaehlt = Math.min(Math.max(m, m0), m1);
    const p = punkte.find((q) => q.m === gewaehlt);
    fadenkreuz?.setAttribute('x1', X(gewaehlt)); fadenkreuz?.setAttribute('x2', X(gewaehlt));
    ablesung.replaceChildren(el('strong', null, monatLang(monatText(gewaehlt))), ...[lies(p)].flat(Infinity));
    k.setAttribute('aria-valuenow', gewaehlt - m0); k.setAttribute('aria-valuetext', ablesung.textContent);
  }
  const k = breit('diagramm', zeichne);
  Object.entries({ role: 'slider', tabindex: 0, 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': m1 - m0 }).forEach(([a, w]) => k.setAttribute(a, w));
  k.addEventListener('keydown', (e) => { const s = { ArrowRight: 1, ArrowLeft: -1, PageUp: 6, PageDown: -6 }[e.key]; if (s) { e.preventDefault(); waehle(gewaehlt + s); } });
  ziehbar(k, (px) => waehle(X.zurueck(px)));
  waehle(gewaehlt);
  const legende = el('ul', { class: 'linienlegende' }, [...reihen.map((r) => [r.name, `s-${r.farbe}${r.art === 'strich' ? ' strichel' : ''}${r.art === 'punkte' ? ' nurpunkt' : ''}`]), ...(band ? [[band[2], 'bandprobe']] : [])]
    .map(([t, c]) => el('li', null, el('i', { class: c }), t)));
  return el('div', null, ablesung, k, legende);
}

/** Anteile heute → geplant im Vergleich zum Weltmarkt. */
export function vergleich(zeilen, max) {
  const g = (w) => `${w / max * 100}%`;
  return el('div', { class: 'vergleich' }, zeilen.map(({ name, heute, plan, welt }) => el('div', { class: 'vz' },
    el('span', { class: 'vname' }, name), el('span', { class: 'zahl' }, `${zahl(heute)} %`, plan != null && ` → ${zahl(plan)} %`),
    el('div', { class: 'vspur' }, plan != null && el('i', { class: 'weg', stil: { left: g(Math.min(heute, plan)), width: g(Math.abs(plan - heute)) } }),
      el('i', { class: 'welt', stil: { left: g(welt) } }), plan != null && el('i', { class: 'plan', stil: { left: g(plan) } }), el('i', { class: 'jetzt', stil: { left: g(heute) } })))),
  el('ul', { class: 'linienlegende' }, el('li', null, el('i', { class: 'v-jetzt' }), 'heute'), el('li', null, el('i', { class: 'v-plan' }), 'mit Sparplan bis Vertragsende'), el('li', null, el('i', { class: 'v-welt' }), 'Weltmarkt')));
}
