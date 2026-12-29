// Reine Rechenfunktionen ohne Oberfläche, damit sie sich einzeln prüfen lassen.

export const summe = (a, f = (x) => x) => Math.round(a.reduce((s, x) => s + (f(x) ?? 0), 0) * 100) / 100;

// --- Monate als Zahl: 2026-12 → 24323, damit sich leicht zählen lässt ------------
export const monat = (s) => +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1;
export const monatText = (m) => `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}`;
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
export const notgroschen = (d) => d.vermoegen.find((v) => v.art === 'notgroschen')?.wert ?? 0;

export const phase = (d, m) => d.phasen.find((p) => (!p.von || monat(p.von) <= m) && (!p.bis || m <= monat(p.bis))) ?? d.phasen.at(-1);

/** Die Steuerakte, an der noch etwas zu tun ist, sonst die neueste. */
export const offeneAkte = (d) => d.steuer.find((s) => s.liste.some((x) => !x.ok)) ?? d.steuer.at(-1);

// --- Sparplan: Einzahlungen ab dem Monat nach dem Datenstand -------------------------
/** Einzahlung im Monat m. Nach Vertragsende gilt „danach“. */
export function rate(d, m, { extra = 0, danach = 0 } = {}) {
  return m <= monat(d.vertrag.bis) ? Math.max(0, phase(d, m).sparen + extra) : danach;
}

/**
 * Verlauf des Depots von Monat zu Monat.
 * mitte = Zinseszins mit fester Rendite; unten/oben = 10.- und 90.-Perzentil aus einer Simulation
 * mit schwankenden Monatsrenditen (fester Startwert, damit gleiche Eingaben gleiche Zahlen geben).
 */
export function prognose(d, { rendite = 0.05, schwankung = 0.15, extra = 0, danach = 0, bis, laeufe = 2000 }) {
  const start = monat(d.stand), n = Math.max(0, monat(bis) - start);
  const mu = Math.log(1 + rendite) / 12, s = schwankung / Math.sqrt(12);
  let w = depot(d), ein = depot(d);
  const punkte = [{ m: start, mitte: w, unten: w, oben: w, ein }];
  const pfade = new Float64Array(laeufe).fill(w);
  const zufall = normal(20260801);
  for (let k = 1; k <= n; k++) {
    const m = start + k, c = rate(d, m, { extra, danach });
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

/** Erster Monat, in dem die mittlere Linie den Betrag erreicht, sonst null. */
export const erreicht = (punkte, ziel) => punkte.find((p) => p.mitte >= ziel)?.m ?? null;

// --- Freibetrag-Rechner -----------------------------------------------------------------
/** Verkauf nach „zuerst gekauft, zuerst verkauft“; Aktien-ETF: 30 % des Gewinns sind steuerfrei. */
export function verkauf(lose, stueck, kurs, vorabJeStueck = 0) {
  let offen = stueck, einstand = 0;
  for (const l of lose) {
    const x = Math.min(offen, l.s);
    einstand += l.e * (x / l.s);
    offen -= x;
    if (offen <= 1e-9) break;
  }
  const verkauft = stueck - Math.max(0, offen);
  const erloes = verkauft * kurs, gewinn = erloes - einstand;
  return { erloes, gewinn, steuerpflichtig: Math.max(0, (gewinn - verkauft * vorabJeStueck) * 0.7), ohneVorab: Math.max(0, gewinn * 0.7), fehlt: offen > 1e-3 };
}
