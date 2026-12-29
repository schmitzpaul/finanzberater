// Liest die App-Daten und prüft, ob alles da ist, was die Seiten brauchen. Die Zahlen prüft schon das Daten-Repo.
import { readFileSync } from 'node:fs';

const FELDER = ['stand', 'vermoegen', 'abzuege', 'bisGehalt', 'konten', 'depot', 'verbindlichkeiten', 'termine', 'aufgaben', 'gehalt', 'phasen', 'monatlich', 'danach', 'vertrag', 'grundsaetze', 'ziele', 'versicherungen', 'verlauf', 'einkommen', 'steuer', 'tabs'];

export function lies(datei) {
  const daten = JSON.parse(readFileSync(datei, 'utf8')), fehlt = FELDER.filter((f) => daten[f] == null);
  if (daten.v !== 1 || fehlt.length) { console.log(`FEHLER: ${daten.v !== 1 ? 'unbekannte Fassung' : `es fehlt ${fehlt.join(', ')}`}. Nicht veröffentlicht.`); process.exit(1); }
  return daten;
}
