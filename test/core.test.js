// core.test.js – Tests für Datenmodell und Undo/Redo (src/core).

import { test, assert, assertEqual, assertThrows } from './runner.js';
import { CadDocument } from '../src/core/document.js';
import { IdGenerator } from '../src/core/ids.js';
import { History } from '../src/core/history.js';
import { gridSteps } from '../src/render/grid.js';
import { Viewport } from '../src/render/viewport.js';

/** Hilfsfunktion: Dokument mit einer Linie (0,0)–(100,0). */
function docWithLine() {
  const doc = new CadDocument();
  const ids = doc.transact('Linie', (tx) => {
    const p1 = tx.addPoint(0, 0);
    const p2 = tx.addPoint(100, 0);
    const line = tx.addEntity('line', { p1, p2 });
    return { p1, p2, line };
  });
  return { doc, ...ids };
}

// --- IDs ------------------------------------------------------------------------

test('IDs sind eindeutig und haben ein Typ-Präfix', () => {
  const g = new IdGenerator();
  assertEqual([g.next('point'), g.next('point'), g.next('line')], ['p1', 'p2', 'l1']);
});

test('IDs werden nach Undo nicht wiederverwendet', () => {
  const doc = new CadDocument();
  doc.transact('a', (tx) => tx.addPoint(0, 0));
  doc.undo();
  const id = doc.transact('b', (tx) => tx.addPoint(1, 1));
  assertEqual(id, 'p2');
});

test('IdGenerator übernimmt gespeicherte Zählerstände', () => {
  const g = new IdGenerator({ point: 41 });
  assertEqual(g.next('point'), 'p42');
});

// --- Datenmodell ------------------------------------------------------------------

test('Linie referenziert Punkte per ID, nicht per Koordinaten', () => {
  const { doc, p1, p2, line } = docWithLine();
  const l = doc.getEntity(line);
  assertEqual(l, { id: line, type: 'line', p1, p2 });
  assert(!('x' in l), 'Linie darf keine Koordinaten enthalten');
});

test('Alle Elementtypen lassen sich anlegen', () => {
  const doc = new CadDocument();
  doc.transact('alles', (tx) => {
    const c = tx.addPoint(0, 0);
    const s = tx.addPoint(10, 0);
    const e = tx.addPoint(0, 10);
    const circle = tx.addEntity('circle', { center: c, radius: 5 });
    tx.addEntity('arc', { center: c, start: s, end: e });
    tx.addEntity('dimension', { kind: 'linear', refs: [s, e] });
    tx.addEntity('dimension', { kind: 'radius', refs: [circle] });
  });
  const types = [...doc.entities.values()].map((x) => x.type).sort();
  assertEqual(types, ['arc', 'circle', 'dimension', 'dimension']);
});

test('Verweis auf fehlenden Punkt wird abgelehnt', () => {
  const doc = new CadDocument();
  assertThrows(() => doc.transact('x', (tx) => tx.addEntity('line', { p1: 'p98', p2: 'p99' })), /fehlendes/);
  assertEqual(doc.entities.size, 0);
});

test('Ungültige Werte werden abgelehnt', () => {
  const doc = new CadDocument();
  assertThrows(() => doc.transact('x', (tx) => tx.addPoint(NaN, 0)), /endliche Zahl/);
  assertThrows(() => doc.transact('x', (tx) => {
    const c = tx.addPoint(0, 0);
    tx.addEntity('circle', { center: c, radius: -1 });
  }), /Radius/);
  assertThrows(() => doc.transact('x', (tx) => {
    const p = tx.addPoint(0, 0);
    tx.addEntity('line', { p1: p, p2: p });
  }), /verschiedene/);
  assertEqual(doc.points.size, 0, 'nach Fehlern darf nichts übrig bleiben');
});

test('Punkt, der noch benutzt wird, lässt sich nicht einfach löschen', () => {
  const { doc, p1 } = docWithLine();
  assertThrows(() => doc.transact('löschen', (tx) => tx.remove(p1)), /benutzt/);
  assert(doc.getPoint(p1), 'Punkt muss noch da sein');
});

test('Löschen mit cascade entfernt Abhängige mit', () => {
  const { doc, p1, line } = docWithLine();
  doc.transact('löschen', (tx) => tx.remove(p1, { cascade: true }));
  assert(!doc.has(p1) && !doc.has(line));
  doc.undo();
  assert(doc.has(p1) && doc.has(line), 'Undo stellt beides wieder her');
});

test('dependentsOf findet Linien an einem Punkt', () => {
  const { doc, p2, line } = docWithLine();
  assertEqual(doc.dependentsOf(p2).map((e) => e.id), [line]);
});

// --- Undo/Redo --------------------------------------------------------------------

test('Undo/Redo von Hinzufügen', () => {
  const { doc, line } = docWithLine();
  assert(doc.undo());
  assertEqual([doc.points.size, doc.entities.size], [0, 0]);
  assert(doc.redo());
  assertEqual([doc.points.size, doc.entities.size], [2, 1]);
  assert(doc.getEntity(line));
});

