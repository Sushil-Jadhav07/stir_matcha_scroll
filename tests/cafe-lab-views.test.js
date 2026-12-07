import test from 'node:test';
import assert from 'node:assert/strict';
import { DURATION_MS, createTimer, elapsedAt, pauseTimer, restartTimer, resumeTimer, secondsLeft, startTimer, tickTimer } from '../src/experiments/cafe-lab/timer.js';
import { MENU_FRAME, SEAT_DRINK, coverBox, coverRect } from '../src/experiments/cafe-lab/layout.js';

test('quiet minute counts from timestamps, not ticks', () => {
  const t = startTimer(createTimer(), 1000);
  assert.equal(secondsLeft(t, 1000), 60);
  assert.equal(secondsLeft(t, 31_000), 30); // a throttled/hidden tab that never ticked is still right
});

test('pause holds, resume continues, completion clamps, restart resets', () => {
  let t = pauseTimer(startTimer(createTimer(), 0), 10_000);
  assert.equal(secondsLeft(t, 999_999), 50);
  t = resumeTimer(t, 100_000);
  assert.equal(secondsLeft(t, 120_000), 30);
  t = tickTimer(t, 200_000);
  assert.equal(t.status, 'done');
  assert.equal(elapsedAt(t, 300_000), DURATION_MS);
  assert.equal(secondsLeft(restartTimer(t, 5), 5), 60);
});

test('illegal transitions are ignored', () => {
  const idle = createTimer();
  assert.equal(pauseTimer(idle, 1), idle);
  assert.equal(resumeTimer(idle, 1), idle);
  const running = startTimer(idle, 1);
  assert.equal(startTimer(running, 500), running);
});

test('cover mapping matches the CSS cover rule and clamps inside the viewport', () => {
  const c = coverBox(1672, 941);
  assert.deepEqual([c.s, c.left, c.top], [1, 0, 0]);
  const r = coverRect(900, 900, MENU_FRAME, 0.5, 0.5, { left: 8, right: 8, top: 70, bottom: 10 });
  assert.ok(r.x >= 8 && r.x + r.w <= 892 && r.y >= 70 && r.y + r.h <= 890);
});

test('the seat drink stands on the tabletop at 16:9', () => {
  const r = coverRect(1672, 941, SEAT_DRINK);
  const base = r.y + r.h * (882 / 960);
  assert.ok(Math.abs(base - 838) < 0.5);
  assert.ok(Math.abs(r.x + r.w / 2 - 632) < 0.5);
});
