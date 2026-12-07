// Pour reconciler: separate TARGET quantities (set by the knobs) and SHOWN quantities (what the glass displays), caught up with a
// bounded speed and a frame delta. No animation is queued per input event: every step reads the latest targets.
//   - increases are served one channel at a time through the single shared spout (most recently raised first);
//   - decreases are applied first and smoothly, never as a reverse stream;
//   - shown never overshoots its target while pouring, so a knob left high cannot keep filling the glass;
//   - sum(shown) <= 250 at all times, because additions only start once no reduction is pending.
import { CAPACITY_ML, EMPTY, KEYS } from './recipe.js';

export const createPour = () => ({ target: { ...EMPTY }, shown: { ...EMPTY }, order: [], active: null, env: 0, last: null });

export const setTarget = (s, key, value) => {
  const raised = value > s.target[key];
  const order = raised ? [key, ...s.order.filter((k) => k !== key)] : s.order.filter((k) => k !== key || value > s.shown[key]);
  return { ...s, target: { ...s.target, [key]: value }, order };
};

export const resetPour = () => createPour();
export const snapToTarget = (s) => ({ ...s, shown: { ...s.target }, order: [], active: null, env: 0 });

const upRate = (delta) => Math.min(70, Math.max(18, 12 + delta * 2.2)); // ml/s; slows for the short final stretch
const downRate = (diff) => Math.min(260, Math.max(60, 40 + diff * 3));

export const isReducing = (s) => KEYS.some((k) => s.shown[k] > s.target[k] + 1e-6);
export const isSettled = (s) => KEYS.every((k) => Math.abs(s.shown[k] - s.target[k]) < 1e-6) && s.env < 0.01;
export const shownTotal = (s) => KEYS.reduce((n, k) => n + s.shown[k], 0);

export function stepPour(s, dtRaw) {
  const dt = Math.min(0.1, Math.max(0, dtRaw)); // a long frame (background tab) never makes the glass jump
  const shown = { ...s.shown };
  let active = null;
  if (isReducing(s)) {
    for (const k of KEYS) {
      if (shown[k] > s.target[k]) shown[k] = Math.max(s.target[k], shown[k] - downRate(shown[k] - s.target[k]) * dt);
    }
  } else {
    const wanting = KEYS.filter((k) => s.target[k] - shown[k] > 1e-6);
    active = s.active && wanting.includes(s.active) ? s.active : (s.order.find((k) => wanting.includes(k)) ?? wanting[0] ?? null);
    if (active) {
      const delta = s.target[active] - shown[active];
      const room = Math.max(0, CAPACITY_ML - KEYS.reduce((n, k) => n + shown[k], 0));
      shown[active] += Math.min(delta, upRate(delta) * dt, room);
    }
  }
  for (const k of KEYS) if (Math.abs(shown[k] - s.target[k]) < 1e-4) shown[k] = s.target[k];
  const env = active ? Math.min(1, s.env + dt / 0.14) : Math.max(0, s.env - dt / 0.26);
  return { ...s, shown, active, env, last: active ?? s.last, order: s.order.filter((k) => shown[k] < s.target[k]) };
}

/** Advance to completion (used by tests and by the reduced-motion path). */
export function settle(s) {
  let cur = s;
  for (let i = 0; i < 4000 && !isSettled(cur); i++) cur = stepPour(cur, 0.016);
  return cur;
}
