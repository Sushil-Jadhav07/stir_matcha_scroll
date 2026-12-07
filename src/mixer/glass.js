// Glass geometry for the Mixing Desk (1280x1280 glass canvas coordinates, y grows downward).
// Volume is mapped to height through the glass's own rotational radius profile (V = integral of pi r^2 dy from the base), NOT linearly:
// the pinched waist means the same ml rises much faster through the waist than through the bowls.
import { BOTTOM, CX, ROWS, TOP, Y_FULL } from './glassData.js';
import { CAPACITY_ML } from './recipe.js';

export { BOTTOM, CX, MASK_PATH, TOP, Y_FULL } from './glassData.js';
export const SURFACE_E = 0.14; // vertical half-axis of a liquid surface ellipse relative to its radius (fixed camera, 2.5D)

const ys = ROWS.map((r) => r[0]);
const hw = ROWS.map((r) => (r[2] - r[1]) / 2);
const mid = ROWS.map((r) => (r[1] + r[2]) / 2);

const interp = (arr, y) => {
  if (y <= ys[0]) return arr[0];
  if (y >= ys[ys.length - 1]) return arr[arr.length - 1];
  const f = (y - ys[0]) / 4;
  const i = Math.floor(f);
  return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
};
export const halfWidthAt = (y) => interp(hw, y);
export const centreAt = (y) => interp(mid, y);

// cumulative volume (in px^3 units) from the base up to row i
const cum = new Array(ROWS.length).fill(0);
for (let i = ROWS.length - 2; i >= 0; i--) cum[i] = cum[i + 1] + Math.PI * ((hw[i] + hw[i + 1]) / 2) ** 2 * 4;
const iFull = Math.round((Y_FULL - TOP) / 4);
const V_FULL = cum[iFull];

/** Height (y of the surface centre) of a liquid column holding `ml` millilitres of the 250 ml capacity. */
export function yForMl(ml) {
  const f = Math.max(0, Math.min(1, ml / CAPACITY_ML));
  if (f <= 0) return BOTTOM;
  const target = f * V_FULL;
  for (let i = ROWS.length - 2; i >= 0; i--) {
    if (cum[i] >= target) {
      const lo = cum[i + 1];
      const t = cum[i] - lo > 0 ? (target - lo) / (cum[i] - lo) : 0;
      return ys[i + 1] + (ys[i] - ys[i + 1]) * t;
    }
  }
  return TOP;
}

/** Stack levels, bottom to top: fruit, milk, matcha. y values: l1 = fruit/milk interface, l2 = milk/matcha interface, top = surface. */
export function levelsFor({ matcha = 0, milk = 0, fruit = 0 }) {
  const l1 = yForMl(fruit);
  const l2 = yForMl(fruit + milk);
  const top = yForMl(fruit + milk + matcha);
  return { l1, l2, top, r1: halfWidthAt(l1), r2: halfWidthAt(l2), rTop: halfWidthAt(top), total: fruit + milk + matcha };
}
