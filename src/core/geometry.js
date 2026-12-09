// geometry.js – kleine Vektor- und Geometrie-Helfer.
//
// Alle Funktionen sind rein (keine Seiteneffekte) und arbeiten mit
// einfachen Objekten der Form { x, y }. Einheit ist frei, im Modell mm.

export const vec = (x, y) => ({ x, y });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s });
export const length = (a) => Math.hypot(a.x, a.y);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Winkel von a nach b in Grad, 0° = +X, gegen den Uhrzeigersinn positiv. */
export function angleDeg(a, b) {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

/** Rundet einen Wert auf das nächste Vielfache von step. */
export function roundTo(value, step) {
  return Math.round(value / step) * step;
}

/** Sind zwei Punkte (fast) gleich? */
export function samePosition(a, b, eps = 1e-9) {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}
