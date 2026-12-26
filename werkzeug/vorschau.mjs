// Zeigt die App lokal mit echten Daten, ohne Schlüssel oder Datenstand im Repo anzufassen.
//   node werkzeug/vorschau.mjs <Export.docx> [Port]     Passphrase in der Vorschau: test
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, normalize } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { bloecke } from './docx.mjs';
import { auslesen } from './auslesen.mjs';
import { neuesPaar, versiegeln } from '../app/js/krypto.js';

const wurzel = fileURLToPath(new URL('..', import.meta.url)), port = +(process.argv[3] ?? 8123);
const { daten, fehler, hinweise, kurz } = auslesen(bloecke(process.argv[2]));
console.log([...kurz, ...hinweise.map((h) => 'Hinweis: ' + h), ...fehler.map((f) => 'FEHLER: ' + f)].join('\n'));
const paar = await neuesPaar('test', 1000);
const umschlag = JSON.stringify({ ...await versiegeln(deflateRawSync(Buffer.from(JSON.stringify(daten))), paar.offen, new Date().toISOString().slice(0, 19) + 'Z'), k: paar.privat });
const csp = readFileSync(wurzel + 'netlify.toml', 'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1];
const typ = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

createServer(async (q, s) => {
  const pfad = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  try {
    const inhalt = pfad === '/daten/aktuell.json' ? umschlag : await readFile(wurzel + 'app' + (pfad === '/' ? '/index.html' : pfad));
    s.writeHead(200, { 'content-type': typ[pfad === '/' ? '.html' : extname(pfad)] ?? 'text/plain', 'content-security-policy': csp, 'cache-control': 'no-store' });
    s.end(inhalt);
  } catch { s.writeHead(404); s.end('Nicht gefunden'); }
}).listen(port, () => console.log(`http://localhost:${port}  Passphrase: test`));
