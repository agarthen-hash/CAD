// ids.js – Vergabe stabiler IDs für Punkte und Elemente.
//
// Eine ID besteht aus einem kurzen Präfix je Typ und einem fortlaufenden
// Zähler, z. B. "p1", "l3", "c2". Die Zählerstände gehören zum Dokument,
// damit IDs auch nach Speichern/Laden eindeutig bleiben.
// Eine einmal vergebene ID wird nie wieder verwendet, auch nicht nach Undo.

/** Präfix je Typ. Neue Typen hier eintragen. */
export const ID_PREFIX = Object.freeze({
  point: 'p',
  line: 'l',
  circle: 'c',
  arc: 'a',
  dimension: 'd',
});

export class IdGenerator {
  /**
   * @param {Object<string, number>} [counters] bisherige Zählerstände je Typ
   */
  constructor(counters = {}) {
    this.counters = { ...counters };
  }

  /**
   * Liefert die nächste freie ID für einen Typ.
   * @param {string} type z. B. 'point' oder 'line'
   * @returns {string}
   */
  next(type) {
    const prefix = ID_PREFIX[type];
    if (!prefix) throw new Error(`Unbekannter Typ für ID-Vergabe: ${type}`);
    const n = (this.counters[type] ?? 0) + 1;
    this.counters[type] = n;
    return prefix + n;
  }

  /** Zählerstände als einfaches Objekt (für späteres Speichern). */
  toJSON() {
    return { ...this.counters };
  }
}
