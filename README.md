# CAD

A simple, general-purpose **2D CAD in the browser** with parametric constraints – open source, no framework, no build step.

> Status: **early development (v0.1-dev)**. Expect breaking changes.

## Goals

- Plain web: vanilla JavaScript, ES modules, runs from any static web server (GitHub Pages).
- Small, readable modules so that newcomers can contribute.
- A data model that is constraint-ready from day one: every element has a stable ID and references its points by ID, never by coordinates.
- General purpose – not tailored to any specific profile system or product line.

## Roadmap

| Version | Content |
|---------|---------|
| **v0.1** | Drawing tools, dimensions, save/load (JSON), export (SVG / DXF / PDF via print) |
| v0.2 | Constraint solver (coincident, horizontal, vertical, distance, …) |
| later | More tools, layers, blocks |

Currently implemented (first part of v0.1):

- Data model for points, lines, circles, arcs and dimensions
- Undo/redo based on transactions
- Canvas rendering with zoom, pan and an adaptive grid
- Line tool with snapping to endpoints, midpoints and grid
- In-browser self-test

## Getting started

ES modules do not load from `file://`, so you need a local web server. Any will do, for example:

```bash
git clone https://github.com/agarthen-hash/CAD.git
cd CAD
python -m http.server 8000
```

Then open <http://localhost:8000>. The self-test lives at <http://localhost:8000/test/selftest.html>.
The same tests also run headless with Node 22+: `node test/run-node.mjs`.

### Controls

| Action | Input |
|--------|-------|
| Line tool | `L` or toolbar |
| Place point / finish segment | left click (segments chain) |
| End chain | `Esc` or right click |
| Zoom | mouse wheel (zooms towards the cursor) |
| Pan | middle mouse button, or hold `Space` and drag |
| Undo / redo | `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) |

Snap markers: square = endpoint, triangle = midpoint, small cross = grid. Snap types can be toggled in the status bar.

## Project layout

```
index.html          UI shell (toolbar, canvas, status bar)
styles/app.css      layout and colours (the renderer reads the --cad-* variables)
src/main.js         wiring only
src/core/           data model, IDs, undo/redo, geometry helpers – no DOM
src/render/         viewport (world ↔ screen), grid, canvas renderer
src/tools/          tool manager, snapping, drawing tools
src/solver/         constraint solver (v0.2)
src/io/             file formats: JSON, SVG, DXF (upcoming)
test/               tiny test runner and tests
```

### Data model in a nutshell

```js
doc.points   // Map: id → { id, type: 'point', x, y }   (mm, Y up)
doc.entities // Map: id → line | circle | arc | dimension

{ id: 'l1', type: 'line',   p1: 'p1', p2: 'p2' }
{ id: 'c1', type: 'circle', center: 'p3', radius: 25 }
{ id: 'a1', type: 'arc',    center: 'p4', start: 'p5', end: 'p6' }   // counter-clockwise
{ id: 'd1', type: 'dimension', kind: 'linear', refs: ['p1', 'p2'], offset: 10 }
```

All changes go through transactions; one transaction is one undo step:

```js
doc.transact('Draw line', (tx) => {
  const a = tx.addPoint(0, 0);
  const b = tx.addPoint(100, 0);
  tx.addEntity('line', { p1: a, p2: b });
});
doc.undo();
doc.redo();
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) (in German – feel free to open issues and PRs in English, though).

Code comments are written in German.

## License

MIT – see [LICENSE](LICENSE).
