import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM, HOTSPOTS, MIXER_WIDE, POSES, APPROACH, coverSize, worldTransform, roomToScreen, mixerRoomBox, mixerRoomScreenBox, closeupBox, approachTarget, panelTarget, scrollView, sectionProgress, damp, lerpBox } from '../src/experiments/cafe-lab/camera.js';

const SIZES = [[1366, 768], [1920, 1080], [1440, 900], [1280, 720], [2560, 1080], [1024, 768]];

test('cafe lab: room zoom stays modest (1.4 - 1.6x) and the room always covers the viewport', () => {
  for (const [name, pose] of Object.entries(POSES)) if (name !== 'wide') assert.ok(pose.k >= 1.4 && pose.k <= 1.6, name);
  for (const [vw, vh] of SIZES) {
    for (let i = 0; i <= 20; i++) {
      const wt = worldTransform(vw, vh, approachTarget(i / 20).pose);
      assert.ok(wt.tx <= 1e-9 && wt.tx + wt.w * wt.k >= vw - 1e-6, `${vw}x${vh} x cover at ${i / 20}`);
      assert.ok(wt.ty <= 1e-9 && wt.ty + wt.h * wt.k >= vh - 1e-6, `${vw}x${vh} y cover at ${i / 20}`);
    }
    for (const v of ['menu', 'seat']) { const wt = worldTransform(vw, vh, panelTarget(v).pose); assert.ok(wt.tx <= 0 && wt.ty <= 0 && wt.tx + wt.w * wt.k >= vw - 1e-6); }
  }
});

test('cafe lab: hotspots and the mixer share the world transform (same room point, same screen point)', () => {
  const [vw, vh] = [1366, 768];
  const wt = worldTransform(vw, vh, POSES.mix);
  const [x, y] = roomToScreen(wt, 836, 470);
  assert.ok(Math.abs(x - (wt.tx + (836 / ROOM.w) * wt.w * wt.k)) < 1e-9 && Math.abs(y - (wt.ty + (470 / ROOM.h) * wt.h * wt.k)) < 1e-9);
  // the mixer box scales exactly like the room image does
  const box = mixerRoomScreenBox(wt);
  const room = mixerRoomBox();
  assert.ok(Math.abs(box.w / room.w - (wt.w / ROOM.w) * wt.k) < 1e-9);
  assert.ok(Math.abs(box.h / box.w - 941 / 1672) < 1e-9, 'aspect preserved');
  // the focus point lands at its anchor whenever the clamp is not active
  const mid = worldTransform(1920, 1080, { k: 1.2, fx: 836, fy: 470, ax: 0.5, ay: 0.5 });
  const [fx, fy] = roomToScreen(mid, 836, 470);
  assert.ok(Math.abs(fx - 960) < 1e-6 && Math.abs(fy - 540) < 1e-6);
});

test('cafe lab: mixer stands on the counter, inside the room image, above the counter edge', () => {
  const b = mixerRoomBox();
  assert.ok(b.x > 0 && b.x + b.w < ROOM.w && b.y > 0);
  assert.ok(Math.abs(b.y + (933 / 941) * b.h - MIXER_WIDE.by) < 1e-9, 'visible plate bottom sits on the counter anchor');
  for (const h of HOTSPOTS) assert.ok(h.x > 0 && h.x < ROOM.w && h.y > 0 && h.y < ROOM.h);
  assert.deepEqual(HOTSPOTS.map((h) => h.id), ['mix', 'menu', 'seat']);
});

test('cafe lab: close-up is 65-75% of the width (max ~1100px) and fits between the header and the bottom', () => {
  for (const [vw, vh] of [[1366, 768], [1920, 1080], [1440, 900], [1280, 720]]) {
    const c = closeupBox(vw, vh);
    assert.ok(c.w <= 1100 + 1e-9);
    assert.ok(c.w <= 0.75 * vw && (c.w / vw >= 0.65 - 1e-9 || Math.abs(c.w - 1100) < 1e-9), `${vw}: ${(c.w / vw).toFixed(3)}`); // below ~1530px it is 72%, above that the 1100px cap applies
    assert.ok(Math.abs(c.x + c.w / 2 - vw / 2) < 1e-9, 'centred');
    assert.ok(c.y + (933 / 941) * c.h <= vh - 10, 'plate bottom inside the viewport');
    assert.ok(c.y >= 60, 'below the header');
  }
});

test('cafe lab: approach is a pure function of scroll progress, monotone, and the mixer only grows near the end', () => {
  assert.equal(approachTarget(0).e, 0);
  assert.equal(approachTarget(0).title, 1);
  assert.equal(approachTarget(0.5).e, 0, 'room zoom first, mixer expansion later');
  assert.equal(approachTarget(1).e, 1);
  assert.equal(approachTarget(1).hot, 0);
  let k = 0, e = 0, title = 1, hot = 1;
  for (let i = 0; i <= 100; i++) {
    const t = approachTarget(i / 100);
    assert.ok(t.pose.k >= k - 1e-12 && t.e >= e - 1e-12 && t.title <= title + 1e-12 && t.hot <= hot + 1e-12, `monotone at ${i}`);
    ({ e, title, hot } = t); k = t.pose.k;
  }
  assert.deepEqual(approachTarget(0.37), approachTarget(0.37), 'reversible: same state however it is reached');
  assert.deepEqual(approachTarget(0).pose, POSES.wide);
  assert.ok(Math.abs(approachTarget(APPROACH.camEnd).pose.k - POSES.mix.k) < 1e-9);
});

test('cafe lab: the mixer box changes continuously from the room to the close-up (no screen-space jump)', () => {
  const [vw, vh] = [1366, 768];
  const close = closeupBox(vw, vh);
  let prev = null;
  for (let i = 0; i <= 200; i++) {
    const t = approachTarget(i / 200);
    const wt = worldTransform(vw, vh, t.pose);
    const box = lerpBox(mixerRoomScreenBox(wt), close, t.e);
    if (prev) for (const key of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(box[key] - prev[key]) < 0.06 * vw, `${key} step at ${i}`);
    prev = box;
  }
  assert.ok(Math.abs(prev.w - close.w) < 1e-6 && Math.abs(prev.x - close.x) < 1e-6);
});

test('cafe lab: view states and scroll progress', () => {
  assert.equal(scrollView(0), 'wide');
  assert.equal(scrollView(0.4), 'approach');
  assert.equal(scrollView(1), 'mixing');
  assert.equal(sectionProgress(100, 2000, 800), 0);
  assert.equal(sectionProgress(-600, 2000, 800), 0.5);
  assert.equal(sectionProgress(-5000, 2000, 800), 1);
});

test('cafe lab: damping is frame-rate independent and converges', () => {
  const a = damp(damp(0, 1, 16, 100), 1, 16, 100);
  const b = damp(0, 1, 32, 100);
  assert.ok(Math.abs(a - b) < 1e-9);
  let v = 0; for (let i = 0; i < 200; i++) v = damp(v, 1, 16, 100);
  assert.ok(Math.abs(v - 1) < 1e-6);
});

test('cafe lab: sizes cover non-16:9 viewports', () => {
  for (const [vw, vh] of SIZES) { const c = coverSize(vw, vh); assert.ok(c.w >= vw - 1e-9 && c.h >= vh - 1e-9); }
});
