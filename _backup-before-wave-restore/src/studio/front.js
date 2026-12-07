// The liquid front: one cream wave edge that rises through the scene with the studio.
// Everything is a pure function of the boundary progress b (0..1), so it freezes when scrolling stops,
// reverses when scrolling reverses, and fast scrolling simply evaluates the right state (no queued animation).
//
// Shape: N control points across the viewport width. Several keyframed shapes (offset arrays with the SAME point
// count) are interpolated coordinate by coordinate, then every state is drawn through the same Catmull-Rom ->
// cubic Bezier conversion, so the SVG path always has the identical command structure (M + n-1 C ...). No morph plugin.
import { clamp, lerp, phase, smooth } from '../motion.js';

export const FRONT = Object.freeze({
  n: 13, // control points across the width
  pad: 24, // the curve extends this many px beyond each viewport side
  sample: 22, // px between polygon samples (clip-paths)
  // Keyframed shapes: vertical offsets in "ku" px (1ku = 1px at a 1080px tall viewport); positive = lower.
  shapes: [
    { b: 0.0, y: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { b: 0.3, y: [10, 14, 18, 20, 16, 8, -4, -18, -30, -22, -6, 8, 14] },
    { b: 0.55, y: [-14, -26, -12, 10, 26, 20, 0, -22, -30, -12, 14, 24, 10] },
    { b: 0.8, y: [12, 22, 8, -16, -26, -10, 12, 24, 10, -12, -20, -4, 8] },
    { b: 1.0, y: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  ],
  // Band thickness (ku): nothing before the cup base is reached, widest while the front crosses the cup, gone at the end.
  thickness: [[0, 0], [0.06, 0], [0.22, 20], [0.5, 40], [0.8, 34], [0.94, 12], [1, 0]],
  upShare: 0.45, // share of the thickness above the centre line (the rest hangs below)
});

const keyed = (table, b) => {
  const t = clamp(b);
  for (let i = 1; i < table.length; i++) {
    if (t <= table[i][0]) return lerp(table[i - 1][1], table[i][1], (t - table[i - 1][0]) / (table[i][0] - table[i - 1][0] || 1));
  }
  return table[table.length - 1][1];
};

/** Interpolated control offsets (ku) for progress b. */
export function frontOffsets(b) {
  const t = clamp(b);
  const s = FRONT.shapes;
  for (let i = 1; i < s.length; i++) {
    if (t <= s[i].b) {
      const u = (t - s[i - 1].b) / (s[i].b - s[i - 1].b);
      return s[i].y.map((v, k) => lerp(s[i - 1].y[k], v, u));
    }
  }
  return s[s.length - 1].y.slice();
}

export const frontThickness = (b) => keyed(FRONT.thickness, b);

/** The edge starts below the viewport and rises into place, so nothing shows during the first part of the boundary. */
export const frontPush = (b, H) => (1 - smooth(phase(b, 0.02, 0.22))) * H * 0.16;

/** Catmull-Rom through points -> cubic Bezier segments (open curve, end tangents from the end points). */
export function splineSegments(pts) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    segs.push({
      p0: p1,
      c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      p3: p2,
    });
  }
  return segs;
}

const bez = (s, t) => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return { x: a * s.p0.x + b * s.c1.x + c * s.c2.x + d * s.p3.x, y: a * s.p0.y + b * s.c1.y + c * s.c2.y + d * s.p3.y };
};

export function sampleSpline(segs, perSeg) {
  const out = [];
  segs.forEach((s, i) => {
    for (let k = i === 0 ? 0 : 1; k <= perSeg; k++) out.push(bez(s, k / perSeg));
  });
  return out;
}

const fmt = (v) => (Math.round(v * 10) / 10).toString();
const cmds = (segs) => segs.map((s) => `C${fmt(s.c1.x)},${fmt(s.c1.y)} ${fmt(s.c2.x)},${fmt(s.c2.y)} ${fmt(s.p3.x)},${fmt(s.p3.y)}`).join('');

/**
 * Geometry of the front for one frame, in viewport pixels.
 *  W, H: viewport size, top: live top edge of the studio. Returns the centre line control points, samples of the
 *  centre line (for clip-paths), and the SVG band path.
 *  bump {x, sigma, amp} (px): optional local thickening of the band (a cream hump) around x, used while the front
 *  crosses the cup label so the preparation label and the studio label are never both visible as fragments.
 */
export function frontGeometry({ b, W, H, top, bump }) {
  const ku = H / 1080;
  const off = frontOffsets(b);
  const push = frontPush(b, H);
  const th = frontThickness(b) * ku;
  const n = FRONT.n;
  const x = (i) => -FRONT.pad + (i * (W + 2 * FRONT.pad)) / (n - 1);
  const centre = off.map((o, i) => ({ x: x(i), y: top + push + o * ku }));
  const bumpAt = (px) => (bump && bump.amp > 0 ? bump.amp * Math.exp(-(((px - bump.x) / bump.sigma) ** 2)) : 0);
  const upper = centre.map((p) => ({ x: p.x, y: p.y - (th + bumpAt(p.x)) * FRONT.upShare }));
  const lower = centre.map((p) => ({ x: p.x, y: p.y + (th + bumpAt(p.x)) * (1 - FRONT.upShare) }));
  const cSegs = splineSegments(centre);
  const uSegs = splineSegments(upper);
  const lSegs = splineSegments(lower).reverse().map((s) => ({ p0: s.p3, c1: s.c2, c2: s.c1, p3: s.p0 }));
  const d = `M${fmt(upper[0].x)},${fmt(upper[0].y)}${cmds(uSegs)}L${fmt(lower[n - 1].x)},${fmt(lower[n - 1].y)}${cmds(lSegs)}Z`;
  const samples = sampleSpline(cSegs, Math.max(2, Math.ceil((W + 2 * FRONT.pad) / (n - 1) / FRONT.sample)));
  return {
    ku, push, thickness: th, centre, samples, d,
    // y of the centre line at viewport x (linear between samples)
    yAt(px) {
      if (px <= samples[0].x) return samples[0].y;
      for (let i = 1; i < samples.length; i++) {
        if (px <= samples[i].x) return lerp(samples[i - 1].y, samples[i].y, (px - samples[i - 1].x) / (samples[i].x - samples[i - 1].x || 1));
      }
      return samples[samples.length - 1].y;
    },
    minY: Math.min(...samples.map((p) => p.y)),
    maxY: Math.max(...samples.map((p) => p.y)),
  };
}

/** CSS polygon strings splitting the viewport at the centre line: `above` (old art) and `below` (new art). */
export function splitPolygons(geo, W, H) {
  const pts = geo.samples.map((p) => `${fmt(p.x)}px ${fmt(p.y)}px`);
  const first = geo.samples[0];
  const last = geo.samples[geo.samples.length - 1];
  const above = `polygon(${fmt(first.x)}px -40px, ${fmt(last.x)}px -40px, ${pts.slice().reverse().join(', ')})`;
  const below = `polygon(${pts.join(', ')}, ${fmt(last.x)}px ${H + 40}px, ${fmt(first.x)}px ${H + 40}px)`;
  return { above, below };
}

/** Clip-path (studio-local coordinates, scene extended `pad` px above the studio) revealing the area below the centre line. */
export function sceneClip(geo, top, pad) {
  const pts = geo.samples.map((p) => `${fmt(p.x)}px ${fmt(p.y - top + pad)}px`);
  return `polygon(${pts.join(', ')}, 100% 100%, 0 100%)`;
}
