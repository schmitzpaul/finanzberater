// Bringt den aktuellen Stand des Claude Docs in die App.
//   node werkzeug/aktualisieren.mjs <Export.docx>            prüfen, verschlüsseln, hochladen
//   node werkzeug/aktualisieren.mjs <Export.docx> --probe    nur prüfen, nichts schreiben
//   … --lokal      verschlüsseln, aber nicht hochladen
//   … --trotzdem   auch mit Fehlern veröffentlichen
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bloecke } from './docx.mjs';
import { auslesen } from './auslesen.mjs';
import { versiegeln } from '../app/js/krypto.js';

const datei = process.argv.slice(2).find((a) => !a.startsWith('--'));
const will = (x) => process.argv.includes('--' + x);
if (!datei) { console.error('Aufruf: node werkzeug/aktualisieren.mjs <Export.docx> [--probe | --lokal] [--trotzdem]'); process.exit(2); }

const { daten, fehler, hinweise, kurz } = auslesen(bloecke(datei));
console.log(kurz.join('\n'));
for (const h of hinweise) console.log('Hinweis: ' + h);
for (const f of fehler) console.log('FEHLER: ' + f);
if (fehler.length && !will('trotzdem')) { console.log('Nicht veröffentlicht. Erst das Doc korrigieren.'); process.exit(1); }
if (will('probe')) process.exit(0);

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const { offen, privat } = JSON.parse(readFileSync(wurzel + 'daten/schluessel.json', 'utf8'));
const zeit = new Date().toISOString().slice(0, 19) + 'Z';
const umschlag = await versiegeln(deflateRawSync(Buffer.from(JSON.stringify(daten)), { level: 9 }), offen, zeit);
writeFileSync(wurzel + 'daten/aktuell.json', JSON.stringify({ ...umschlag, k: privat }) + '\n');
if (will('lokal')) { console.log('Verschlüsselt, nicht hochgeladen.'); process.exit(0); }

const git = (...a) => execFileSync('git', ['-C', wurzel, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const zweig = git('rev-parse', '--abbrev-ref', 'HEAD');
git('add', 'daten/aktuell.json', 'daten/schluessel.json');
git('commit', '-q', '-m', `Datenstand ${daten.stand} [skip netlify]`);
for (let versuch = 1; ; versuch++) {
  try { git('push', '-q', 'origin', zweig); break; } catch (e) {
    if (versuch === 3) throw e;
    git('pull', '-q', '--rebase', '-X', 'theirs', 'origin', zweig); // „theirs“ = der eigene, neuere Stand
  }
}
console.log('Hochgeladen. Die App zeigt den neuen Stand in spätestens 5 Minuten.');
