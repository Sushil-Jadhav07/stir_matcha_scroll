// Pure maths for the preparation -> Flavour Studio handoff. No DOM access, so it is unit-tested.
//
// "Boundary progress" b is measured from the live layout: the studio slides over the pinned preparation
// stage, b = 0 when its top edge reaches the bottom of the viewport and b = 1 when it reaches the top.
// Everything below is a pure function of b, so scrolling backwards retraces the exact same path.
import { clamp, lerp, phase, smooth } from '../motion.js';

export const HANDOFF = Object.freeze({
  flyFrom: 0.57, // the glass starts to travel once the wave has swept past the whole glass (the film glass cannot move)
  fly: 0.94, // glass flight finishes at this boundary progress
  dock: 0.97, // the wave has cleared the whole glass: the fixed shared layer is released, the studio's own glass takes over
  tilt: 4, // final glass roll in degrees (restrained: an open glass must not look like it is spilling)
  arc: 30, // peak extra rise (px at the 648px artboard) along the flight path
  overshoot: 1, // peak extra roll (deg) mid-flight
});

export const boundaryProgress = (studioTop, stageHeight) => clamp(1 - studioTop / Math.max(1, stageHeight));

// Position of the visible part of a cup image relative to the centre of its full canvas, at a given scale.
export function visibleOffset(bounds, box, scale = 1) {
  const { cw, ch, x0, y0, x1, y1 } = bounds;
  return {
    x: (((x0 + x1) / 2 - cw / 2) / cw) * box.w * scale,
    y: (((y0 + y1) / 2 - ch / 2) / ch) * box.h * scale,
  };
}

/**
 * Geometry of the shared glass layer.
 *  frame  : where the 1920x1080 preparation frame lands in the viewport: {left, top, s} (viewport px, scale), i.e. the same
 *           source-to-viewport transform the canvas uses
 *  anchor : the studio glass canvas box in viewport px {cx, cy, w, h}
 *  fit    : FINAL_FIT, the transparent Classic glass registered over the final frame
 * The layer is the studio-glass canvas box. At the start it is placed so that the transparent glass lies exactly over the
 * glass baked into the final frame (the video glass cannot move); it then flies to the live studio anchor.
 */
export function flightGeometry({ frame, anchor, fit }) {
  const start = {
    cx: frame.left + fit.cx * frame.s,
    cy: frame.top + fit.cy * frame.s,
    scale: (fit.k * frame.s * fit.size) / anchor.w,
    rot: fit.rot,
  };
  const end = { cx: anchor.cx, cy: anchor.cy, scale: 1, rot: HANDOFF.tilt };
  return { start, end, s0: start.scale };
}

export function cupFlight(b, geo, k = 1) {
  const t = smooth(phase(b, HANDOFF.flyFrom, HANDOFF.fly));
  const bump = 4 * t * (1 - t); // 0 at both ends, 1 mid-flight
  const { start, end } = geo;
  return {
    t,
    cx: lerp(start.cx, end.cx, t),
    cy: lerp(start.cy, end.cy, t) - HANDOFF.arc * k * bump,
    scale: lerp(start.scale, end.scale, t),
    rot: lerp(start.rot, end.rot, t) + HANDOFF.overshoot * Math.sin(Math.PI * t),
    docked: b >= HANDOFF.dock,
  };
}

/** Scroll-linked entry of one ingredient. `k` is the px scale (glass canvas / 648). */
export function decoPath(b, preset, k = 1) {
  const q = smooth(phase(b, preset.start, 1));
  return {
    y: preset.dy * k * (1 - q),
    rot: preset.dr * (1 - q),
    opacity: smooth(phase(b, preset.start, preset.start + preset.fade)),
  };
}

/** Small extra upward drift while the studio leaves the viewport (restrained, capped). */
export function exitShift(studioTop, depth = 1, cap = 56) {
  if (studioTop >= 0) return 0;
  return clamp(studioTop * 0.055 * depth, -cap, 0);
}

// ---------------------------------------------------------------------------------------------------------------
// Flavour wheel: the whole composition (cup + ingredients) rotates rigidly about a point below the cup, like a
// carousel wheel. The outgoing scene swings out along the arc and fades; the incoming one sweeps in along it.
export const WHEEL = Object.freeze({
  theta: 50, // degrees the wheel turns for one flavour change
  radius: 0.95, // wheel radius in cup heights (centre sits below the cup)
  steps: 18, // keyframes sampled along the arc
});

/**
 * Pose of one element when the wheel has turned by `theta` degrees. `p` is the element's rest position relative
 * to the cup centre, `R` the wheel radius (same unit). Returns the translate (x, y) and roll to apply to a wrapper
 * whose parent is rotated by `rotDeg` and mirrored by `flip` (-1/1), so the on-screen motion is the rigid one.
 */
export function wheelPose(p, R, theta, rotDeg = 0, flip = 1) {
  const t = (theta * Math.PI) / 180;
  const vx = p.x;
  const vy = p.y - R;
  const dx = vx * Math.cos(t) - vy * Math.sin(t) - vx;
  const dy = vx * Math.sin(t) + vy * Math.cos(t) - vy;
  const r = (-rotDeg * Math.PI) / 180;
  return { x: (dx * Math.cos(r) - dy * Math.sin(r)) * flip, y: dx * Math.sin(r) + dy * Math.cos(r), rot: theta * flip };
}

/**
 * Keyframes (transform + opacity) for an element leaving ('out') or arriving ('in') along the wheel.
 * dir = +1 when moving to the next flavour: the old scene leaves to the left, the new one arrives from the right.
 */
export function wheelFrames({ p, R, dir = 1, mode, rotDeg = 0, flip = 1, steps = WHEEL.steps, theta = WHEEL.theta }) {
  const frames = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // out: 0 -> -dir*theta (left when dir = +1). in: +dir*theta -> 0 (arrives from the right when dir = +1).
    const angle = mode === 'out' ? -dir * theta * t : dir * theta * (1 - t);
    const pose = wheelPose(p, R, angle, rotDeg, flip);
    frames.push({
      offset: t,
      transform: `translate3d(${pose.x.toFixed(2)}px,${pose.y.toFixed(2)}px,0) rotate(${pose.rot.toFixed(3)}deg)`,
      opacity: mode === 'out' ? Number((1 - smooth(t)).toFixed(3)) : Number(smooth(t).toFixed(3)),
    });
  }
  return frames;
}

/** Which flavour a scroll position inside the pinned studio selects (with a little hysteresis at the borders). */
export function flavourSegment(q, n, prev = 0, h = 0.06) {
  const x = clamp(q) * n;
  let i = prev;
  if (x >= i + 1 + h) i = Math.min(n - 1, Math.floor(x - h));
  else if (x < i - h) i = Math.max(0, Math.floor(x + h));
  return Math.max(0, Math.min(n - 1, i));
}

/** Slot of flavour `i` on the looping rail relative to the selected one: 0 = centre, +/-1 and +/-2 = neighbours. */
export function ghostOffset(i, selected, n) {
  let d = (((i - selected) % n) + n) % n;
  if (d > n / 2) d -= n;
  return d;
}
