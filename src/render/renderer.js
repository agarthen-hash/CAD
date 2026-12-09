// renderer.js – zeichnet Raster, Modell und Werkzeug-Vorschau auf ein Canvas.
//
// Neu gezeichnet wird nur auf Anforderung (requestRender), gebündelt per
// requestAnimationFrame. Farben kommen aus CSS-Variablen (styles/app.css),
// damit das Aussehen ohne JS-Änderung anpassbar ist.

import { drawGrid } from './grid.js';
import { distance, midpoint } from '../core/geometry.js';

const COLOR_VARS = {
  background: '--cad-bg',
  gridMinor: '--cad-grid-minor',
  gridMajor: '--cad-grid-major',
  axis: '--cad-axis',
  entity: '--cad-entity',
  point: '--cad-point',
  preview: '--cad-preview',
  snap: '--cad-snap',
  dimension: '--cad-dimension',
  text: '--cad-text',
};

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('../core/document.js').CadDocument} doc
   * @param {import('./viewport.js').Viewport} viewport
   */
  constructor(canvas, doc, viewport) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.doc = doc;
    this.viewport = viewport;
    /** Wird pro Frame aufgerufen, um Werkzeug-Vorschau zu zeichnen. */
    this.overlay = null;
    this._frame = 0;
    this.colors = readColors(canvas);

    doc.onChange(() => this.requestRender());
    new ResizeObserver(() => this._resize()).observe(canvas);
    this._resize();
  }

  /** Fordert ein Neuzeichnen im nächsten Frame an (mehrfach aufrufen ist billig). */
  requestRender() {
    if (this._frame) return;
    this._frame = requestAnimationFrame(() => {
      this._frame = 0;
      this.render();
    });
  }

  render() {
    const { ctx, viewport: v, colors } = this;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = colors.background;
    ctx.fillRect(0, 0, v.width, v.height);

    drawGrid(ctx, v, colors);
    this._drawEntities();
    this._drawPoints();
    if (this.overlay) this.overlay(ctx, v, colors);
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.viewport.resize(rect.width, rect.height);
    this.render();
  }

  _drawEntities() {
    const { ctx, doc, viewport: v, colors } = this;
    const P = (id) => v.worldToScreen(doc.getPoint(id));

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = colors.entity;
    ctx.beginPath();
    for (const e of doc.entities.values()) {
      if (e.type === 'line') {
        const a = P(e.p1), b = P(e.p2);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      } else if (e.type === 'circle') {
        const c = P(e.center), r = v.toScreenLength(e.radius);
        ctx.moveTo(c.x + r, c.y);
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      } else if (e.type === 'arc') {
        const cw = doc.getPoint(e.center), sw = doc.getPoint(e.start), ew = doc.getPoint(e.end);
        const c = v.worldToScreen(cw), r = v.toScreenLength(distance(cw, sw));
        // Welt: gegen Uhrzeigersinn. Bildschirm-Y ist gespiegelt, daher Winkel negieren.
        const a0 = -Math.atan2(sw.y - cw.y, sw.x - cw.x);
        const a1 = -Math.atan2(ew.y - cw.y, ew.x - cw.x);
        const s = v.worldToScreen(sw);
        ctx.moveTo(s.x, s.y);
        ctx.arc(c.x, c.y, r, a0, a1, true);
      }
    }
    ctx.stroke();

    for (const e of doc.entities.values()) {
      if (e.type === 'dimension') this._drawDimension(e);
    }
  }

  /** Einfache Darstellung für lineare Bemaßungen. Weitere Arten folgen mit dem Bemaßungs-Werkzeug. */
  _drawDimension(dim) {
    if (dim.kind !== 'linear') return;
    const { ctx, doc, viewport: v, colors } = this;
    const a = doc.getPoint(dim.refs[0]), b = doc.getPoint(dim.refs[1]);
    if (!a || !b) return;
    const len = distance(a, b);
    if (len === 0) return;
    // Normale zur Strecke, um die Maßlinie um offset zu versetzen
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    const a2 = { x: a.x + nx * dim.offset, y: a.y + ny * dim.offset };
    const b2 = { x: b.x + nx * dim.offset, y: b.y + ny * dim.offset };
    const [sa, sb, sa2, sb2] = [a, b, a2, b2].map((p) => v.worldToScreen(p));
    ctx.strokeStyle = colors.dimension;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sa.x, sa.y); ctx.lineTo(sa2.x, sa2.y);
    ctx.moveTo(sb.x, sb.y); ctx.lineTo(sb2.x, sb2.y);
    ctx.moveTo(sa2.x, sa2.y); ctx.lineTo(sb2.x, sb2.y);
    ctx.stroke();
    const m = v.worldToScreen(midpoint(a2, b2));
    ctx.fillStyle = colors.dimension;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(formatMm(len), m.x, m.y - 3);
  }

  _drawPoints() {
    const { ctx, doc, viewport: v, colors } = this;
    ctx.fillStyle = colors.point;
    for (const p of doc.points.values()) {
      const s = v.worldToScreen(p);
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
  }
}

/** Formatiert eine Länge in mm für die Anzeige (max. 2 Nachkommastellen). */
export function formatMm(value) {
  return `${Number(value.toFixed(2))}`;
}

function readColors(el) {
  const style = getComputedStyle(el);
  const colors = {};
  for (const [key, cssVar] of Object.entries(COLOR_VARS)) {
    colors[key] = style.getPropertyValue(cssVar).trim() || '#888';
  }
  return colors;
}
