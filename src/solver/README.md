# Solver (ab v0.2)

Hier entsteht der Constraint-Solver. Geplant:

- Bedingungen als eigene Objekte im Dokument (`doc.constraints`), die Punkte und Elemente per ID referenzieren
  (z. B. `{ id, type: 'coincident', a: 'p3', b: 'p7' }`).
- Der Solver verschiebt nur Punkte (`tx.movePoint`) und setzt Werte (`tx.setProp`), innerhalb derselben
  Transaktion wie die auslösende Benutzeraktion – dadurch ist auch das Lösen undo-fähig.
- Kein DOM, damit er unter Node testbar bleibt.
