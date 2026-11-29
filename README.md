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
- **Alles in CHF:** Wechselkurse (CHF, EUR, USD, GBP, JPY …) sind in der Verwaltung anpassbar; Fremdwährungsbeträge werden umgerechnet, der Originalbetrag wird klein angezeigt.
- **Kategorien:** Standard-Kategorien vorhanden (Lebensmittel, Wohnen, Transport …), eigene mit Emoji + Farbe hinzufügbar.
- **Zahlungsarten:** Bar, Debitkarte, Kreditkarte, Twint, Überweisung … inkl. eigener.
- **Zeiträume:** Tag / Woche (Mo–So, KW) / Monat / 3 Monate / Jahr, mit ‹ › Navigation und «Heute».
- **Statistik pro Zeitraum:** Gesamt, Ø pro Tag, Budget des Zeitraums, **Verbleibend**, Balkendiagramm nach Kategorie und nach Zahlungsart.
- **Liste nach Tag sortiert** (neueste zuerst, umschaltbar), filterbar nach Kategorie, Zahlungsart und Freitext.
- **Vergleich:** beliebige Zeiträume (z. B. Monat vs. Monat, Woche vs. Woche) nebeneinander mit Differenz pro Kategorie.
- **Export:** JSON (komplett) und CSV (aktiver Tracker).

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

- Die Wechselkurse sind Schätzwerte und werden **nicht** live aktualisiert – bitte regelmässig in der Verwaltung pflegen.
- Beim Löschen einer Kategorie/Zahlungsart, die noch verwendet wird, ist der Lösch-Button deaktiviert.
