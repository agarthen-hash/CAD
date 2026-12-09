// snap.js – Fang: rastet die Mausposition auf markante Punkte ein.
//
// Reihenfolge (höchste Priorität zuerst):
//   1. Endpunkt   – Endpunkte von Linien und Bögen (innerhalb SNAP_RADIUS_PX)
//   2. Mittelpunkt – Mitte von Linien (innerhalb SNAP_RADIUS_PX)
//   3. Raster     – nächster Rasterknoten (immer, wenn eingeschaltet)
// Ohne Treffer bleibt die Mausposition unverändert.
//
// Das Ergebnis enthält neben den Koordinaten auch die Art und die
// Referenz (Punkt- bzw. Linien-ID). Ab v0.2 erzeugt das Linien-Werkzeug
// daraus automatisch Bedingungen (z. B. Koinzidenz).

import { distance, midpoint, roundTo } from '../core/geometry.js';
import { gridSteps } from '../render/grid.js';

export const SNAP_RADIUS_PX = 10;

export const SNAP_KINDS = Object.freeze({
  NONE: 'none',
  ENDPOINT: 'endpoint',
  MIDPOINT: 'midpoint',
  GRID: 'grid',
});

/** Standard-Einstellungen; das UI schaltet die Felder um. */
export function defaultSnapSettings() {
  return { endpoint: true, midpoint: true, grid: true };
}

/**
 * @param {import('../core/document.js').CadDocument} doc
 * @param {import('../render/viewport.js').Viewport} viewport
 * @param {{x:number, y:number}} world Mausposition in Weltkoordinaten
 * @param {{endpoint:boolean, midpoint:boolean, grid:boolean}} settings
 * @returns {{ x:number, y:number, kind:string, ref:string|null }}
 */
export function findSnap(doc, viewport, world, settings) {
  const tolerance = viewport.toWorldLength(SNAP_RADIUS_PX);

  if (settings.endpoint) {
    const hit = nearest(endpointCandidates(doc), world, tolerance);
    if (hit) return { x: hit.x, y: hit.y, kind: SNAP_KINDS.ENDPOINT, ref: hit.ref };
  }
  if (settings.midpoint) {
    const hit = nearest(midpointCandidates(doc), world, tolerance);
    if (hit) return { x: hit.x, y: hit.y, kind: SNAP_KINDS.MIDPOINT, ref: hit.ref };
  }
  if (settings.grid) {
    const { minor } = gridSteps(viewport.scale);
    return { x: cleanZero(roundTo(world.x, minor)), y: cleanZero(roundTo(world.y, minor)), kind: SNAP_KINDS.GRID, ref: null };
  }
  return { x: world.x, y: world.y, kind: SNAP_KINDS.NONE, ref: null };
}

/** Endpunkte von Linien und Bögen, Referenz ist die Punkt-ID. */
function* endpointCandidates(doc) {
  for (const e of doc.entities.values()) {
    const ids = e.type === 'line' ? [e.p1, e.p2] : e.type === 'arc' ? [e.start, e.end] : [];
    for (const id of ids) {
      const p = doc.getPoint(id);
      if (p) yield { x: p.x, y: p.y, ref: id };
    }
  }
}

/** Mittelpunkte von Linien, Referenz ist die Linien-ID. */
function* midpointCandidates(doc) {
  for (const e of doc.entities.values()) {
    if (e.type !== 'line') continue;
    const a = doc.getPoint(e.p1), b = doc.getPoint(e.p2);
    if (a && b) yield { ...midpoint(a, b), ref: e.id };
  }
}

function nearest(candidates, target, tolerance) {
  let best = null;
  let bestDist = tolerance;
  for (const c of candidates) {
    const d = distance(c, target);
    if (d <= bestDist) { best = c; bestDist = d; }
  }
  return best;
}

/** Vermeidet -0 und Rundungsreste wie 0.30000000000000004 in der Anzeige. */
function cleanZero(v) {
  const r = Math.round(v * 1e9) / 1e9;
  return r === 0 ? 0 : r;
}
