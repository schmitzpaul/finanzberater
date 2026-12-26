# Finanzberater-App: Anleitung für Claude

Quelle aller Daten ist das Claude Doc „Finanzberater“ (Link in den Projektanweisungen). Die App zeigt es nur an. Zahlen nie hier ändern, sondern im Doc.

**Öffentliches Repo:** keine Namen, Beträge, Banken oder Exporte in Code, Kommentare und Commit-Texte.

## Daten auffrischen (nach jeder Änderung am Doc)

1. Doc exportieren: Claude-Docs-Werkzeug `export` mit `scope: "all"`, `format: "docx"`, `language: "de"`. Die Antwort nennt den Pfad der gespeicherten Datei.
2. `node werkzeug/aktualisieren.mjs <Pfad>`

Fertig. Der Befehl prüft, verschlüsselt und pusht eine Datei, `aktuell.json`, auf den Zweig `daten`. Bei `FEHLER` wird nichts veröffentlicht: Stelle im Doc korrigieren, neu exportieren. `--probe` prüft nur. Das Doc nicht von Hand abtippen.

## App ändern

- Ansehen: `node werkzeug/vorschau.mjs <Export.docx>`, dann http://localhost:8123, Passphrase `test`. Fasst Schlüssel und Datenstand nicht an.
- Jeder Push auf `main`, der `app/` oder `netlify.toml` ändert, ist ein Deploy und kostet 15 der 300 Netlify-Credits im Monat. Änderungen sammeln, nicht einzeln pushen. Der Zweig `daten` löst nie einen Deploy aus.
- Vor dem Push in 320, 390 und 1360 Pixel Breite ansehen, hell und dunkel, auch mit verdeckten Beträgen.
- Neue Datei in `app/`: auch in die Liste in `app/sw.js` eintragen, sonst fehlt sie offline.
- Neues Feld aus dem Doc: in `werkzeug/auslesen.mjs` lesen und prüfen, in `app/js/seiten/` zeigen. Summen und Abstände rechnet die App selbst (`app/js/rechnen.js`).
- Farben haben feste Bedeutung: Kobalt = Depot und Sparen, Türkis = Rücklagen, Ocker = frei und Leben, Mangan = geschuldet, Schiefer = Fixkosten, Rot nur für „jetzt“ und Eiliges.
- Alle Beträge über `geld()` ausgeben, sonst funktioniert „Beträge verbergen“ nicht.

## Passphrase

Kein Refresh braucht sie. Wechsel nur auf ausdrücklichen Wunsch: `node werkzeug/schluessel-neu.mjs --ersetzen`, `werkzeug/schluessel.json` committen und pushen, dann auffrischen. Die Datei sonst nie anfassen.
