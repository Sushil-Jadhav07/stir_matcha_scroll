import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAVOURS, DEFAULT_CONFIG, BOUNDS, HANDOFF_PRESETS, FINAL_FIT, TRANSITION_ASSETS, cupBounds, decoGeometry } from '../src/studio/data.js';
import { unitPrice, lineTotal, formatINR, configKey, bagReducer, bagCount, bagTotal, clampQuantity } from '../src/studio/pricing.js';
import { boundaryProgress, cupFlight, flightGeometry, decoPath, exitShift, HANDOFF } from '../src/studio/handoff.js';

test('supplied flavour copy and demo prices are intact', () => {
  assert.deepEqual(FLAVOURS.map((f) => [f.name, f.basePriceINR]), [
    ['Classic Oat', 240], ['Strawberry Matcha', 270], ['Mango Matcha', 280], ['Vanilla Matcha', 260], ['Blueberry Matcha', 280],
  ]);
  assert.equal(FLAVOURS[0].headline, 'Your green, remixed.');
  assert.equal(FLAVOURS[4].palette.background, '#ada5d0');
});

test('every referenced image has bounds and a runtime path under assets/cloud-glass', () => {
  for (const f of FLAVOURS) {
    assert.ok(BOUNDS[f.cup], f.id);
    assert.match(f.cupSrc, /^assets\/cloud-glass\/glasses\/.+\.webp$/);
    assert.match(f.thumbnail, /^assets\/cloud-glass\/thumbnails\/.+\.webp$/);
    assert.ok(f.decos.length >= 3 && f.decos.length <= 6, `${f.id} decoration count`);
    assert.ok(f.decos.filter((x) => x.mobile).length >= 1 && f.decos.filter((x) => x.mobile).length <= 3, `${f.id} mobile count`);
    for (const x of f.decos) assert.match(x.asset, /^(ingredients|liquids|fruit)\//, 'Cloud Glass ingredients or the fruit set');
    for (const x of f.decos.filter((y) => y.asset !== 'liquids/' && !y.asset.startsWith('liquids/') && !y.asset.includes('leaf') && !y.asset.includes('sprig') && !y.asset.includes('ice') && !y.asset.includes('pod') && !y.asset.includes('twist'))) {
      const [, , x0, y0, x1, y1] = BOUNDS[x.asset];
      assert.ok((x.w * (y1 - y0)) / (x1 - x0) <= 0.31 * 529, `${f.id} ${x.id}: fruit stays within ~30% of the glass height`);
    }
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

const geometry = (W = 1920, H = 1080) => {
  const bounds = cupBounds(FLAVOURS[0]);
  const frame = { left: 0, top: 0, s: W / 1920 }; // the 16:9 frame fills the viewport
  const size = (H * 0.64 < W * 0.4 ? H * 0.64 : W * 0.4); // studio glass canvas (--H), square
  const anchor = { cx: W * 0.512, cy: H * 0.44, w: size, h: size };
  return { bounds, frame, anchor, geo: flightGeometry({ frame, anchor, fit: FINAL_FIT }) };
};

test('glass flight starts exactly on the glass baked into the final frame and lands on the studio anchor', () => {
  for (const [W, H] of [[1920, 1080], [1366, 768], [2560, 1440]]) {
    const { bounds, frame, anchor, geo } = geometry(W, H);
    const first = cupFlight(0, geo);
    assert.ok(Math.abs(first.rot - FINAL_FIT.rot) < 1e-9);
    assert.ok(!first.docked);
    // visible bounds of the transparent glass at the start, in viewport px, versus the glass measured in frame 269 (x 1030..1656, y 216..980)
    const k = geo.start.scale * (anchor.w / bounds.cw);
    const x0 = geo.start.cx + (bounds.x0 - bounds.cw / 2) * k, x1 = geo.start.cx + (bounds.x1 - bounds.cw / 2) * k;
    const y0 = geo.start.cy + (bounds.y0 - bounds.ch / 2) * k, y1 = geo.start.cy + (bounds.y1 - bounds.ch / 2) * k;
    const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * frame.s, `${W}x${H}: ${a} vs ${b}`);
    near(x0, 1030 * frame.s, 8); near(x1, 1656 * frame.s, 8); near(y0, 216 * frame.s, 8); near(y1, 980 * frame.s, 8);
    const end = cupFlight(1, geo);
    assert.equal(end.cx, anchor.cx); assert.equal(end.cy, anchor.cy); assert.equal(end.scale, 1);
    assert.ok(Math.abs(end.rot - HANDOFF.tilt) < 1e-9);
    assert.ok(end.docked);
  }
});

test('glass flight holds still until the wave has passed the whole glass, is deterministic, and docks late', () => {
  const { geo } = geometry();
  for (const b of [0, 0.1, 0.33, 0.5, 0.79, 0.9, 1]) assert.deepEqual(cupFlight(b, geo), cupFlight(b, geo));
  const still = cupFlight(HANDOFF.flyFrom, geo);
  assert.equal(still.cx, geo.start.cx); assert.equal(still.cy, geo.start.cy); assert.equal(still.scale, geo.start.scale);
  assert.equal(cupFlight(HANDOFF.fly, geo).scale, 1);
  assert.ok(HANDOFF.flyFrom < HANDOFF.fly && HANDOFF.fly < HANDOFF.dock && HANDOFF.dock >= 0.95);
  assert.ok(!cupFlight(HANDOFF.dock - 0.001, geo).docked && cupFlight(HANDOFF.dock, geo).docked);
  assert.ok(HANDOFF.tilt >= 3 && HANDOFF.tilt <= 6, 'restrained roll for an open glass');
  assert.ok(Math.abs(FINAL_FIT.rot) < 1 && HANDOFF.overshoot <= 1.5);
});

test('the film glass is fully behind the wave before the transparent glass starts to move', () => {
  for (const [W, H] of [[1920, 1080], [1366, 768], [1440, 900]]) {
    const { frame } = geometry(W, H);
    const glassTop = (FINAL_FIT.cy + (99 - 480) * FINAL_FIT.k) * frame.s; // classic visible top, viewport px
    const glassX = [1030, 1343, 1656].map((x) => x * frame.s);
    const g = frontGeometry({ b: HANDOFF.flyFrom, W, H });
    for (const x of glassX) assert.ok(g.topAt(x) <= glassTop + 0.02 * H, `${W}x${H} x=${x}: wave top ${g.topAt(x).toFixed(0)} vs glass top ${glassTop.toFixed(0)}`);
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

import { FRONT, SCENE_PAD, curve, frontSeam, frontThickness, frontEnvelope, frontGeometry, splitPolygons, sceneClip } from '../src/studio/front.js';

const sig = (d) => d.replace(/[-\d.,\s]+/g, '|');

test('wave: present from the moment the cup is held and gone only after it is placed', () => {
  assert.equal(frontEnvelope(-FRONT.preroll), 0);
  assert.equal(frontEnvelope(-0.2), 1, 'fully visible during the hold, before the studio slides in');
  assert.equal(frontEnvelope(HANDOFF.fly), 1, 'still there when the cup lands');
  assert.equal(frontEnvelope(1), 0);
  assert.ok(frontSeam(-0.2) < 1, 'already on screen during the hold');
  assert.ok(frontThickness(-0.2) > 100 && frontThickness(0.5) > 190, 'a body of liquid, not a line');
});

test('wave: rises monotonically and smoothly (no velocity kinks, no overshoot)', () => {
  let prev = null;
  let prevStep = null;
  for (let i = 0; i <= 292; i++) {
    const b = -0.46 + i * 0.005;
    const y = frontSeam(b);
    if (prev !== null) {
      const step = y - prev;
      assert.ok(step <= 1e-9, `rises at b=${b}`);
      if (prevStep !== null) assert.ok(Math.abs(step - prevStep) < 0.004, `no kink at b=${b}`);
      prevStep = step;
    }
    prev = y;
  }
  assert.equal(curve([[0, 0], [1, 10]], 0.5), 5);
});

test('wave: one wave, with an identical path command structure at every progress value', () => {
  const base = frontGeometry({ b: 0.2, W: 1920, H: 1080 }).paths;
  assert.deepEqual(Object.keys(base), ['behind', 'shadow', 'body', 'light', 'shade', 'glint']);
  for (const b of [-0.4, -0.2, 0, 0.3, 0.55, 0.8, 0.99]) {
    const g = frontGeometry({ b, W: 1920, H: 1080, label: { x: 1200, y: 600, d: 160 } });
    for (const k of Object.keys(base)) assert.equal(sig(g.paths[k]), sig(base[k]), `${k} b=${b}`);
  }
});

test('wave: a pure, continuous function of progress (freeze / reverse / fast scroll render the same state)', () => {
  assert.deepEqual(frontGeometry({ b: 0.62, W: 1440, H: 900 }).paths, frontGeometry({ b: 0.62, W: 1440, H: 900 }).paths);
  const x = frontGeometry({ b: 0.5, W: 1440, H: 900 });
  const y = frontGeometry({ b: 0.503, W: 1440, H: 900 });
  assert.ok(Math.max(...x.samples.map((p, i) => Math.abs(p.y - y.samples[i].y))) < 5);
});

test('wave: while it crosses the label it is deeper than the label, and the surface never crosses the underside', () => {
  for (const [W, H] of [[1920, 1080], [1366, 768], [390, 844]]) {
    for (let i = -40; i <= 90; i++) {
      const b = i / 100;
      const x = W * 0.6;
      const d = H * 0.16;
      const g = frontGeometry({ b, W, H, label: { x, y: frontSeam(b) * H, d } });
      for (const px of [x - d / 2, x, x + d / 2]) assert.ok(g.bottomAt(px) - g.topAt(px) >= d * 1.1 || b < 0, `${W}x${H} b=${b} label`);
      g.top.forEach((p, k) => assert.ok(g.bottom[k].y >= p.y, `${W}x${H} b=${b} point ${k}`));
    }
  }
});

test('wave: the two cup regions meet exactly on the seam (no gap, no overlap)', () => {
  const geo = frontGeometry({ b: 0.5, W: 1920, H: 1080 });
  const { above, below } = splitPolygons(geo, 1920, 1080);
  const nums = (s) => [...s.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [+m[1], +m[2]]);
  assert.deepEqual(nums(above).slice(2).reverse(), nums(below).slice(0, geo.samples.length));
});

test('wave: the scene clip follows the studio box and never needs more than the reserved padding', () => {
  const g = frontGeometry({ b: 0.5, W: 1000, H: 800 });
  assert.notEqual(sceneClip(g, 400), sceneClip(g, 380));
  for (const [W, H] of [[2560, 1440], [1920, 1080], [390, 844]]) {
    for (let b = -FRONT.preroll; b <= 1; b += 0.01) {
      const geo = frontGeometry({ b, W, H });
      if (geo.minY < H) assert.ok((1 - b) * H - geo.minY <= SCENE_PAD, `${W}x${H} b=${b.toFixed(2)}`);
    }
  }
});

test('transition assets are referenced under assets/flavour-studio/transitions with measured bounds', () => {
  for (const a of Object.values(TRANSITION_ASSETS)) {
    assert.match(a.src, /^assets\/flavour-studio\/transitions\/.+\.webp$/);
    assert.ok(a.vis[0] >= 0 && a.vis[2] <= a.w && a.vis[1] >= 0 && a.vis[3] <= a.h);
  }
});
