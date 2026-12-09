// viewport.js – Umrechnung zwischen Welt (mm, Y nach oben) und Bildschirm
// (CSS-Pixel, Y nach unten), dazu Zoom und Pan.
//
// Bildschirm = offset + Welt * scale, wobei Y gespiegelt wird.

export const MIN_SCALE = 0.001; // px pro mm
export const MAX_SCALE = 1000;

export class Viewport {
  constructor() {
    this.scale = 2;    // Pixel pro mm
    this.offsetX = 0;  // Bildschirmposition des Weltursprungs
    this.offsetY = 0;
    this.width = 0;    // Größe der Zeichenfläche in CSS-Pixeln
    this.height = 0;
  }

  /** Neue Größe der Zeichenfläche. Beim ersten Mal wird der Ursprung zentriert. */
  resize(width, height) {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    if (first) this.center({ x: 0, y: 0 });
  }

  worldToScreen(p) {
    return { x: this.offsetX + p.x * this.scale, y: this.offsetY - p.y * this.scale };
  }

  screenToWorld(s) {
    return { x: (s.x - this.offsetX) / this.scale, y: (this.offsetY - s.y) / this.scale };
  }

  /** Länge in mm → Pixel und umgekehrt. */
  toScreenLength(mm) { return mm * this.scale; }
  toWorldLength(px) { return px / this.scale; }

  /** Verschiebt die Ansicht um dx/dy Bildschirmpixel. */
  pan(dx, dy) {
    this.offsetX += dx;
    this.offsetY += dy;
  }

  /** Zoomt um factor, wobei der Weltpunkt unter (sx, sy) stehen bleibt. */
  zoomAt(sx, sy, factor) {
    const anchor = this.screenToWorld({ x: sx, y: sy });
    this.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.scale * factor));
    this.offsetX = sx - anchor.x * this.scale;
    this.offsetY = sy + anchor.y * this.scale;
  }

  /** Setzt einen Weltpunkt in die Mitte der Zeichenfläche. */
  center(p) {
    this.offsetX = this.width / 2 - p.x * this.scale;
    this.offsetY = this.height / 2 + p.y * this.scale;
  }

  /** Sichtbarer Weltbereich als { minX, minY, maxX, maxY }. */
  visibleWorldRect() {
    const a = this.screenToWorld({ x: 0, y: this.height });
    const b = this.screenToWorld({ x: this.width, y: 0 });
    return { minX: a.x, minY: a.y, maxX: b.x, maxY: b.y };
  }
}
