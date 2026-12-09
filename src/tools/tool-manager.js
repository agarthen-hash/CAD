// tool-manager.js – nimmt Maus- und Tastatureingaben entgegen.
//
// Aufgaben:
//  - Navigation (Zoom per Mausrad, Pan per mittlerer Maustaste oder
//    Leertaste + Ziehen) – unabhängig vom Werkzeug
//  - Fang berechnen und dem aktiven Werkzeug fertige Ereignisse geben:
//    { screen, world, snap }
//  - Tastenkürzel (Esc, Strg+Z, Strg+Y, Werkzeug-Buchstaben)
//  - Fang-Marker zeichnen
//
// Ein Werkzeug ist ein Objekt mit (alle optional außer name/label):
//   name, label, hint, activate(), deactivate(),
//   onPointerMove(ev), onClick(ev), onCancel() → bool,
//   drawOverlay(ctx, viewport, colors)

import { findSnap, defaultSnapSettings, SNAP_KINDS } from './snap.js';

const ZOOM_PER_WHEEL_UNIT = 0.0015;

export class ToolManager {
  constructor({ canvas, doc, viewport, renderer }) {
    this.canvas = canvas;
    this.doc = doc;
    this.viewport = viewport;
    this.renderer = renderer;
    this.tools = new Map();
    this.shortcuts = new Map(); // Taste → Werkzeugname
    this.active = null;
    this.snapSettings = defaultSnapSettings();
    /** Letztes Fang-Ergebnis, null wenn die Maus nicht über dem Canvas ist */
    this.snap = null;
    /** Wird bei Mausbewegung mit { world, snap } aufgerufen (Statuszeile). */
    this.onStatus = null;
    /** Wird beim Werkzeugwechsel mit dem Werkzeug aufgerufen (Toolbar). */
    this.onToolChange = null;

    this._pan = null;      // { x, y, pointerId } während des Verschiebens
    this._spaceDown = false;

    renderer.overlay = (ctx, v, colors) => this._drawOverlay(ctx, v, colors);
    this._bindEvents();
  }

  /** Meldet ein Werkzeug an, optional mit Tastenkürzel (z. B. 'l'). */
  register(tool, shortcut) {
    this.tools.set(tool.name, tool);
    if (shortcut) this.shortcuts.set(shortcut.toLowerCase(), tool.name);
  }

  activate(name) {
    const tool = this.tools.get(name);
    if (!tool) throw new Error(`Unbekanntes Werkzeug: ${name}`);
    this.active?.deactivate?.();
    this.active = tool;
    tool.activate?.();
    this.onToolChange?.(tool);
    this.renderer.requestRender();
  }

  /** Fang neu berechnen, z. B. nach Umschalten der Fang-Optionen. */
  refreshSnap() {
    if (this._lastScreen) this._updatePointer(this._lastScreen);
  }

  // --- Ereignisse -------------------------------------------------------------

  _bindEvents() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    c.addEventListener('pointermove', (e) => this._onPointerMove(e));
    c.addEventListener('pointerup', (e) => this._onPointerUp(e));
    c.addEventListener('pointerleave', () => {
      this.snap = null;
      this._lastScreen = null;
      this.renderer.requestRender();
    });
    c.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this._cancel();
    });
    c.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') { this._spaceDown = false; this.canvas.classList.remove('is-pan-ready'); }
    });
  }

  _screenPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _onPointerDown(e) {
    const screen = this._screenPos(e);
    const wantsPan = e.button === 1 || (e.button === 0 && this._spaceDown);
    if (wantsPan) {
      e.preventDefault();
      this._pan = { x: screen.x, y: screen.y, pointerId: e.pointerId };
      this.canvas.setPointerCapture(e.pointerId);
      this.canvas.classList.add('is-panning');
      return;
    }
    if (e.button === 0 && this.active?.onClick) {
      this._updatePointer(screen);
      this.active.onClick(this._event(screen));
      this.renderer.requestRender();
    }
  }

  _onPointerMove(e) {
    const screen = this._screenPos(e);
    if (this._pan) {
      this.viewport.pan(screen.x - this._pan.x, screen.y - this._pan.y);
      this._pan.x = screen.x;
      this._pan.y = screen.y;
    }
    this._updatePointer(screen);
  }

  _onPointerUp(e) {
    if (this._pan && e.pointerId === this._pan.pointerId) {
      this.canvas.releasePointerCapture(e.pointerId);
      this.canvas.classList.remove('is-panning');
      this._pan = null;
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const screen = this._screenPos(e);
    // deltaMode 1 = Zeilen (Firefox), grob in Pixel umrechnen
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.viewport.zoomAt(screen.x, screen.y, Math.exp(-delta * ZOOM_PER_WHEEL_UNIT));
    this._updatePointer(screen);
  }

  _onKeyDown(e) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const key = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;

    if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); this.doc.undo(); return; }
    if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); this.doc.redo(); return; }
    if (e.key === 'Escape') { this._cancel(); return; }
    if (e.code === 'Space') {
      e.preventDefault();
      this._spaceDown = true;
      this.canvas.classList.add('is-pan-ready');
      return;
    }
    if (!mod && !e.altKey && this.shortcuts.has(key)) this.activate(this.shortcuts.get(key));
  }

  _cancel() {
    this.active?.onCancel?.();
    this.renderer.requestRender();
  }

  // --- Hilfen -----------------------------------------------------------------

  _updatePointer(screen) {
    this._lastScreen = screen;
    const world = this.viewport.screenToWorld(screen);
    this.snap = findSnap(this.doc, this.viewport, world, this.snapSettings);
    this.active?.onPointerMove?.(this._event(screen, world));
    this.onStatus?.({ world, snap: this.snap });
    this.renderer.requestRender();
  }

  _event(screen, world = this.viewport.screenToWorld(screen)) {
    return { screen, world, snap: this.snap };
  }

  _drawOverlay(ctx, viewport, colors) {
    this.active?.drawOverlay?.(ctx, viewport, colors);
    if (this.snap && !this._pan) drawSnapMarker(ctx, viewport.worldToScreen(this.snap), this.snap.kind, colors.snap);
  }
}

/** Quadrat = Endpunkt, Dreieck = Mittelpunkt, kleines Kreuz = Raster. */
function drawSnapMarker(ctx, s, kind, color) {
  if (kind === SNAP_KINDS.NONE) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (kind === SNAP_KINDS.ENDPOINT) {
    ctx.rect(s.x - 5, s.y - 5, 10, 10);
  } else if (kind === SNAP_KINDS.MIDPOINT) {
    ctx.moveTo(s.x, s.y - 6);
    ctx.lineTo(s.x + 6, s.y + 5);
    ctx.lineTo(s.x - 6, s.y + 5);
    ctx.closePath();
  } else if (kind === SNAP_KINDS.GRID) {
    ctx.moveTo(s.x - 4, s.y); ctx.lineTo(s.x + 4, s.y);
    ctx.moveTo(s.x, s.y - 4); ctx.lineTo(s.x, s.y + 4);
  }
  ctx.stroke();
  ctx.restore();
}
