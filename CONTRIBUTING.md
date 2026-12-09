# Mitmachen

Schön, dass du mitmachen willst! Issues und Pull Requests dürfen gern auch auf Englisch sein.

## Grundsätze

- **Kein Framework, kein Build.** Vanilla JavaScript mit ES-Modulen. Wer das Repo klont und einen lokalen Webserver startet, muss sofort loslegen können. Keine npm-Abhängigkeiten für die Anwendung selbst.
- **Kleine Module mit einer Aufgabe.** Eine Datei sollte in ein paar Minuten zu verstehen sein. Wird sie lang (Richtwert: 300 Zeilen), lieber aufteilen.
- **Klare Namen statt Abkürzungen.** `createLine`, `screenToWorld`, `dependentsOf` – nicht `mkL`, `s2w`, `deps`.
- **Kommentare auf Deutsch.** Jede Datei beginnt mit einem kurzen Kopfkommentar: Was macht das Modul, wie benutzt man es.

## Architektur-Regeln

1. **`src/core` kennt kein DOM.** Modell, IDs, Undo/Redo und Geometrie müssen auch unter Node laufen. So bleiben sie testbar und später für den Solver nutzbar.
2. **Elemente verweisen auf Punkte per ID.** Nur Punkte haben Koordinaten. Neue Elementtypen bekommen eine Fabrikfunktion in `src/core/entities.js` und einen Eintrag in `referencedIds()`.
3. **Änderungen nur über `doc.transact()`.** Niemals `doc.points` oder `doc.entities` direkt beschreiben, sonst stimmt Undo/Redo nicht mehr. Eine Benutzeraktion = eine Transaktion = ein Undo-Schritt.
4. **Neue Grundoperationen** (z. B. für den Solver) kommen in die Klasse `Transaction` in `src/core/document.js` und müssen sich selbst umkehren können (`apply`/`revert`).
5. **Werkzeuge** liegen in `src/tools/` und folgen der Schnittstelle, die in `tool-manager.js` beschrieben ist. Sie bekommen fertige Ereignisse mit Fang-Ergebnis und ändern das Modell nur über Transaktionen.
6. **Einheiten:** Modell in mm, Y-Achse nach oben. Die Umrechnung auf den Bildschirm macht ausschließlich `src/render/viewport.js`.

## Tests

- Im Browser: `test/selftest.html` öffnen (über den lokalen Webserver).
- Ohne Browser (Node 22+): `node test/run-node.mjs`.
- Neue Funktionen in `src/core` oder `src/tools/snap.js` brauchen Tests. Tests liegen in `test/*.test.js` und werden in `selftest.html` und `run-node.mjs` importiert.

## Ablauf

1. Issue aufmachen oder ein vorhandenes kommentieren, damit wir doppelte Arbeit vermeiden.
2. Branch von `main` anlegen, z. B. `feature/kreis-werkzeug` oder `fix/zoom-sprung`.
3. Kleine, thematisch saubere Commits. Commit-Nachrichten gern im Stil `core: Bogen-Validierung ergänzt`.
4. Selbsttest grün? Dann Pull Request mit kurzer Beschreibung: Was, warum, wie getestet.

## Code-Stil

- 2 Leerzeichen Einrückung, Semikolons, einfache Anführungszeichen.
- `const` bevorzugen, `let` wenn nötig, kein `var`.
- Öffentliche Funktionen mit kurzem JSDoc-Kommentar (Parameter, Rückgabe).
- Fehler mit verständlicher deutscher Meldung werfen (`throw new Error('Radius muss größer als 0 sein')`).
