// Verschlüsselt die fertigen App-Daten und lädt sie hoch. Aufgerufen wird das vom privaten Daten-Repo beim Speichern.
//   node werkzeug/aktualisieren.mjs <Daten.json>            prüfen, verschlüsseln, hochladen
//   node werkzeug/aktualisieren.mjs <Daten.json> --probe    nur prüfen, nichts hochladen
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lies } from './lesen.mjs';
import { versiegeln } from '../app/js/krypto.js';

const datei = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!datei) { console.error('Aufruf: node werkzeug/aktualisieren.mjs <Daten.json> [--probe]'); process.exit(2); }
const daten = lies(datei);
if (process.argv.includes('--probe')) { console.log(`Daten vom ${daten.stand} sind vollständig. Nichts hochgeladen.`); process.exit(0); }

const { offen, privat } = JSON.parse(readFileSync(new URL('schluessel.json', import.meta.url), 'utf8'));
const zeit = new Date().toISOString().slice(0, 19) + 'Z';
const umschlag = await versiegeln(deflateRawSync(Buffer.from(JSON.stringify(daten)), { level: 9 }), offen, zeit);
const inhalt = JSON.stringify({ ...umschlag, k: privat }) + '\n';

// Der Stand liegt als einzige Datei auf dem Zweig „daten“. Netlify baut nur „main“, ein Refresh löst also nie einen Deploy aus.
// Der Commit entsteht ohne Checkout, der Arbeitsordner bleibt unberührt.
const ordner = fileURLToPath(new URL('..', import.meta.url));
const git = (args, input = '') => execFileSync('git', ['-C', ordner, ...args], { input, encoding: 'utf8', stdio: 'pipe' }).trim();
const baum = git(['mktree'], `100644 blob ${git(['hash-object', '-w', '--stdin'], inhalt)}\taktuell.json\n`);
for (let versuch = 1; ; versuch++) {
  let vorher = [];
  try { git(['fetch', '-q', '--depth', '1', 'origin', 'daten']); vorher = ['-p', git(['rev-parse', 'FETCH_HEAD'])]; } catch { /* Zweig gibt es noch nicht */ }
  const commit = git(['commit-tree', baum, ...vorher, '-m', `Datenstand ${daten.stand}`]);
  try { git(['push', '-q', 'origin', `${commit}:refs/heads/daten`]); break; } catch (e) { if (versuch === 3) throw e; }
}
console.log('Hochgeladen. Die App zeigt den neuen Stand in spätestens 5 Minuten.');
