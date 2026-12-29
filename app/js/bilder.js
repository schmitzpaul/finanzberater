// Das einzige Bild der App: das Depot, bisher und bis zum Vertragsende.
import { el, sv } from './ui.js';

/** vorher: [{ m, wert }], punkte: Prognose ab heute, jetzt und ende: je zwei Zeilen Beschriftung */
export function depotverlauf({ vorher, punkte, jetzt, ende }) {
  const k = el('div', { class: 'verlauf', role: 'img', 'aria-label': `${jetzt.join(' ')}, ${ende.join(' ')}` });
  let zuletzt = 0;
  new ResizeObserver(([e]) => {
    const b = Math.round(e.contentRect.width);
    if (b && b !== zuletzt) { zuletzt = b; k.replaceChildren(zeichne(b)); }
  }).observe(k);

  function zeichne(B) {
    const H = 230, OBEN = 64, UNTEN = 26, RAND = +getComputedStyle(k).getPropertyValue('--rand').replace('px', '');
    const m0 = (vorher[0] ?? punkte[0]).m, m1 = punkte.at(-1).m, max = Math.max(...punkte.map((p) => p.oben));
    const X = (m) => RAND + (m - m0) / Math.max(1, m1 - m0) * (B - 2 * RAND), Y = (w) => OBEN + (1 - w / max) * (H - OBEN - UNTEN);
    const pfad = (p, f) => p.map((x) => `${X(x.m).toFixed(1)} ${Y(x[f]).toFixed(1)}`).join('L');
    const heute = punkte[0], z = punkte.at(-1);
    const schild = (x, y, [oben, unten], art) => [sv('text', { x, y: y - 20, class: art }, oben), sv('text', { x, y, class: `${art} fett` }, unten)];
    return sv('svg', { width: B, height: H, viewBox: `0 0 ${B} ${H}`, 'aria-hidden': 'true' },
      sv('path', { d: `M${pfad(punkte, 'oben')}L${pfad([...punkte].reverse(), 'unten')}Z`, class: 'spanne' }),
      sv('line', { x1: RAND, x2: B - RAND, y1: H - UNTEN, y2: H - UNTEN, class: 'boden' }),
      Array.from({ length: m1 - m0 + 1 }, (_, i) => m0 + i).filter((m) => m % 12 === 0).map((m) => [
        sv('line', { x1: X(m), x2: X(m), y1: H - UNTEN, y2: H - UNTEN + 6, class: 'boden' }), sv('text', { x: X(m) + 5, y: H - 6 }, String(m / 12))]),
      sv('path', { d: `M${pfad([...vorher, { m: heute.m, wert: heute.mitte }], 'wert')}L${pfad(punkte, 'mitte')}`, class: 'linie' }),
      sv('circle', { cx: X(heute.m), cy: Y(heute.mitte), r: 5 }),
      schild(RAND, Y(heute.mitte) - 20, jetzt, 'links'), schild(B - RAND, 40, ende, 'rechts'));
  }
  return k;
}
