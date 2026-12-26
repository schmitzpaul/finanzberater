// Merkt sich Schlüssel und letzten Datenstand auf dem Gerät und holt neue Daten.

const LOKAL = '/daten/aktuell.json'; // Netlify reicht diese Adresse an GitHub weiter
export const QUELLEN = /^(localhost|127\.)/.test(location.hostname) ? [LOKAL]
  : ['https://raw.githubusercontent.com/schmitzpaul/finanzberater/main/daten/aktuell.json', LOKAL];

const db = new Promise((ok, nein) => {
  const r = indexedDB.open('finanzberater', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => nein(r.error);
});
db.catch(() => {}); // ohne Speicher läuft die App weiter, fragt aber jedes Mal nach der Passphrase
const tu = async (art, f) => {
  const s = (await db).transaction('kv', art).objectStore('kv');
  return new Promise((ok, nein) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
};
export const lies = (k) => tu('readonly', (s) => s.get(k)).catch(() => undefined);
export const merke = (k, w) => tu('readwrite', (s) => s.put(w, k)).catch(() => {});
export const vergiss = (k) => tu('readwrite', (s) => s.delete(k)).catch(() => {});

/** Neuester erreichbarer Umschlag. Die zweite Quelle springt ein, wenn die erste nicht antwortet. */
export async function hole() {
  let fehler;
  for (const q of QUELLEN) {
    try {
      const r = await fetch(q, { cache: 'no-store', signal: AbortSignal.timeout?.(8000) });
      if (!r.ok) throw new Error(`Antwort ${r.status}`);
      const u = await r.json();
      if (u?.v !== 1 || !u.d) throw new Error('Unerwartetes Format');
      return u;
    } catch (e) { fehler = e; }
  }
  throw fehler;
}