test('Eine Transaktion ist genau ein Undo-Schritt', () => {
  const { doc } = docWithLine();
  assertEqual(doc.history.undoStack.length, 1);
});

test('Undo/Redo von Verschieben und Eigenschaften', () => {
  const doc = new CadDocument();
  const { p, c } = doc.transact('anlegen', (tx) => {
    const p = tx.addPoint(1, 2);
    return { p, c: tx.addEntity('circle', { center: p, radius: 5 }) };
  });
  doc.transact('ändern', (tx) => {
    tx.movePoint(p, 10, 20);
    tx.setProp(c, 'radius', 7);
  });
  doc.undo();
  assertEqual([doc.getPoint(p).x, doc.getPoint(p).y, doc.getEntity(c).radius], [1, 2, 5]);
  doc.redo();
  assertEqual([doc.getPoint(p).x, doc.getPoint(p).y, doc.getEntity(c).radius], [10, 20, 7]);
});

test('Redo verfällt nach einer neuen Aktion', () => {
  const { doc } = docWithLine();
  doc.undo();
  doc.transact('neu', (tx) => tx.addPoint(5, 5));
  assert(!doc.history.canRedo());
  assert(!doc.redo());
});

test('Fehler mitten in der Transaktion rollt alles zurück', () => {
  const { doc } = docWithLine();
  assertThrows(() => doc.transact('kaputt', (tx) => {
    tx.addPoint(1, 1);
    tx.addPoint(2, 2);
    throw new Error('Absicht');
  }), /Absicht/);
  assertEqual([doc.points.size, doc.history.undoStack.length], [2, 1]);
});

test('Leere Transaktion erzeugt keinen Undo-Schritt', () => {
  const doc = new CadDocument();
  doc.transact('nichts', () => {});
  assert(!doc.history.canUndo());
});

test('Verschachtelte Transaktionen ergeben einen Schritt', () => {
  const doc = new CadDocument();
  doc.transact('außen', (tx) => {
    tx.addPoint(0, 0);
    doc.transact('innen', (tx2) => tx2.addPoint(1, 1));
  });
  assertEqual(doc.history.undoStack.length, 1);
  doc.undo();
  assertEqual(doc.points.size, 0);
});

test('Undo-Zustand bleibt unabhängig von späteren Objektänderungen', () => {
  const { doc, p1 } = docWithLine();
  doc.getPoint(p1).x = 999; // direkte Manipulation am Modell vorbei
  doc.undo();
  doc.redo();
  assertEqual(doc.getPoint(p1).x, 0);
});

test('Stapel-Limit verwirft die ältesten Schritte', () => {
  const doc = new CadDocument({ historyLimit: 3 });
  for (let i = 0; i < 5; i++) doc.transact(`p${i}`, (tx) => tx.addPoint(i, i));
  assertEqual(doc.history.undoStack.length, 3);
  while (doc.undo());
  assertEqual(doc.points.size, 2, 'die zwei ältesten Punkte bleiben');
});

test('History arbeitet unabhängig vom Dokument', () => {
  const h = new History();
  const store = { n: 0 };
  const op = { apply: (s) => s.n++, revert: (s) => s.n-- };
  op.apply(store);
  h.push({ label: '+1', ops: [op] });
  h.undo(store);
  assertEqual(store.n, 0);
  h.redo(store);
  assertEqual(store.n, 1);
  assertEqual(h.peekUndoLabel(), '+1');
});

test('Change-Events kommen bei transact, undo und redo', () => {
  const doc = new CadDocument();
  const kinds = [];
  doc.onChange((e) => kinds.push(e.kind));
  doc.transact('a', (tx) => tx.addPoint(0, 0));
  doc.undo();
  doc.redo();
  assertEqual(kinds, ['transact', 'undo', 'redo']);
});

// --- Ansicht und Raster (reine Mathematik, kein Canvas nötig) ----------------------

test('Viewport: Welt → Bildschirm → Welt ergibt den Ausgangspunkt', () => {
  const v = new Viewport();
  v.resize(800, 600);
  v.zoomAt(123, 45, 3.7);
  v.pan(10, -20);
  const w = { x: 12.5, y: -7.25 };
  const back = v.screenToWorld(v.worldToScreen(w));
  assert(Math.abs(back.x - w.x) < 1e-9 && Math.abs(back.y - w.y) < 1e-9);
});

test('Viewport: Zoom hält den Punkt unter dem Cursor fest', () => {
  const v = new Viewport();
  v.resize(800, 600);
  const before = v.screenToWorld({ x: 200, y: 100 });
  v.zoomAt(200, 100, 2.5);
  const after = v.screenToWorld({ x: 200, y: 100 });
  assert(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
});

test('Raster folgt der 1-2-5-Reihe', () => {
  assertEqual(gridSteps(2), { minor: 5, major: 50 });   // 10px / 2 = 5 mm
  assertEqual(gridSteps(10), { minor: 1, major: 10 });
  assertEqual(gridSteps(4), { minor: 5, major: 50 });   // 2.5 → 5
  assertEqual(gridSteps(6), { minor: 2, major: 10 });   // 1.67 → 2
});
