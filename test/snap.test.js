// snap.test.js – Tests für den Fang (src/tools/snap.js).

import { test, assertEqual } from './runner.js';
import { CadDocument } from '../src/core/document.js';
import { Viewport } from '../src/render/viewport.js';
import { findSnap, defaultSnapSettings } from '../src/tools/snap.js';

function setup() {
  const doc = new CadDocument();
  doc.transact('Linie', (tx) => {
    tx.addEntity('line', { p1: tx.addPoint(0, 0), p2: tx.addPoint(100, 0) });
  });
  const v = new Viewport();
  v.resize(800, 600); // scale 2 px/mm → Fangradius 5 mm, Raster 5 mm
  return { doc, v };
}

test('Fang: Endpunkt hat Vorrang', () => {
  const { doc, v } = setup();
  const s = findSnap(doc, v, { x: 2, y: 1 }, defaultSnapSettings());
  assertEqual([s.kind, s.x, s.y, s.ref], ['endpoint', 0, 0, 'p1']);
});

test('Fang: Mittelpunkt einer Linie', () => {
  const { doc, v } = setup();
  const s = findSnap(doc, v, { x: 51, y: -2 }, defaultSnapSettings());
  assertEqual([s.kind, s.x, s.y, s.ref], ['midpoint', 50, 0, 'l1']);
});

test('Fang: Raster, wenn nichts in der Nähe ist', () => {
  const { doc, v } = setup();
  const s = findSnap(doc, v, { x: 31.2, y: 18.9 }, defaultSnapSettings());
  assertEqual([s.kind, s.x, s.y], ['grid', 30, 20]);
});

test('Fang: abgeschaltete Fangarten werden übergangen', () => {
  const { doc, v } = setup();
  const s = findSnap(doc, v, { x: 2, y: 1 }, { endpoint: false, midpoint: false, grid: false });
  assertEqual([s.kind, s.x, s.y], ['none', 2, 1]);
});
