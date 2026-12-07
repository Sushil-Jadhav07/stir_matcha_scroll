import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import frames from '../src/frames.json' with { type: 'json' };
import { frameIndex, PREP_END, cover, FRAME_W, FRAME_H } from '../src/motion.js';
import { FLAVOURS, BOUNDS } from '../src/studio/data.js';

const pub = (p) => path.join(process.cwd(), 'public', p);

test('frame manifest: all 269 supplied frames, explicit, numerically ordered, zero padded, present on disk', () => {
  assert.equal(frames.length, 269);
  frames.forEach((f, i) => {
    assert.equal(f, `assets/cloud-glass/frames/ezgif-frame-${String(i + 1).padStart(3, '0')}.jpg`);
    assert.ok(fs.existsSync(pub(f)), f);
  });
  assert.equal(fs.readdirSync(pub('assets/cloud-glass/frames')).length, 269);
});

test('scroll maps progress to round(progress*268) over the preparation range and holds the last frame', () => {
  assert.equal(frameIndex(0, frames.length), 0);
  assert.equal(frameIndex(PREP_END, frames.length), 268);
  assert.equal(frameIndex(PREP_END + 0.1, frames.length), 268);
  for (let i = 0; i <= 100; i++) { const p = (i / 100) * PREP_END; assert.equal(frameIndex(p, 269), Math.round((p / PREP_END) * 268)); }
  let prev = -1;
  for (let i = 0; i <= 200; i++) { const f = frameIndex((i / 200) * PREP_END, 269); assert.ok(f >= prev); prev = f; }
});

test('the 16:9 frame is never stretched, on desktop or phone', () => {
  for (const [w, h, mobile] of [[1920, 1080, false], [1366, 768, false], [2560, 1080, false], [390, 523, true], [768, 600, false]]) {
    const r = cover(w, h, FRAME_W, FRAME_H, mobile);
    assert.ok(Math.abs(r.w / r.h - 16 / 9) < 1e-9, `${w}x${h}`);
    assert.ok(r.w >= w - 1e-6 && r.h >= h - 1e-6, 'covers the stage');
  }
  // phones keep the complete glass (frame x 1030..1656) inside the band
  const r = cover(390, 523, FRAME_W, FRAME_H, true);
  const s = r.w / FRAME_W;
  assert.ok(r.x + 1030 * s >= 0 && r.x + 1656 * s <= 390, 'whole glass visible on a 390px phone');
});

test('no active reference to the old plastic-cup imagery', () => {
  const banned = ['stir-cup-transparent', 'assets/frames/', 'flavour-studio/cups', 'flavour-studio/thumbnails', 'final-scene', 'poster.webp', 'dome lid', 'original-film'];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = [...walk('src'), 'index.html'].filter((f) => !f.includes('plastic-legacy'));
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    for (const b of banned) assert.ok(!text.includes(b), `${f} still mentions ${b}`);
  }
});

test('every runtime Cloud Glass asset exists, is WebP with alpha-sized bounds, and every flavour uses its own glass', () => {
  const seen = new Set();
  for (const f of FLAVOURS) {
    for (const p of [f.cupSrc, f.thumbnail, ...f.decos.map((d) => `assets/cloud-glass/${d.asset}.webp`)]) assert.ok(fs.existsSync(pub(p)), p);
    assert.ok(!seen.has(f.cupSrc)); seen.add(f.cupSrc);
    const [cw, ch] = BOUNDS[f.cup];
    assert.equal(cw, ch, 'glass canvases are square');
  }
  // the six-still placeholder is not wired in
  assert.ok(!fs.readFileSync('src/App.jsx', 'utf8').includes('preparation/0'));
});
