// grid.js – adaptives Raster.
//
// Die Rasterweite folgt der 1-2-5-Reihe (… 1, 2, 5, 10, 20, 50 … mm) und
// wird so gewählt, dass die feinen Linien mindestens MIN_MINOR_PX Pixel
// auseinander liegen. Die Weite gilt auch für den Rasterfang.

export const MIN_MINOR_PX = 10;

/**
 * Berechnet feine und grobe Rasterweite in mm für den aktuellen Zoom.
 * @param {number} scale Pixel pro mm
 * @returns {{ minor: number, major: number }}
 */
export function gridSteps(scale) {
  const raw = MIN_MINOR_PX / scale;              // kleinste sinnvolle Weite in mm
  const exp = Math.floor(Math.log10(raw));
  const base = 10 ** exp;
  let mantissa = 1;
  for (const m of [1, 2, 5, 10]) {
    if (m * base >= raw - 1e-12) { mantissa = m; break; }
  }
  const minor = mantissa * base;
  // Grob: bei 2er-Schritten jede 5. Linie, sonst jede 10. Linie.
  const major = minor * (mantissa === 2 ? 5 : 10);
  return { minor, major };
}

/** Zeichnet Raster und Achsen in den Kontext (Bildschirmkoordinaten). */
export function drawGrid(ctx, viewport, colors) {
  const { minor, major } = gridSteps(viewport.scale);
  const r = viewport.visibleWorldRect();

  const drawLines = (step, color, skipStep) => {
    ctx.beginPath();
    for (let x = Math.ceil(r.minX / step) * step; x <= r.maxX; x += step) {
      if (skipStep && isMultiple(x, skipStep)) continue;
      const sx = Math.round(viewport.worldToScreen({ x, y: 0 }).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, viewport.height);
    }
    for (let y = Math.ceil(r.minY / step) * step; y <= r.maxY; y += step) {
      if (skipStep && isMultiple(y, skipStep)) continue;
      const sy = Math.round(viewport.worldToScreen({ x: 0, y }).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(viewport.width, sy);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  drawLines(minor, colors.gridMinor, major);
  drawLines(major, colors.gridMajor, null);

  // Achsen durch den Ursprung
  const o = viewport.worldToScreen({ x: 0, y: 0 });
  ctx.beginPath();
  ctx.moveTo(Math.round(o.x) + 0.5, 0);
  ctx.lineTo(Math.round(o.x) + 0.5, viewport.height);
  ctx.moveTo(0, Math.round(o.y) + 0.5);
  ctx.lineTo(viewport.width, Math.round(o.y) + 0.5);
  ctx.strokeStyle = colors.axis;
  ctx.stroke();
}

function isMultiple(value, step) {
  const q = value / step;
  return Math.abs(q - Math.round(q)) < 1e-6;
}
