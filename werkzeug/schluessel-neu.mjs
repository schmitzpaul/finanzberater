// Erzeugt ein neues Schlüsselpaar und eine zufällige Passphrase (einmalig oder zum Wechseln).
//   node werkzeug/schluessel-neu.mjs --ersetzen
// Achtung: macht die bisherige Passphrase ungültig.
// Danach werkzeug/schluessel.json committen und pushen, dann „aktualisieren.mjs“ laufen lassen. Erst dann gilt die neue.
import { existsSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { neuesPaar } from '../app/js/krypto.js';

const ziel = new URL('schluessel.json', import.meta.url);
if (existsSync(ziel) && !process.argv.includes('--ersetzen')) { console.error('Es gibt schon einen Schlüssel. Mit --ersetzen wird die bisherige Passphrase ungültig.'); process.exit(1); }

const silbe = () => 'bdfghklmnprstvwz'[randomInt(16)] + 'aeiou'[randomInt(5)];
const heikel = /kaka|popo|nazi|fifi|pipi|hure|fuku|sau/;
let worte;
do worte = Array.from({ length: 6 }, () => silbe() + silbe()); while (heikel.test(worte.join('')) || new Set(worte).size < 6);
const passphrase = worte.join('-'); // 80^12, rund 76 Bit

writeFileSync(ziel, JSON.stringify(await neuesPaar(passphrase), null, 1) + '\n');
console.log(passphrase);
