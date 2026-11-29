# trackcoin

Finanzmanager

---

# Tripcoin · Ausgaben-Tracker (CHF)

Eine kleine, lokal laufende Web-App zum Tracken monatlicher Ausgaben – inspiriert von Tripcoin.
Alle Beträge werden automatisch in **CHF** umgerechnet und angezeigt.

## Start

Keine Installation nötig:

- Doppelklick auf `index.html` (öffnet im Browser), **oder**
- `python3 -m http.server 8000` im Ordner `tripcoin/` und dann `http://localhost:8000` öffnen.

Alle Daten liegen im `localStorage` des Browsers (pro Browser/Gerät getrennt).
Über **Verwaltung → JSON exportieren/importieren** kannst du Daten sichern und auf ein
anderes Gerät übertragen.

## Funktionen

- **Mehrere Tracker** (z. B. «Allgemein», «Ferien», «Projekt XY») mit eigenem Monatsbudget in CHF – oben rechts umschaltbar.
- **Ausgaben erfassen:** Betrag, Währung, Datum, Zeit, Kategorie, Ort/Geschäft, Zahlungsart, Notiz. Klick auf eine Zeile = bearbeiten/löschen.
- **Alles in CHF:** Wechselkurse werden **automatisch abgerufen und angewendet** (EZB-Referenzkurse via `api.frankfurter.dev`, Fallback `open.er-api.com`) – beim App-Start und per Button «🔄 Aktuelle Kurse laden & anwenden». Angezeigter Stand + Quelle in der Verwaltung; manuelle Kurse bleiben als Offline-Fallback erhalten. Fremdwährungsbeträge werden umgerechnet, der Originalbetrag wird klein angezeigt.
- **Kategorien:** Standard-Kategorien vorhanden (Lebensmittel, Wohnen, Transport …), eigene mit Emoji + Farbe hinzufügbar.
- **Zahlungsarten:** Bar, Debitkarte, Kreditkarte, Twint, Überweisung … inkl. eigener.
- **Zeiträume:** Tag / Woche (Mo–So, KW) / Monat / 3 Monate / Jahr, mit ‹ › Navigation und «Heute».
- **Statistik pro Zeitraum:** Gesamt, Ø pro Tag, Budget des Zeitraums, **Verbleibend**, Balkendiagramm nach Kategorie und nach Zahlungsart.
- **Liste nach Tag sortiert** (neueste zuerst, umschaltbar), filterbar nach Kategorie, Zahlungsart und Freitext.
- **Vergleich:** beliebige Zeiträume (z. B. Monat vs. Monat, Woche vs. Woche) nebeneinander mit Differenz pro Kategorie.
- **Wiederkehrende Ausgaben:** z. B. Miete/Abos – werden automatisch gebucht, sobald der Tag im Monat erreicht ist (Tag 31 = letzter Monatstag), oder manuell per «Jetzt buchen».
- **Belege/Fotos:** Fotos direkt beim Erfassen anhängen (Kamera oder Datei), lokal im Browser (IndexedDB) gespeichert, inkl. in JSON-Export/Import.
- **Export:** JSON (komplett, inkl. Fotos als Base64) und CSV (aktiver Tracker).

## Auf dem Handy nutzen (GitHub Pages)

Die App ist eine reine Static-Web-App und kann direkt über **GitHub Pages** gehostet werden:

1. Repo → **Settings → Pages → Build and deployment → Source: Deploy from a branch**
2. Branch wählen (z. B. `main` nach dem Merge bzw. `vibe/trackcoin-app-1ee913`), Ordner `/ (root)` → **Save**
3. App auf dem Handy öffnen: `https://m-pi007.github.io/trackcoin/` (ggf. «Zum Home-Bildschirm hinzufügen»)

**Wichtig:** Daten (localStorage + Fotos in IndexedDB) liegen **pro Gerät und pro Browser-Origin** – Handy und Desktop sind also getrennte Speicher. Über **Verwaltung → JSON exportieren/importieren** kannst du alles inkl. Fotos zwischen Geräten übertragen.

## Tests

```bash
node tests/logic.test.js    # Kernlogik (Zeiträume, Umrechnung, Budget, Sortierung, CSV)
node tests/ui.smoke.test.js # rendert alle Ansichten headless und simuliert Erfassen/Bearbeiten
```

## Aufbau

- `index.html`, `styles.css` – Grundgerüst
- `js/logic.js` – reine Berechnungen (auch in Node testbar)
- `js/store.js` – Speicherung + Seed-Daten (Demo-Tracker mit Beispieleinträgen, löschbar)
- `js/app.js` – UI
- `tests/` – Node-Tests

## Hinweise

- Die Wechselkurse werden automatisch aktualisiert (EZB-Referenzkurse, i. d. R. Vortag). Ohne Internetverbindung werden die zuletzt gespeicherten Kurse verwendet – manuelle Anpassung jederzeit möglich.
- Beim Löschen einer Kategorie/Zahlungsart, die noch verwendet wird, ist der Lösch-Button deaktiviert.
