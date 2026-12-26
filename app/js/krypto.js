// Verschlüsselung, gemeinsam genutzt von App (Browser) und Werkzeug (Node).
// Verschlüsseln geht mit dem öffentlichen Schlüssel, also ohne Geheimnis.
// Lesen geht nur mit dem privaten Schlüssel, und der ist mit der Passphrase verpackt.
//
//   Daten:      ECDH P-256 (Einmalschlüssel) → HKDF-SHA-256 → AES-256-GCM
//   Passphrase: PBKDF2-SHA-256 → AES-256-GCM um den privaten Schlüssel

const S = globalThis.crypto.subtle;
const KURVE = { name: 'ECDH', namedCurve: 'P-256' };
const te = new TextEncoder();
const zufall = (n) => crypto.getRandomValues(new Uint8Array(n));

export const nachB64 = (b) => {
  let s = '';
  for (const x of new Uint8Array(b)) s += String.fromCharCode(x);
  return btoa(s);
};
export const vonB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Großschreibung, Leerzeichen und Bindestriche sind beim Eintippen egal. */
export const glatt = (p) => p.toLowerCase().replace(/[^a-z0-9]/g, '');

async function ausPassphrase(passphrase, salz, runden) {
  const k = await S.importKey('raw', te.encode(glatt(passphrase)), 'PBKDF2', false, ['deriveKey']);
  return S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function datenschluessel(privat, oeffentlich, einmal) {
  const bits = await S.deriveBits({ name: 'ECDH', public: oeffentlich }, privat, 256);
  const k = await S.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return S.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: einmal, info: te.encode('finanzberater/1') }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Neues Schlüsselpaar: öffentlicher Teil offen, privater Teil mit Passphrase verpackt. */
export async function neuesPaar(passphrase, runden = 1_000_000) {
  const paar = await S.generateKey(KURVE, true, ['deriveBits']);
  const s = zufall(16), i = zufall(12);
  const huelle = await ausPassphrase(passphrase, s, runden);
  return {
    offen: nachB64(await S.exportKey('raw', paar.publicKey)),
    privat: { s: nachB64(s), n: runden, i: nachB64(i), p: nachB64(await S.encrypt({ name: 'AES-GCM', iv: i }, huelle, await S.exportKey('pkcs8', paar.privateKey))) },
  };
}

/** Falsche Passphrase → wirft. Der Schlüssel lässt sich danach nicht mehr auslesen, nur benutzen. */
export async function aufschliessen(privat, passphrase) {
  const huelle = await ausPassphrase(passphrase, vonB64(privat.s), privat.n);
  const roh = await S.decrypt({ name: 'AES-GCM', iv: vonB64(privat.i) }, huelle, vonB64(privat.p));
  return S.importKey('pkcs8', roh, KURVE, false, ['deriveBits']);
}

/** Bytes → Umschlag { v, t, e, i, d }. t = Zeitpunkt, offen lesbar und gegen Änderung gesichert. */
export async function versiegeln(bytes, offen, zeit) {
  const empfaenger = await S.importKey('raw', vonB64(offen), KURVE, false, []);
  const einmalPaar = await S.generateKey(KURVE, true, ['deriveBits']);
  const e = await S.exportKey('raw', einmalPaar.publicKey), i = zufall(12);
  const k = await datenschluessel(einmalPaar.privateKey, empfaenger, new Uint8Array(e));
  const d = await S.encrypt({ name: 'AES-GCM', iv: i, additionalData: te.encode(zeit) }, k, bytes);
  return { v: 1, t: zeit, e: nachB64(e), i: nachB64(i), d: nachB64(d) };
}

export async function oeffnen(umschlag, privatKey) {
  const e = vonB64(umschlag.e);
  const k = await datenschluessel(privatKey, await S.importKey('raw', e, KURVE, false, []), e);
  return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: vonB64(umschlag.i), additionalData: te.encode(umschlag.t) }, k, vonB64(umschlag.d)));
}
