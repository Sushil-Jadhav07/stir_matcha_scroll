import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAVOURS, DEFAULT_CONFIG, BOUNDS, HANDOFF_PRESETS, CUP_FIT, TRANSITION_ASSETS, cupBounds, decoGeometry } from '../src/studio/data.js';
import { unitPrice, lineTotal, formatINR, configKey, bagReducer, bagCount, bagTotal, clampQuantity } from '../src/studio/pricing.js';
import { boundaryProgress, cupFlight, flightGeometry, legacyPlacement, decoPath, exitShift, HANDOFF, LEGACY_PX } from '../src/studio/handoff.js';

test('supplied flavour copy and demo prices are intact', () => {
  assert.deepEqual(FLAVOURS.map((f) => [f.name, f.basePriceINR]), [
    ['Classic Oat', 240], ['Strawberry Matcha', 270], ['Mango Matcha', 280], ['Vanilla Matcha', 260], ['Blueberry Matcha', 280],
  ]);
  assert.equal(FLAVOURS[0].headline, 'Your green, remixed.');
  assert.equal(FLAVOURS[4].palette.background, '#ada5d0');
});

test('every referenced image has bounds and a runtime path under assets/flavour-studio', () => {
  for (const f of FLAVOURS) {
    assert.ok(BOUNDS[f.cup], f.id);
    assert.match(f.cupSrc, /^assets\/flavour-studio\/cups\/.+\.webp$/);
    assert.match(f.thumbnail, /^assets\/flavour-studio\/thumbnails\/.+\.webp$/);
    assert.ok(f.decos.length >= 4 && f.decos.length <= 6, `${f.id} decoration count`);
    assert.ok(f.decos.filter((x) => x.mobile).length <= 3 && f.decos.filter((x) => x.mobile).length >= 2, `${f.id} mobile count`);
    for (const x of f.decos) { assert.ok(BOUNDS[x.asset], x.asset); assert.ok(HANDOFF_PRESETS[x.preset]); decoGeometry(x); }
  }
});

test('size and milk adjustments combine from one source of truth', () => {
  const base = { ...DEFAULT_CONFIG };
  assert.equal(unitPrice('classic', base), 240);
  assert.equal(unitPrice('classic', { ...base, size: 'S' }), 220);
  assert.equal(unitPrice('classic', { ...base, size: 'L' }), 280);
  assert.equal(unitPrice('classic', { ...base, milk: 'Almond' }), 270);
  assert.equal(unitPrice('mango', { ...base, size: 'L', milk: 'Almond' }), 350);
  assert.equal(unitPrice('classic', { ...base, milk: 'Dairy' }), 240);
  // sweetness and ice never change the price
  for (const sweetness of [0, 50, 100]) for (const ice of ['Light', 'Regular']) assert.equal(unitPrice('vanilla', { ...base, sweetness, ice }), 260);
  assert.equal(lineTotal('strawberry', { ...base, quantity: 3, size: 'L' }), 310 * 3);
  assert.equal(formatINR(1234), '₹1,234');
});

test('quantity is clamped to 1-10', () => {
  assert.equal(clampQuantity(0), 1);
  assert.equal(clampQuantity(11), 10);
  assert.equal(clampQuantity('4'), 4);
});

test('identical configurations merge, different ones stay separate', () => {
  let bag = [];
  bag = bagReducer(bag, { type: 'add', flavourId: 'classic', config: DEFAULT_CONFIG });
  bag = bagReducer(bag, { type: 'add', flavourId: 'classic', config: { ...DEFAULT_CONFIG, quantity: 2 } });
  assert.equal(bag.length, 1);
  assert.equal(bag[0].quantity, 3);
  bag = bagReducer(bag, { type: 'add', flavourId: 'classic', config: { ...DEFAULT_CONFIG, milk: 'Almond' } });
  bag = bagReducer(bag, { type: 'add', flavourId: 'mango', config: DEFAULT_CONFIG });
  bag = bagReducer(bag, { type: 'add', flavourId: 'classic', config: { ...DEFAULT_CONFIG, sweetness: 0 } });
  assert.equal(bag.length, 4);
  assert.equal(bagCount(bag), 6);
  assert.equal(bagTotal(bag), 240 * 3 + 270 + 280 + 240);
  assert.notEqual(configKey('classic', DEFAULT_CONFIG), configKey('classic', { ...DEFAULT_CONFIG, ice: 'Light' }));
});

