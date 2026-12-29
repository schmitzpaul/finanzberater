# Finanzberater-App: Anleitung für Claude

Quelle aller Daten ist das private Daten-Repo. Die App zeigt sie nur an. Zahlen nie hier ändern.

**Öffentliches Repo:** keine Namen, Beträge, Banken oder Exporte in Code, Kommentare und Commit-Texte.

## Daten auffrischen

Macht das Daten-Repo beim Speichern von selbst: Es ruft `node werkzeug/aktualisieren.mjs <Daten.json>` auf. Das verschlüsselt und pusht eine Datei, `aktuell.json`, auf den Zweig `daten`. Von Hand ist hier nichts zu tun.

## App ändern

- Ansehen: `node werkzeug/vorschau.mjs <Daten.json>`, dann http://localhost:8123, Passphrase `test`. Fasst Schlüssel und Datenstand nicht an.
- Jeder Push auf `main`, der `app/` oder `netlify.toml` ändert, ist ein Deploy und kostet 15 der 300 Netlify-Credits im Monat. Änderungen sammeln, nicht einzeln pushen. Der Zweig `daten` löst nie einen Deploy aus.
- Vor dem Push in 320, 390 und 1360 Pixel Breite ansehen, hell und dunkel, auch mit verdeckten Beträgen.
- Neue Datei in `app/`: auch in die Liste in `app/sw.js` eintragen, sonst fehlt sie offline.
- Neues Feld: im Daten-Repo in `programm/ansicht.mjs` liefern, hier in `app/js/seiten/` zeigen. Summen und Abstände rechnet die App selbst (`app/js/rechnen.js`).
- Drei Seiten, je eine Frage: Heute (Was kann ich ausgeben, was ist zu tun?), Vermögen (Wie steht es, wo liegt es?), Nachschlagen (alles Seltene). Neues kommt zuerst in die Unterlagen; auf die ersten zwei Seiten nur, was im Alltag zählt, und dann fällt etwas anderes weg.
- Gestaltung: Gelb trägt die Antwort, Weiß den Beleg. Ein Strich steht nur über einer Summe, Rot nur bei Überfälligem. Drei Schriftgrößen, eine Schrift. Keine Karten, bunten Balken, Symbole oder weiteren Farben.
- Alle Beträge über `geld()` ausgeben, sonst funktioniert „Beträge verbergen“ nicht.

## Passphrase

Kein Refresh braucht sie. Wechsel nur auf ausdrücklichen Wunsch: `node werkzeug/schluessel-neu.mjs --ersetzen`, `werkzeug/schluessel.json` committen und pushen, dann auffrischen. Die Datei sonst nie anfassen.
