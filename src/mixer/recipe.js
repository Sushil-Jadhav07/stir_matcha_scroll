// Pure recipe logic for the Mixing Desk (demo quantities, not a verified serving specification).
export const CAPACITY_ML = 250;
export const STEP = 5;
export const KEYS = ['matcha', 'milk', 'fruit'];
export const LIMITS = Object.freeze({ matcha: 80, milk: 250, fruit: 80 });
export const EMPTY = Object.freeze({ matcha: 0, milk: 0, fruit: 0 });
export const EXAMPLE = Object.freeze({ matcha: 40, milk: 180, fruit: 30 });

export const snap = (v) => Math.max(0, Math.round((Number(v) || 0) / STEP) * STEP);
export const totalMl = (r) => KEYS.reduce((s, k) => s + (Number(r[k]) || 0), 0);
export const remaining = (r, except) => CAPACITY_ML - KEYS.filter((k) => k !== except).reduce((s, k) => s + (Number(r[k]) || 0), 0);

/**
 * Sets one ingredient's ABSOLUTE target. Clamped to its own maximum and to the remaining capacity; the other channels are never
 * touched. `fruitEnabled: false` (Classic) pins the fruit channel at 0.
 * Returns { recipe, requested, clamped } where clamped is true when capacity (not the channel maximum) cut the request.
 */
export function setIngredient(current, key, requested, { fruitEnabled = true } = {}) {
  if (!(key in LIMITS)) throw new Error('Unknown ingredient');
  const want = snap(requested);
  const room = Math.max(0, remaining(current, key));
  const own = key === 'fruit' && !fruitEnabled ? 0 : LIMITS[key];
  const value = Math.min(own, room, want);
  return { recipe: { ...current, [key]: value }, requested: want, clamped: want > value && value === room && room < own };
}

export const isFull = (r) => totalMl(r) >= CAPACITY_ML;
/** Save is allowed at exactly 250 ml with positive milk and matcha, and only when the glass has caught up with the targets. */
export const isReady = (target, shown) => totalMl(target) === CAPACITY_ML && target.matcha > 0 && target.milk > 0 && KEYS.every((k) => Math.abs((shown?.[k] ?? target[k]) - target[k]) < 0.5);

/** Meaningful per-channel ml ticks (channels have different maxima, so tick positions differ). */
export const ticksFor = (key) => (key === 'milk' ? [0, 50, 100, 150, 200, 250] : [0, 20, 40, 60, 80]);

export const channelLabel = (key, flavourId) => (key === 'matcha' ? 'Matcha' : key === 'milk' ? 'Milk' : flavourId === 'vanilla' ? 'Vanilla base' : 'Fruit');
export const fruitEnabledFor = (flavourId) => flavourId !== 'classic';