test('bag quantity edits and removals', () => {
  let bag = bagReducer([], { type: 'add', flavourId: 'classic', config: DEFAULT_CONFIG });
  const key = bag[0].key;
  bag = bagReducer(bag, { type: 'setQuantity', key, quantity: 99 });
  assert.equal(bag[0].quantity, 10);
  bag = bagReducer(bag, { type: 'add', flavourId: 'classic', config: { ...DEFAULT_CONFIG, quantity: 5 } });
  assert.equal(bag[0].quantity, 10, 'merged lines stay capped');
  bag = bagReducer(bag, { type: 'remove', key });
  assert.equal(bag.length, 0);
});

test('boundary progress follows the studio edge', () => {
  assert.equal(boundaryProgress(1000, 1000), 0);
  assert.equal(boundaryProgress(500, 1000), 0.5);
  assert.equal(boundaryProgress(0, 1000), 1);
  assert.equal(boundaryProgress(-300, 1000), 1);
  assert.equal(boundaryProgress(2000, 1000), 0);
});

const geometry = (id = 'classic') => {
  const bounds = cupBounds(FLAVOURS.find((f) => f.id === id));
  const fit = CUP_FIT[id];
  // preparation cutout canvas box as laid out at 1920x1080 (cover scale 1.148)
  const k = 1.148;
  const legacy = { cx: 1355, cy: 479, w: LEGACY_PX.w * k, h: LEGACY_PX.h * k };
  const anchor = { cx: 992, cy: 406, w: 504, h: 756 };
  return { bounds, legacy, anchor, fit, geo: flightGeometry({ legacy, anchor, bounds, fit }) };
};

test('cup flight starts on the preparation cup (fitted, tilted like it) and lands exactly on the studio anchor', () => {
  for (const id of Object.keys(CUP_FIT)) {
    const { legacy, anchor, bounds, fit, geo } = geometry(id);
    const first = cupFlight(0, geo);
    assert.equal(first.rot, fit.rot, 'starts with the registration rotation');
    assert.ok(!first.docked);
    // the studio artwork's visible centre lands within a few percent of the preparation cup's visible centre
    const sLegVp = geo.start.scale * (anchor.h / bounds.ch);
    const vcx = geo.start.cx + sLegVp * (((bounds.x0 + bounds.x1) / 2 - bounds.cw / 2) * Math.cos((fit.rot * Math.PI) / 180) - ((bounds.y0 + bounds.y1) / 2 - bounds.ch / 2) * Math.sin((fit.rot * Math.PI) / 180));
    const legacyVisH = LEGACY_PX.visH * (legacy.w / LEGACY_PX.w);
    const legacyCx = legacy.cx - legacy.w / 2 + LEGACY_PX.cx * (legacy.w / LEGACY_PX.w);
    assert.ok(Math.abs(vcx - legacyCx) < legacyVisH * 0.03, `${id} centre aligned`);
    // visible height of the studio cup at the start is within ~15% of the preparation cup's (they are different renders)
    const visH = ((bounds.y1 - bounds.y0) / bounds.ch) * anchor.h * geo.start.scale;
    assert.ok(Math.abs(visH / legacyVisH - 1) < 0.16, `${id} height ${visH / legacyVisH}`);
    const end = cupFlight(1, geo);
    assert.equal(end.cx, anchor.cx);
    assert.equal(end.cy, anchor.cy);
    assert.equal(end.scale, 1);
    assert.ok(Math.abs(end.rot - HANDOFF.tilt) < 1e-9);
    assert.ok(end.docked);
  }
});

test('cup flight is deterministic (reversible), has no crossfade field, and docks only after the front clears the cup', () => {
  const { geo } = geometry();
  for (const b of [0, 0.1, 0.33, 0.5, 0.79, 0.9, 1]) assert.deepEqual(cupFlight(b, geo), cupFlight(b, geo));
  assert.equal('xfade' in cupFlight(0.5, geo), false);
  assert.equal(cupFlight(HANDOFF.fly, geo).scale, 1);
  assert.ok(HANDOFF.fly < HANDOFF.dock && HANDOFF.dock >= 0.95);
  assert.ok(!cupFlight(HANDOFF.dock - 0.001, geo).docked);
  assert.ok(cupFlight(HANDOFF.dock, geo).docked);
});

