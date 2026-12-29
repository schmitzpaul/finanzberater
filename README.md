# Finanzberater

Persönliche Finanz-App für Handy und Laptop. Statische Seite auf Netlify, Daten verschlüsselt in diesem Repo.

**Dieses Repo ist öffentlich.** Es enthält nur Code und einen verschlüsselten Datenblock. Lesbar wird er erst im Browser, mit der Passphrase.

## Wie die Daten in die App kommen

```
privates Daten-Repo  →  node werkzeug/aktualisieren.mjs <Daten.json>  →  Zweig „daten“: aktuell.json  →  App
```

Das private Repo prüft und rechnet, dieses Werkzeug verschlüsselt und lädt hoch. Dafür braucht es kein Geheimnis und keinen Netlify-Deploy. Netlify baut nur `main`, der Datenstand liegt auf einem eigenen Zweig. Die App holt sich den neuen Stand beim Öffnen selbst (spätestens nach 5 Minuten).

## Was wo liegt

| Ort | Inhalt |
|---|---|
| `app/` | die App, ohne Fremdpakete und ohne Build-Schritt |
| `werkzeug/` | `aktualisieren` (verschlüsseln und hochladen), `lesen` (Vollständigkeit prüfen), `vorschau` (lokal ansehen), `schluessel-neu` (Passphrase wechseln), `schluessel.json` (öffentlicher Schlüssel, privater nur mit Passphrase nutzbar) |
| Zweig `daten` | nur `aktuell.json`, der verschlüsselte Stand |

## Verschlüsselung

ECDH P-256, HKDF und AES-256-GCM für die Daten. Der private Schlüssel ist mit der Passphrase verpackt (PBKDF2, 1 Million Runden, AES-256-GCM). Nach dem Entsperren liegt er nicht auslesbar im Browser-Speicher des Geräts.

Schrift: Commissioner, SIL Open Font License (`app/schriften/LICENSE.txt`).
