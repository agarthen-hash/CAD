// document.js – das CAD-Dokument: Punkte, Elemente, Änderungen.
//
// Lesen geht direkt (getPoint, getEntity, …). Ändern geht NUR über
// doc.transact(label, tx => { … }). Jede Änderung in einer Transaktion
// wird als umkehrbare Operation festgehalten; die ganze Transaktion ist
// genau ein Undo-Schritt. Wirft fn einen Fehler, wird alles zurückgerollt.
//
// Beispiel:
//   doc.transact('Linie zeichnen', (tx) => {
//     const a = tx.addPoint(0, 0);
//     const b = tx.addPoint(100, 0);
//     tx.addEntity('line', { p1: a, p2: b });
//   });

import { IdGenerator } from './ids.js';
import { createPoint, ENTITY_FACTORIES, referencedIds } from './entities.js';
import { History } from './history.js';

export class CadDocument {
  constructor({ historyLimit } = {}) {
    /** @type {Map<string, object>} */
    this.points = new Map();
    /** @type {Map<string, object>} Linien, Kreise, Bögen, Bemaßungen */
    this.entities = new Map();
    this.ids = new IdGenerator();
    this.history = new History(historyLimit);
    this._listeners = new Set();
    this._activeTx = null;
  }

  // --- Lesen ----------------------------------------------------------------

  getPoint(id) { return this.points.get(id) ?? null; }
  getEntity(id) { return this.entities.get(id) ?? null; }
  /** Punkt oder Element, egal welches. */
  get(id) { return this.points.get(id) ?? this.entities.get(id) ?? null; }
  has(id) { return this.points.has(id) || this.entities.has(id); }

  /** Alle Elemente, die auf die gegebene ID verweisen. */
  dependentsOf(id) {
    const result = [];
    for (const e of this.entities.values()) {
      if (referencedIds(e).includes(id)) result.push(e);
    }
    return result;
  }

  // --- Ändern ---------------------------------------------------------------

  /**
   * Führt Änderungen als eine Transaktion aus.
   * Verschachtelte Aufrufe hängen sich an die äußere Transaktion an.
   * @param {string} label Bezeichnung für Undo/Redo, z. B. 'Linie zeichnen'
   * @param {(tx: Transaction) => any} fn
   * @returns der Rückgabewert von fn
   */
  transact(label, fn) {
    if (this._activeTx) return fn(this._activeTx);

    const tx = new Transaction(this);
    this._activeTx = tx;
    let result;
    try {
      result = fn(tx);
    } catch (err) {
      // Alles Bisherige rückwärts zurücknehmen, dann Fehler weiterreichen.
      for (let i = tx.ops.length - 1; i >= 0; i--) tx.ops[i].revert(this);
      throw err;
    } finally {
      this._activeTx = null;
    }
    if (tx.ops.length > 0) {
      this.history.push({ label, ops: tx.ops });
      this._emit({ kind: 'transact', label });
    }
    return result;
  }

  undo() {
    if (this._activeTx) throw new Error('Undo während einer Transaktion ist nicht erlaubt');
    const entry = this.history.undo(this);
    if (entry) this._emit({ kind: 'undo', label: entry.label });
    return entry !== null;
  }

  redo() {
    if (this._activeTx) throw new Error('Redo während einer Transaktion ist nicht erlaubt');
    const entry = this.history.redo(this);
    if (entry) this._emit({ kind: 'redo', label: entry.label });
    return entry !== null;
  }

  // --- Events ---------------------------------------------------------------

  /**
   * Meldet sich für Änderungen an. Der Callback bekommt { kind, label }.
   * @returns {() => void} Funktion zum Abmelden
   */
  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit(event) {
    for (const fn of this._listeners) fn(event);
  }
}

/**
 * Sammelt Operationen während doc.transact(). Jede Methode führt ihre
 * Änderung sofort aus und merkt sich, wie sie rückgängig zu machen ist.
 */
export class Transaction {
  constructor(doc) {
    this.doc = doc;
    this.ops = [];
  }

  /** Neuer Punkt, liefert seine ID. */
  addPoint(x, y) {
    const point = createPoint(this.doc.ids.next('point'), x, y);
    this._run(insertOp('points', point));
    return point.id;
  }

  /**
   * Neues Element (line, circle, arc, dimension), liefert seine ID.
   * Alle Verweise müssen auf existierende Punkte/Elemente zeigen.
   */
  addEntity(type, props) {
    const factory = ENTITY_FACTORIES[type];
    if (!factory) throw new Error(`Unbekannter Elementtyp: ${type}`);
    const entity = factory(this.doc.ids.next(type), props);
    for (const ref of referencedIds(entity)) {
      if (!this.doc.has(ref)) throw new Error(`${entity.id} verweist auf fehlendes ${ref}`);
    }
    this._run(insertOp('entities', entity));
    return entity.id;
  }

  /** Verschiebt einen Punkt auf neue Koordinaten. */
  movePoint(id, x, y) {
    const p = this.doc.getPoint(id);
    if (!p) throw new Error(`Punkt ${id} existiert nicht`);
    createPoint(id, x, y); // nur zur Prüfung der Zahlen
    const before = { x: p.x, y: p.y };
    this._run({
      apply: (doc) => Object.assign(doc.points.get(id), { x, y }),
      revert: (doc) => Object.assign(doc.points.get(id), before),
    });
  }

  /** Setzt eine einfache Eigenschaft eines Elements, z. B. radius. */
  setProp(id, key, value) {
    const e = this.doc.getEntity(id);
    if (!e) throw new Error(`Element ${id} existiert nicht`);
    if (key === 'id' || key === 'type') throw new Error(`${key} darf nicht geändert werden`);
    const had = Object.hasOwn(e, key);
    const before = e[key];
    this._run({
      apply: (doc) => { doc.entities.get(id)[key] = value; },
      revert: (doc) => {
        const target = doc.entities.get(id);
        if (had) target[key] = before; else delete target[key];
      },
    });
  }

  /**
   * Entfernt einen Punkt oder ein Element.
   * Hängen noch andere Elemente daran, wird ein Fehler geworfen –
   * es sei denn cascade ist true, dann werden die Abhängigen mit entfernt.
   */
  remove(id, { cascade = false } = {}) {
    const dependents = this.doc.dependentsOf(id);
    if (dependents.length > 0) {
      if (!cascade) {
        throw new Error(`${id} wird noch benutzt von: ${dependents.map((d) => d.id).join(', ')}`);
      }
      for (const d of dependents) if (this.doc.has(d.id)) this.remove(d.id, { cascade: true });
    }
    if (this.doc.points.has(id)) this._run(deleteOp('points', this.doc.points.get(id)));
    else if (this.doc.entities.has(id)) this._run(deleteOp('entities', this.doc.entities.get(id)));
    else throw new Error(`${id} existiert nicht`);
  }

  _run(op) {
    op.apply(this.doc);
    this.ops.push(op);
  }
}

// --- Operationen --------------------------------------------------------------
// Gespeichert wird jeweils eine Kopie des Objekts, damit spätere Änderungen
// am lebenden Objekt den Undo-Zustand nicht verfälschen.

function insertOp(mapName, obj) {
  const copy = structuredClone(obj);
  return {
    apply: (doc) => doc[mapName].set(copy.id, structuredClone(copy)),
    revert: (doc) => doc[mapName].delete(copy.id),
  };
}

function deleteOp(mapName, obj) {
  const copy = structuredClone(obj);
  return {
    apply: (doc) => doc[mapName].delete(copy.id),
    revert: (doc) => doc[mapName].set(copy.id, structuredClone(copy)),
  };
}