test('preparation artwork sits upright on the preparation scene at the start and travels with the layer', () => {
  for (const id of Object.keys(CUP_FIT)) {
    const { legacy, anchor, bounds, fit, geo } = geometry(id);
    const p = legacyPlacement({ legacy, anchor, bounds, fit });
    assert.ok(Math.abs(p.rot + fit.rot) < 1e-9, 'counter-rotated so it is upright when the layer is rotated');
    const s0 = geo.start.scale;
    // aspect of the cutout box is preserved
    assert.ok(Math.abs(((p.width / 100) * anchor.w) / ((p.height / 100) * anchor.h) - LEGACY_PX.w / LEGACY_PX.h) < 1e-6);
    // round trip: the cutout centre, mapped through the start transform, is the preparation scene centre
    const lc = { x: ((p.left + p.width / 2) / 100) * anchor.w - anchor.w / 2, y: ((p.top + p.height / 2) / 100) * anchor.h - anchor.h / 2 };
    const th = (fit.rot * Math.PI) / 180;
    const x = geo.start.cx + s0 * (lc.x * Math.cos(th) - lc.y * Math.sin(th));
    const y = geo.start.cy + s0 * (lc.x * Math.sin(th) + lc.y * Math.cos(th));
    assert.ok(Math.abs(x - legacy.cx) < 1e-6 && Math.abs(y - legacy.cy) < 1e-6, `${id} round trip`);
  }
});

test('ingredient paths: shallow offsets that decay to rest, in different directions', () => {
  for (const [name, preset] of Object.entries(HANDOFF_PRESETS)) {
    const rest = decoPath(1, preset);
    assert.ok(Math.abs(rest.y) === 0, name);
    assert.ok(Math.abs(rest.rot) === 0, name);
    assert.equal(rest.opacity, 1, name);
    const early = decoPath(preset.start, preset);
    assert.equal(early.opacity, 0, name);
    assert.equal(early.y, preset.dy, name);
  }
  assert.ok(HANDOFF_PRESETS.leaf.dy < 0 && HANDOFF_PRESETS.ice.dy > 0 && HANDOFF_PRESETS.ribbon.dy < 0);
  assert.equal(HANDOFF_PRESETS.leaf.dy, -110);
  assert.equal(HANDOFF_PRESETS.ice.dy, 60);
  assert.equal(HANDOFF_PRESETS.ribbon.dy, -35);
  assert.equal(decoPath(0.7, HANDOFF_PRESETS.leaf, 0.5).y, decoPath(0.7, HANDOFF_PRESETS.leaf, 1).y / 2);
});

test('exit parallax is restrained and never applies on entry', () => {
  assert.equal(exitShift(10), 0);
  assert.equal(exitShift(0), 0);
  assert.ok(exitShift(-100, 1) < 0 && exitShift(-100, 1) > -10);
  assert.equal(exitShift(-100000, 1), -56);
});

import { wheelPose, wheelFrames, flavourSegment, WHEEL } from '../src/studio/handoff.js';

test('wheel: rest pose is identity and the cup swings left/down for a negative turn', () => {
  const rest = wheelPose({ x: 0, y: 0 }, 700, 0, 9, 1);
  assert.ok(Math.abs(rest.x) < 1e-9 && Math.abs(rest.y) < 1e-9 && rest.rot === 0);
  const left = wheelPose({ x: 0, y: 0 }, 700, -30, 0, 1);
  assert.ok(left.x < 0 && left.y > 0, 'leaves to the left along an arch');
  assert.ok(Math.abs(left.x + 700 * Math.sin(Math.PI / 6)) < 1e-6);
  const right = wheelPose({ x: 0, y: 0 }, 700, 30, 0, 1);
  assert.ok(right.x > 0 && right.y > 0 && Math.abs(right.x + left.x) < 1e-6 && Math.abs(right.y - left.y) < 1e-6, 'mirror image on the right');
});

test('wheel: rigid rotation keeps distances between elements (a true circular motion)', () => {
  const R = 700;
  const a = { x: 0, y: 0 };
  const b = { x: -280, y: -80 };
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  for (const th of [-50, -20, 25, 50]) {
    const pa = wheelPose(a, R, th);
    const pb = wheelPose(b, R, th);
    const moved = { a: { x: a.x + pa.x, y: a.y + pa.y }, b: { x: b.x + pb.x, y: b.y + pb.y } };
    assert.ok(Math.abs(dist(moved.a, moved.b) - dist(a, b)) < 1e-6, `theta ${th}`);
  }
});

