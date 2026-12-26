// Bringt den aktuellen Stand des Claude Docs in die App.
//   node werkzeug/aktualisieren.mjs <Export.docx>            prüfen, verschlüsseln, hochladen
//   node werkzeug/aktualisieren.mjs <Export.docx> --probe    nur prüfen, nichts hochladen
//   … --trotzdem   auch mit Fehlern veröffentlichen
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bloecke } from './docx.mjs';
import { auslesen } from './auslesen.mjs';
import { versiegeln } from '../app/js/krypto.js';

const datei = process.argv.slice(2).find((a) => !a.startsWith('--'));
const will = (x) => process.argv.includes('--' + x);
if (!datei) { console.error('Aufruf: node werkzeug/aktualisieren.mjs <Export.docx> [--probe] [--trotzdem]'); process.exit(2); }

const { daten, fehler, hinweise, kurz } = auslesen(bloecke(datei));
console.log(kurz.join('\n'));
for (const h of hinweise) console.log('Hinweis: ' + h);
for (const f of fehler) console.log('FEHLER: ' + f);
if (fehler.length && !will('trotzdem')) { console.log('Nicht veröffentlicht. Erst das Doc korrigieren.'); process.exit(1); }
if (will('probe')) process.exit(0);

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
