// One liquid wave that carries the handoff from the preparation stage to the Flavour Studio.
// Everything is a pure function of the boundary progress b, so it freezes when scrolling stops, reverses when scrolling
// reverses, and fast scrolling simply evaluates the right state.
//
// b is UNCLAMPED here: b < 0 is the hold at the end of the pour (the studio has not slid in yet) and the wave is already
// rolling at the bottom of the screen during it; b = 0 .. 1 is the studio sliding over the stage.
//
// The edges are N control points sampled from travelling waves (sharp crests, broad troughs, like real liquid) and drawn
// through one Catmull-Rom -> cubic Bezier conversion, so every SVG path keeps the identical command structure.
import { clamp, lerp, phase, smooth } from '../motion.js';

export const FRONT = Object.freeze({
  n: 29, // control points across the width
  pad: 40, // the curves extend this many px beyond each viewport side
  sample: 20, // px between polygon samples (clip-paths)
  preroll: 0.46, // the wave starts this much boundary progress BEFORE the studio begins to slide in (as the cup is held)
  // seam height as a fraction of the viewport height (monotone: the wave only ever rises while scrolling forward)
  seam: [[-0.46, 1.16], [-0.32, 0.99], [-0.2, 0.93], [0, 0.86], [0.15, 0.72], [0.3, 0.52], [0.45, 0.3], [0.6, 0.15], [0.8, -0.05], [0.95, -0.25], [1, -0.3]],
  // thickness of the wave in "ku" px (1ku = 1px at a 1080px tall viewport)
  thickness: [[-0.46, 110], [-0.2, 140], [0, 160], [0.22, 200], [0.5, 210], [0.75, 176], [0.9, 130], [1, 100]],
  labelMargin: 1.22, // the wave is at least this many label-diameters thick while it crosses the cup label
});

// Monotone cubic (Fritsch-Carlson) through keyframes: no velocity kinks, never overshoots.
export function curve(table, x) {
  const n = table.length;
  if (x <= table[0][0]) return table[0][1];
  if (x >= table[n - 1][0]) return table[n - 1][1];
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((table[i + 1][1] - table[i][1]) / (table[i + 1][0] - table[i][0]));
  const m = table.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  let i = 0;
  while (x > table[i + 1][0]) i++;
  const h = table[i + 1][0] - table[i][0];
  const t = (x - table[i][0]) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * table[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * table[i + 1][1] + (t3 - t2) * h * m[i + 1];
}

export const frontSeam = (b) => curve(FRONT.seam, b);
export const frontThickness = (b) => (b <= -FRONT.preroll ? 0 : curve(FRONT.thickness, b) * smooth(phase(b, -FRONT.preroll, -0.3)));
export const frontEnvelope = (b) => smooth(phase(b, -FRONT.preroll, -FRONT.preroll + 0.08)) * (1 - smooth(phase(b, 0.95, 0.995)));

const TAU = Math.PI * 2;
// A rolling wave profile in -1..1 (negative = up): narrow high crests, wide troughs, and leaning forward like real water.
const crest = (a) => 1 - 2 * Math.pow((1 + Math.sin(a + 0.55 * Math.sin(a))) / 2, 2.1);
// u = 0..1 across the width; the phase advances with scroll progress, so the wave rolls sideways as it rises.
const travel = (u, b) => u * TAU * 1.3 - b * 6.4 + 0.7;
const surface = (u, b) => 92 * crest(travel(u, b)) + 9 * Math.sin(u * TAU * 2.7 + b * 8 + 1.1);
// the underside follows the surface a beat behind, so the whole body rolls (it reads as a wave, not as a straight band)
const underside = (u, b) => 58 * crest(travel(u, b) - 0.55) + 10 * Math.sin(u * TAU * 2.1 + b * 6);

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

/** Closed SVG path of the band between two control-point rows (always M + (n-1) C + L + (n-1) C + Z). */
export function bandPath(upper, lower) {
  const n = upper.length;
  const uSegs = splineSegments(upper);
  const lSegs = splineSegments(lower).reverse().map((s) => ({ p0: s.p3, c1: s.c2, c2: s.c1, p3: s.p0 }));
  return `M${fmt(upper[0].x)},${fmt(upper[0].y)}${cmds(uSegs)}L${fmt(lower[n - 1].x)},${fmt(lower[n - 1].y)}${cmds(lSegs)}Z`;
}

const at = (pts, px) => {
  if (px <= pts[0].x) return pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    if (px <= pts[i].x) return lerp(pts[i - 1].y, pts[i].y, (px - pts[i - 1].x) / (pts[i].x - pts[i - 1].x || 1));
  }
  return pts[pts.length - 1].y;
};

/**
 * Geometry of the wave for one frame, in viewport pixels.
 *  b: boundary progress (unclamped), W/H: viewport size.
 *  label {x, y, d}: the cup label. While the wave crosses it, the body is deepened (broadly, never as a lump) to at least
 *  `labelMargin` x its diameter, so the preparation label and the studio label can never both show either side of it.
 * Returns the seam (where old cup art turns into new, and where the studio scene begins) and the SVG paths.
 */