test('wheel: parent rotation and mirroring are compensated so screen motion is unchanged', () => {
  const R = 700;
  const p = { x: -200, y: 40 };
  const base = wheelPose(p, R, -35, 0, 1);
  const rotated = wheelPose(p, R, -35, 80, 1);
  const r = (80 * Math.PI) / 180; // applying the parent rotation to the local pose must give the screen displacement again
  const screen = { x: rotated.x * Math.cos(r) - rotated.y * Math.sin(r), y: rotated.x * Math.sin(r) + rotated.y * Math.cos(r) };
  assert.ok(Math.abs(screen.x - base.x) < 1e-6 && Math.abs(screen.y - base.y) < 1e-6);
  const mirrored = wheelPose(p, R, -35, 0, -1);
  assert.ok(Math.abs(-mirrored.x - base.x) < 1e-6 && Math.abs(mirrored.y - base.y) < 1e-6 && mirrored.rot === -base.rot);
});

test('wheel frames: out fades to 0 along the left arc, in arrives from the right to rest; reverse flips sides', () => {
  const R = 700;
  const out = wheelFrames({ p: { x: 0, y: 0 }, R, dir: 1, mode: 'out' });
  assert.equal(out.length, WHEEL.steps + 1);
  assert.equal(out[0].opacity, 1);
  assert.equal(out[out.length - 1].opacity, 0);
  assert.ok(parseFloat(out[out.length - 1].transform.match(/translate3d\(([-\d.]+)px/)[1]) < 0);
  const inn = wheelFrames({ p: { x: 0, y: 0 }, R, dir: 1, mode: 'in' });
  assert.equal(inn[0].opacity, 0);
  assert.equal(inn[inn.length - 1].opacity, 1);
  assert.ok(parseFloat(inn[0].transform.match(/translate3d\(([-\d.]+)px/)[1]) > 0, 'starts on the right');
  const rest = inn[inn.length - 1].transform.match(/translate3d\(([-\d.]+)px,([-\d.]+)px/);
  assert.ok(Math.abs(+rest[1]) < 1e-6 && Math.abs(+rest[2]) < 1e-6, 'settles exactly at rest');
  const back = wheelFrames({ p: { x: 0, y: 0 }, R, dir: -1, mode: 'out' });
  assert.ok(parseFloat(back[back.length - 1].transform.match(/translate3d\(([-\d.]+)px/)[1]) > 0, 'backwards leaves to the right');
});

test('scroll segments pick one flavour per fifth, with hysteresis', () => {
  assert.equal(flavourSegment(0, 5), 0);
  assert.equal(flavourSegment(0.19, 5, 0), 0);
  assert.equal(flavourSegment(0.2, 5, 0), 0, 'not yet past the border + hysteresis');
  assert.equal(flavourSegment(0.22, 5, 0), 1);
  assert.equal(flavourSegment(0.5, 5, 1), 2);
  assert.equal(flavourSegment(1, 5, 3), 4);
  assert.equal(flavourSegment(0.39, 5, 2), 2, 'stays on 2 just below its border (hysteresis)');
  assert.equal(flavourSegment(0.38, 5, 2), 1);
  assert.equal(flavourSegment(0, 5, 4), 0, 'fast scroll back to the top');
  assert.equal(flavourSegment(0.99, 5, 0), 4, 'fast scroll to the end');
  for (let i = 0; i < 5; i++) assert.equal(flavourSegment((i + 0.5) / 5, 5, i), i, 'segment centres are stable');
});

import { ghostOffset } from '../src/studio/handoff.js';
test('looping rail: selected flavour sits at slot 0, neighbours at +/-1 and +/-2, wrapping around', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => ghostOffset(i, 0, 5)), [0, 1, 2, -2, -1]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => ghostOffset(i, 2, 5)), [-2, -1, 0, 1, 2]);
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => ghostOffset(i, 4, 5)), [1, 2, -2, -1, 0]);
});

import { FRONT, frontOffsets, frontThickness, frontPush, frontGeometry, splitPolygons, sceneClip } from '../src/studio/front.js';

test('liquid front: every keyframed shape has the same control-point count', () => {
  for (const sh of FRONT.shapes) assert.equal(sh.y.length, FRONT.n);
  assert.equal(frontOffsets(0.37).length, FRONT.n);
});

