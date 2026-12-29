// Reine Rechenfunktionen ohne Oberfläche, damit sie sich einzeln prüfen lassen.

export const summe = (a, f = (x) => x) => Math.round(a.reduce((s, x) => s + (f(x) ?? 0), 0) * 100) / 100;

// --- Monate als Zahl: 2026-12 → 24323, damit sich leicht zählen lässt ------------
export const monat = (s) => +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1;
export const heuteIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const monatsende = (iso) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7), 0)).toISOString().slice(0, 10);

/** Tage von heute bis zum Datum. Reine Monatsangaben zählen bis zum Monatsende. */
export function tageBis(iso, heute = heuteIso()) {
  const ziel = iso.length === 7 ? monatsende(iso) : iso;
  return Math.round((Date.parse(ziel) - Date.parse(heute)) / 864e5);
}

// --- Stand -------------------------------------------------------------------------
export const gesamt = (d) => summe(d.vermoegen, (v) => v.wert);
export const liquide = (d) => summe(d.vermoegen.filter((v) => v.art !== 'depot'), (v) => v.wert);
export const verplant = (d) => summe(d.abzuege, (a) => a.wert);
export const frei = (d) => Math.round((liquide(d) - verplant(d)) * 100) / 100;
/** Was davon bis zum nächsten Gehalt noch ausgegeben werden kann. Ältere Datenstände kennen das nicht, dann gilt „frei“. */
export const uebrig = (d) => Math.round((frei(d) - summe(d.bisGehalt?.vorgesehen ?? [], (a) => a.wert)) * 100) / 100;
export const depot = (d) => d.vermoegen.find((v) => v.art === 'depot')?.wert ?? 0;

const phase = (d, m) => d.phasen.find((p) => (!p.von || monat(p.von) <= m) && (!p.bis || m <= monat(p.bis))) ?? d.phasen.at(-1);

// --- Sparplan: Einzahlungen ab dem Monat nach dem Datenstand -------------------------
const rate = (d, m) => m <= monat(d.vertrag.bis) ? Math.max(0, phase(d, m).sparen) : 0;

/**
 * Verlauf des Depots von Monat zu Monat.
 * mitte = Zinseszins mit fester Rendite; unten/oben = 10.- und 90.-Perzentil aus einer Simulation
 * mit schwankenden Monatsrenditen (fester Startwert, damit gleiche Eingaben gleiche Zahlen geben).
 */
export function prognose(d, { rendite, schwankung = 0.15, bis, laeufe = 2000 }) {
  const start = monat(d.stand), n = Math.max(0, monat(bis) - start);
  const mu = Math.log(1 + rendite) / 12, s = schwankung / Math.sqrt(12);
  let w = depot(d), ein = depot(d);
  const punkte = [{ m: start, mitte: w, unten: w, oben: w, ein }];
  const pfade = new Float64Array(laeufe).fill(w);
  const zufall = normal(20260801);
  for (let k = 1; k <= n; k++) {
    const m = start + k, c = rate(d, m);
    ein += c;
    w = Math.max(0, w * Math.exp(mu) + c);
    for (let i = 0; i < laeufe; i += 2) { // Gegenläufige Paare halten die Mitte ruhig
      const z = zufall() * s;
      pfade[i] = Math.max(0, pfade[i] * Math.exp(mu + z) + c);
      pfade[i + 1] = Math.max(0, pfade[i + 1] * Math.exp(mu - z) + c);
    }
    const sortiert = Float64Array.from(pfade).sort();
    punkte.push({ m, mitte: w, unten: sortiert[Math.floor(laeufe * 0.1)], oben: sortiert[Math.floor(laeufe * 0.9)], ein });
  }
  return punkte;
}

function normal(saat) {
  let a = saat >>> 0, rest = null;
  const u = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => {
    if (rest !== null) { const x = rest; rest = null; return x; }
    const r = Math.sqrt(-2 * Math.log(1 - u())), w = 2 * Math.PI * u();
    rest = r * Math.sin(w);
    return r * Math.cos(w);
  };
}
