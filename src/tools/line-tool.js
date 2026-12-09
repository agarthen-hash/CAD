// line-tool.js – Werkzeug „Linie“.
//
// Bedienung: Klick setzt den Startpunkt, jeder weitere Klick schließt eine
// Linie ab und beginnt die nächste am selben Punkt (Kette).
// Esc oder Rechtsklick beendet die Kette.
//
// Jede Linie bekommt zwei EIGENE Punkte, auch wenn sie an einen
// vorhandenen Punkt gefangen wurde. Ab v0.2 wird dort stattdessen eine
// Koinzidenz-Bedingung angelegt (siehe snap.ref).

import { angleDeg, distance, samePosition } from '../core/geometry.js';
import { formatMm } from '../render/renderer.js';

export class LineTool {
  constructor(doc) {
    this.doc = doc;
    this.name = 'line';
    this.label = 'Linie';
    this.hint = 'Klick: Startpunkt · Klick: Endpunkt · Esc/Rechtsklick: beenden';
    /** Startpunkt der laufenden Linie: { x, y, kind, ref } oder null */
    this.start = null;
    /** Aktuelle (gefangene) Mausposition */
    this.cursor = null;
  }

  activate() { this.start = null; this.cursor = null; }
  deactivate() { this.start = null; this.cursor = null; }

  onPointerMove({ snap }) {
    this.cursor = snap;
  }

  onClick({ snap }) {
    if (!this.start) {
      this.start = snap;
      return;
    }
    if (samePosition(this.start, snap)) return; // Linie der Länge 0 ignorieren

    const a = this.start;
    this.doc.transact('Linie zeichnen', (tx) => {
      const p1 = tx.addPoint(a.x, a.y);
      const p2 = tx.addPoint(snap.x, snap.y);
      tx.addEntity('line', { p1, p2 });
      // TODO v0.2: bei a.kind/snap.kind === 'endpoint' Koinzidenz zu a.ref/snap.ref anlegen
    });
    this.start = snap; // Kette fortsetzen
  }

  /** Esc/Rechtsklick. Liefert true, wenn etwas abgebrochen wurde. */
  onCancel() {
    if (!this.start) return false;
    this.start = null;
    return true;
  }

  /** Gummiband-Vorschau mit Länge und Winkel. */
  drawOverlay(ctx, viewport, colors) {
    if (!this.start || !this.cursor) return;
    const a = viewport.worldToScreen(this.start);
    const b = viewport.worldToScreen(this.cursor);
    ctx.save();
    ctx.strokeStyle = colors.preview;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const len = distance(this.start, this.cursor);
    if (len > 0) {
      const ang = angleDeg(this.start, this.cursor);
      ctx.fillStyle = colors.text;
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`${formatMm(len)} mm  ∠ ${formatMm(ang)}°`, b.x + 14, b.y + 14);
    }
    ctx.restore();
  }
}