test('liquid front: hidden at the start and the end, widest in the middle (scroll progress only)', () => {
  assert.equal(frontThickness(0), 0);
  assert.equal(frontThickness(0.05), 0);
  assert.equal(frontThickness(1), 0);
  assert.ok(frontThickness(0.5) > frontThickness(0.22) && frontThickness(0.5) > frontThickness(0.94));
  assert.ok(frontOffsets(0).every((v) => v === 0) && frontOffsets(1).every((v) => v === 0));
  assert.equal(frontPush(0, 1000), 160);
  assert.equal(frontPush(0.22, 1000), 0);
  assert.equal(frontPush(0.7, 1000), 0);
});

test('liquid front: SVG band path keeps an identical command structure at every progress value (morphable)', () => {
  const sig = (d) => d.replace(/[-\d.,\s]+/g, '|');
  const base = sig(frontGeometry({ b: 0.2, W: 1920, H: 1080, top: 700 }).d);
  for (const b of [0, 0.05, 0.3, 0.45, 0.55, 0.8, 0.99, 1]) {
    assert.equal(sig(frontGeometry({ b, W: 1920, H: 1080, top: 400 }).d), base, `b=${b}`);
  }
  assert.match(base, /^M\|C\|?/);
  assert.equal((base.match(/C/g) || []).length, (FRONT.n - 1) * 2);
});

test('liquid front: a pure function of progress (freeze / reverse / fast scroll render the same state)', () => {
  const a = frontGeometry({ b: 0.62, W: 1440, H: 900, top: 300 });
  const b = frontGeometry({ b: 0.62, W: 1440, H: 900, top: 300 });
  assert.equal(a.d, b.d);
  // small progress change -> small shape change (continuous, no jumps)
  const x = frontGeometry({ b: 0.5, W: 1440, H: 900, top: 450 });
  const y = frontGeometry({ b: 0.505, W: 1440, H: 900, top: 450 });
  const maxJump = Math.max(...x.samples.map((p, i) => Math.abs(p.y - y.samples[i].y)));
  assert.ok(maxJump < 4, `max jump ${maxJump}`);
});

test('liquid front: the two cup regions meet exactly on the front (no gap, no overlap, one cup per pixel)', () => {
  const geo = frontGeometry({ b: 0.5, W: 1920, H: 1080, top: 540 });
  const { above, below } = splitPolygons(geo, 1920, 1080);
  const nums = (s) => [...s.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [+m[1], +m[2]]);
  const a = nums(above);
  const bl = nums(below);
  // the shared edge points are the same set of samples in both polygons
  const edgeA = a.slice(2).reverse();
  const edgeB = bl.slice(0, geo.samples.length);
  assert.deepEqual(edgeA, edgeB);
  assert.equal(edgeB.length, geo.samples.length);
});

test('liquid front: studio scene clip is in studio-local coordinates and does not depend on scroll position', () => {
  const g1 = frontGeometry({ b: 0.5, W: 1000, H: 800, top: 400 });
  const g2 = frontGeometry({ b: 0.5, W: 1000, H: 800, top: 380 }); // same b, studio 20px higher (scroll lag)
  assert.equal(sceneClip(g1, 400, 160), sceneClip(g2, 380, 160));
});

test('transition assets are referenced under assets/flavour-studio/transitions with measured bounds', () => {
  for (const a of Object.values(TRANSITION_ASSETS)) {
    assert.match(a.src, /^assets\/flavour-studio\/transitions\/.+\.webp$/);
    assert.ok(a.vis[0] >= 0 && a.vis[2] <= a.w && a.vis[1] >= 0 && a.vis[3] <= a.h);
  }
});

test('liquid front: the local bulge thickens the band around the cup and leaves the centre line alone', () => {
  const plain = frontGeometry({ b: 0.4, W: 1920, H: 1080, top: 600 });
  const bulged = frontGeometry({ b: 0.4, W: 1920, H: 1080, top: 600, bump: { x: 1200, sigma: 200, amp: 120 } });
  assert.ok(bulged.minY === plain.minY && bulged.maxY === plain.maxY, 'centre line (the seam) is unchanged');
  assert.notEqual(bulged.d, plain.d);
  const sig = (d) => d.replace(/[-\d.,\s]+/g, '|');
  assert.equal(sig(bulged.d), sig(plain.d), 'same command structure with or without the bulge');
});