export function frontGeometry({ b, W, H, label }) {
  const ku = H / 1080;
  const th = frontThickness(b) * ku;
  const n = FRONT.n;
  const u = (i) => i / (n - 1);
  const x = (i) => -FRONT.pad + u(i) * (W + 2 * FRONT.pad);
  const calm = clamp(W / (1.4 * H), 0.42, 1); // gentler on narrow screens, where the same height would look jagged
  const seam = Array.from({ length: n }, (_, i) => ({ x: x(i), y: frontSeam(b) * H + 0.5 * (surface(u(i), b) + underside(u(i), b)) * ku * calm }));
  const half = (i) => 0.5 * (underside(u(i), b) - surface(u(i), b)) * ku * calm * smooth(phase(b, -FRONT.preroll, -0.3));
  let up = seam.map((_, i) => th * 0.5 + half(i));
  let down = seam.map((_, i) => th * 0.5 + half(i));

  if (label && th > 0) {
    const need = label.d * FRONT.labelMargin;
    const near = 1 - smooth(phase(Math.abs(at(seam, label.x) - label.y), label.d * 1.1, label.d * 2.4));
    const total = seam.map((p, i) => ({ x: p.x, y: up[i] + down[i] }));
    const thinnest = Math.min(at(total, label.x - label.d / 2), at(total, label.x), at(total, label.x + label.d / 2));
    const amp = Math.max(0, need - thinnest) * near;
    if (amp > 0) {
      const sigma = Math.max(W * 0.24, label.d * 2);
      const add = seam.map((p) => amp * Math.exp(-(((p.x - label.x) / sigma) ** 4)));
      up = up.map((v, i) => v + add[i] / 2);
      down = down.map((v, i) => v + add[i] / 2);
    }
  }

  const top = seam.map((p, i) => ({ x: p.x, y: p.y - up[i] }));
  const bottom = seam.map((p, i) => ({ x: p.x, y: p.y + down[i] }));
  const mix = (f) => top.map((p, i) => ({ x: p.x, y: lerp(p.y, bottom[i].y, f) }));

  // the same liquid a beat behind, peeking over the crest: it gives the wave depth without adding a second stripe
  const behind = top.map((p, i) => ({ x: p.x, y: p.y + (54 * calm * crest(travel(u(i), b) + 1.7) - 18) * ku * Math.min(1, th / (60 * ku)) }));
  // highlight that swells on the crests and fades out between them
  const glintTop = mix(0.055);
  const glint = glintTop.map((p, i) => ({ x: p.x, y: p.y + th * (0.004 + 0.05 * Math.max(0, -crest(travel(u(i), b)))) }));

  const samples = sampleSpline(splineSegments(seam), Math.max(2, Math.ceil((W + 2 * FRONT.pad) / (n - 1) / FRONT.sample)));
  const body = bandPath(top, bottom);
  return {
    ku, thickness: th, top, bottom, samples,
    d: body,
    paths: {
      behind: bandPath(behind, mix(0.5)),
      shadow: bandPath(mix(0.9), bottom.map((p) => ({ x: p.x, y: p.y + (th ? 14 * ku : 0) }))),
      body,
      light: bandPath(mix(0.02), mix(0.2)),
      shade: bandPath(mix(0.86), bottom),
      glint: bandPath(glintTop, glint),
    },
    yAt: (px) => at(samples, px),
    topAt: (px) => at(top, px),
    bottomAt: (px) => at(bottom, px),
    minY: Math.min(...samples.map((p) => p.y)),
    maxY: Math.max(...samples.map((p) => p.y)),
  };
}

/** CSS polygon strings splitting the viewport at the seam: `above` (old art) and `below` (new art). */
export function splitPolygons(geo, W, H) {
  const pts = geo.samples.map((p) => `${fmt(p.x)}px ${fmt(p.y)}px`);
  const first = geo.samples[0];
  const last = geo.samples[geo.samples.length - 1];
  const above = `polygon(${fmt(first.x)}px -40px, ${fmt(last.x)}px -40px, ${pts.slice().reverse().join(', ')})`;
  const below = `polygon(${pts.join(', ')}, ${fmt(last.x)}px ${H + 40}px, ${fmt(first.x)}px ${H + 40}px)`;
  return { above, below };
}

// The receiving scene extends this many px above the studio so the wave can already reveal it while the studio is still
// below the viewport (keep in sync with the 640px values on .studio-scene in studio.css).
export const SCENE_PAD = 640;

/** Clip-path (studio-local coordinates, scene extended `pad` px above the studio) revealing the area below the seam. */
export function sceneClip(geo, studioTop, pad = SCENE_PAD) {
  const pts = geo.samples.map((p) => `${fmt(p.x)}px ${fmt(clamp(p.y - studioTop + pad, 0, 1e5))}px`);
  return `polygon(${pts.join(', ')}, 100% 100%, 0 100%)`;
}
