// main.js – Einstiegspunkt. Erzeugt Dokument, Ansicht, Renderer und
// Werkzeuge und verbindet sie mit der Oberfläche in index.html.
// Hier gehört nur „Verdrahtung“ hin, keine Fachlogik.

import { CadDocument } from './core/document.js';
import { Viewport } from './render/viewport.js';
import { Renderer, formatMm } from './render/renderer.js';
import { gridSteps } from './render/grid.js';
import { ToolManager } from './tools/tool-manager.js';
import { LineTool } from './tools/line-tool.js';

const $ = (sel) => document.querySelector(sel);

const canvas = $('#cad-canvas');
const doc = new CadDocument();
const viewport = new Viewport();
const renderer = new Renderer(canvas, doc, viewport);
const tools = new ToolManager({ canvas, doc, viewport, renderer });

tools.register(new LineTool(doc), 'l');

// --- Toolbar ------------------------------------------------------------------

for (const btn of document.querySelectorAll('[data-tool]')) {
  btn.addEventListener('click', () => tools.activate(btn.dataset.tool));
}
tools.onToolChange = (tool) => {
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('is-active', btn.dataset.tool === tool.name);
  }
  $('#status-hint').textContent = tool.hint ?? '';
};

$('#btn-undo').addEventListener('click', () => doc.undo());
$('#btn-redo').addEventListener('click', () => doc.redo());
$('#btn-home').addEventListener('click', () => {
  viewport.scale = 2;
  viewport.center({ x: 0, y: 0 });
  renderer.requestRender();
});

function updateHistoryButtons() {
  const h = doc.history;
  const undo = $('#btn-undo'), redo = $('#btn-redo');
  undo.disabled = !h.canUndo();
  redo.disabled = !h.canRedo();
  undo.title = h.canUndo() ? `Rückgängig: ${h.peekUndoLabel()} (Strg+Z)` : 'Rückgängig (Strg+Z)';
  redo.title = h.canRedo() ? `Wiederholen: ${h.peekRedoLabel()} (Strg+Y)` : 'Wiederholen (Strg+Y)';
}
doc.onChange(updateHistoryButtons);
updateHistoryButtons();

// --- Statuszeile --------------------------------------------------------------

const SNAP_NAMES = { endpoint: 'Endpunkt', midpoint: 'Mitte', grid: 'Raster', none: '–' };

tools.onStatus = ({ snap }) => {
  $('#status-coords').textContent = `X ${formatMm(snap.x)}  Y ${formatMm(snap.y)}`;
  $('#status-snap').textContent = `Fang: ${SNAP_NAMES[snap.kind]}`;
  $('#status-grid').textContent = `Raster ${formatMm(gridSteps(viewport.scale).minor)} mm`;
};

for (const box of document.querySelectorAll('[data-snap]')) {
  box.checked = tools.snapSettings[box.dataset.snap];
  box.addEventListener('change', () => {
    tools.snapSettings[box.dataset.snap] = box.checked;
    tools.refreshSnap();
    box.blur(); // Tastenkürzel sollen weiter ans Canvas gehen
  });
}

tools.activate('line');

// Für Experimente in der Browser-Konsole: window.cad.doc usw.
window.cad = { doc, viewport, renderer, tools };
