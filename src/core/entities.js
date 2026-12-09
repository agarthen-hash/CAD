// entities.js – Fabrikfunktionen für alle Modell-Elemente.
//
// Grundregel: Elemente speichern KEINE Koordinaten, sondern nur IDs von
// Punkten. Nur der Punkt selbst hat x/y. So können später Bedingungen
// (Constraints) an Punkten andocken und der Solver muss nur Punkte bewegen.
//
// Alle Elemente sind einfache, JSON-fähige Objekte.

/** Punkt: der einzige Typ mit Koordinaten (mm, Y nach oben). */
export function createPoint(id, x, y) {
  assertNumber(x, 'x');
  assertNumber(y, 'y');
  return { id, type: 'point', x, y };
}

/** Linie zwischen zwei Punkten. */
export function createLine(id, { p1, p2 }) {
  assertId(p1, 'p1');
  assertId(p2, 'p2');
  if (p1 === p2) throw new Error('Linie braucht zwei verschiedene Punkte');
  return { id, type: 'line', p1, p2 };
}

/** Kreis aus Mittelpunkt und Radius (Radius ist ein Wert, später per Bedingung steuerbar). */
export function createCircle(id, { center, radius }) {
  assertId(center, 'center');
  assertNumber(radius, 'radius');
  if (radius <= 0) throw new Error('Radius muss größer als 0 sein');
  return { id, type: 'circle', center, radius };
}

/**
 * Bogen gegen den Uhrzeigersinn von start nach end um center.
 * Der Radius ergibt sich aus center→start. Dass end auf demselben Kreis
 * liegt, sichert ab v0.2 eine Bedingung; bis dahin wird nur der Winkel
 * von end benutzt.
 */
export function createArc(id, { center, start, end }) {
  assertId(center, 'center');
  assertId(start, 'start');
  assertId(end, 'end');
  if (new Set([center, start, end]).size !== 3) {
    throw new Error('Bogen braucht drei verschiedene Punkte');
  }
  return { id, type: 'arc', center, start, end };
}

/** Erlaubte Bemaßungsarten. */
export const DIMENSION_KINDS = Object.freeze(['linear', 'radius', 'diameter', 'angle']);

/**
 * Bemaßung. refs enthält Punkt- oder Element-IDs, je nach Art:
 *  - linear:   [punktA, punktB]
 *  - radius:   [kreisOderBogen]
 *  - diameter: [kreisOderBogen]
 *  - angle:    [linieA, linieB]
 * offset ist der Abstand der Maßlinie vom Objekt in mm.
 */
export function createDimension(id, { kind, refs, offset = 10 }) {
  if (!DIMENSION_KINDS.includes(kind)) throw new Error(`Unbekannte Bemaßungsart: ${kind}`);
  if (!Array.isArray(refs) || refs.length === 0) throw new Error('Bemaßung braucht refs');
  refs.forEach((r, i) => assertId(r, `refs[${i}]`));
  assertNumber(offset, 'offset');
  return { id, type: 'dimension', kind, refs: [...refs], offset };
}

/** Zuordnung Typ → Fabrik, wird vom Dokument benutzt. */
export const ENTITY_FACTORIES = Object.freeze({
  line: createLine,
  circle: createCircle,
  arc: createArc,
  dimension: createDimension,
});

/**
 * Liefert alle IDs, auf die ein Element verweist (Punkte und ggf. Elemente).
 * Wird gebraucht, um Verweise zu prüfen und Abhängigkeiten zu finden.
 */
export function referencedIds(entity) {
  switch (entity.type) {
    case 'line': return [entity.p1, entity.p2];
    case 'circle': return [entity.center];
    case 'arc': return [entity.center, entity.start, entity.end];
    case 'dimension': return [...entity.refs];
    default: return [];
  }
}

// --- interne Prüfungen -----------------------------------------------------

function assertNumber(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new Error(`${name} muss eine endliche Zahl sein, ist aber ${v}`);
  }
}

function assertId(v, name) {
  if (typeof v !== 'string' || v.length === 0) {
    throw new Error(`${name} muss eine ID (String) sein, ist aber ${v}`);
  }
}
