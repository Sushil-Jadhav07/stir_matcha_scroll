// Pure camera maths for the cafe lab. ONE authority: every on-screen position (room image, hotspots, the mixer in the room) is
// derived from the same world transform, so nothing is positioned independently in viewport percentages.
// Fixed-camera 2.5D: a pan and a modest zoom of a flat room image, then the SEPARATE mixer layer grows into a close-up.
import { clamp, lerp, phase, smooth } from '../../motion.js';

export const ROOM = Object.freeze({ w: 1672, h: 941 });
export const CONSOLE = Object.freeze({ w: 1672, h: 941, visTop: 238, visBottom: 933 }); // console-transparent.webp canvas and its visible rows

// Calibrated against the actual cafe-room-matcha.webp (see README "Cafe lab"). Room coordinates are in the 1672x941 image space.
export const HOTSPOTS = Object.freeze([
  { id: 'mix', label: 'Mix your drink', x: 1124, y: 668 },
  { id: 'menu', label: 'Our menu', x: 939, y: 514 },
  { id: 'seat', label: 'The window seat', x: 486, y: 612 },
]);
// where the mixer is painted in the room photo (the live one lines up with it): horizontal centre, bottom edge of the visible plate, and width (room px)
export const MIXER_WIDE = Object.freeze({ cx: 1124, by: 633, w: 290 });

// A pose says: room point (fx, fy), in room px, is shown at viewport fraction (ax, ay), at zoom k (modest: 1.4-1.6x).
export const POSES = Object.freeze({
  wide: { k: 1, fx: 836, fy: 470, ax: 0.5, ay: 0.5 },
  mix: { k: 1.55, fx: 1124, fy: 552, ax: 0.5, ay: 0.52 },
  menu: { k: 1.55, fx: 938, fy: 392, ax: 0.3, ay: 0.5 },
  seat: { k: 1.4, fx: 486, fy: 612, ax: 0.4, ay: 0.55 },
});

export const APPROACH = Object.freeze({ camEnd: 0.7, expandFrom: 0.66, expandTo: 0.97, mixingAt: 0.985, titleFade: [0.02, 0.2], hotspotFade: [0.3, 0.55] });

/** Room image scaled to cover the viewport. */
export function coverSize(vw, vh) {
  const s = Math.max(vw / ROOM.w, vh / ROOM.h);
  return { s, w: ROOM.w * s, h: ROOM.h * s };
}

export const lerpPose = (a, b, t) => ({ k: lerp(a.k, b.k, t), fx: lerp(a.fx, b.fx, t), fy: lerp(a.fy, b.fy, t), ax: lerp(a.ax, b.ax, t), ay: lerp(a.ay, b.ay, t) });

/** World transform for a pose: translation clamped so the room always covers the viewport. */
export function worldTransform(vw, vh, pose) {
  const { w, h } = coverSize(vw, vh);
  const k = pose.k;
  const tx = clamp(pose.ax * vw - (pose.fx / ROOM.w) * w * k, vw - w * k, 0);
  const ty = clamp(pose.ay * vh - (pose.fy / ROOM.h) * h * k, vh - h * k, 0);
  return { k, tx, ty, w, h };
}

/** Room point -> viewport point under a world transform. */
export const roomToScreen = (wt, rx, ry) => [wt.tx + (rx / ROOM.w) * wt.w * wt.k, wt.ty + (ry / ROOM.h) * wt.h * wt.k];

/** The mixer's layout box (full console canvas) in room px, from its counter anchor. */
export function mixerRoomBox(a = MIXER_WIDE) {
  const h = (a.w * CONSOLE.h) / CONSOLE.w;
  return { x: a.cx - a.w / 2, y: a.by - (CONSOLE.visBottom / CONSOLE.h) * h, w: a.w, h };
}

/** The mixer's box on screen while it stands in the room. */
export function mixerRoomScreenBox(wt, a = MIXER_WIDE) {
  const b = mixerRoomBox(a);
  const [x, y] = roomToScreen(wt, b.x, b.y);
  const sc = (wt.w / ROOM.w) * wt.k;
  return { x, y, w: b.w * sc, h: b.h * sc };
}

/** The readable close-up box: 65-75% of the width, max about 1100px, fitted under the header. */
export function closeupBox(vw, vh, headerH = 64) {
  const ratio = CONSOLE.h / CONSOLE.w;
  const bottomPad = 18;
  const fitH = (vh - headerH - bottomPad) / (CONSOLE.visBottom / CONSOLE.h);
  const w = Math.max(320, Math.min(0.72 * vw, 1100, fitH / ratio));
  const h = w * ratio;
  const used = (CONSOLE.visBottom / CONSOLE.h) * h;
  const top = headerH + Math.max(0, (vh - headerH - bottomPad - used) * 0.5);
  return { x: (vw - w) / 2, y: top, w, h };
}

export const lerpBox = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

/** Everything the camera needs as a pure function of the scroll progress p (0..1) when no panel is open. */
export function approachTarget(p) {
  const c = smooth(phase(p, 0, APPROACH.camEnd));
  return {
    pose: lerpPose(POSES.wide, POSES.mix, c),
    e: smooth(phase(p, APPROACH.expandFrom, APPROACH.expandTo)), // how far the mixer layer has grown into the close-up
    title: 1 - smooth(phase(p, APPROACH.titleFade[0], APPROACH.titleFade[1])),
    hot: 1 - smooth(phase(p, APPROACH.hotspotFade[0], APPROACH.hotspotFade[1])),
  };
}

/** Target for an explicit panel view. The mixer stays in the room; the title and hotspots recede. */
export const panelTarget = (view) => ({ pose: POSES[view], e: 0, title: 0, hot: 0 });

/** Explicit view states: wide, approach, mixing (scroll-derived) and menu, seat (explicit). */
export function scrollView(p) {
  if (p < 0.01) return 'wide';
  if (p >= APPROACH.mixingAt) return 'mixing';
  return 'approach';
}

/** Scroll progress of a sticky section: 0 at its top, 1 once its scroll range is used up. */
export const sectionProgress = (rectTop, sectionHeight, vh) => clamp(-rectTop / Math.max(1, sectionHeight - vh));

/** Exponential smoothing that is independent of the frame rate. */
export const damp = (cur, target, dtMs, tauMs) => cur + (target - cur) * (1 - Math.exp(-Math.max(0, dtMs) / tauMs));
