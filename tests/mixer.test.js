import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPACITY_ML, EMPTY, EXAMPLE, LIMITS, STEP, setIngredient, totalMl, isReady, ticksFor, channelLabel, fruitEnabledFor, snap } from '../src/mixer/recipe.js';
import { createPour, setTarget, stepPour, settle, isSettled, isReducing, shownTotal, resetPour } from '../src/mixer/pour.js';
import { BOTTOM, TOP, Y_FULL, yForMl, levelsFor, halfWidthAt, CX } from '../src/mixer/glass.js';

test('recipe: starts empty and the example recipe fills exactly 250 ml', () => {
  assert.deepEqual(EMPTY, { matcha: 0, milk: 0, fruit: 0 });
  assert.equal(totalMl(EXAMPLE), 250);
  assert.equal(CAPACITY_ML, 250);
  assert.deepEqual(LIMITS, { matcha: 80, milk: 250, fruit: 80 });
  assert.equal(STEP, 5);
});

test('recipe: each knob sets an absolute target, snapped to 5 ml and clamped to its own maximum', () => {
  assert.equal(setIngredient(EMPTY, 'matcha', 47).recipe.matcha, 45);
  assert.equal(setIngredient(EMPTY, 'matcha', 500).recipe.matcha, 80);
  assert.equal(setIngredient(EMPTY, 'fruit', 120).recipe.fruit, 80);
  assert.equal(setIngredient(EMPTY, 'milk', 999).recipe.milk, 250);
  assert.equal(setIngredient(EMPTY, 'milk', -20).recipe.milk, 0);
  assert.equal(snap('abc'), 0);
});

test('recipe: capacity clamps the raised channel only, never silently changes the others, and lowering frees room', () => {
  let r = { matcha: 40, milk: 180, fruit: 0 };
  const up = setIngredient(r, 'fruit', 60);
  assert.equal(up.recipe.fruit, 30); assert.ok(up.clamped);
  assert.equal(up.recipe.matcha, 40); assert.equal(up.recipe.milk, 180);
  assert.equal(totalMl(up.recipe), 250);
  r = setIngredient(up.recipe, 'milk', 120).recipe;
  assert.equal(r.milk, 120); assert.equal(totalMl(r), 190);
  assert.equal(setIngredient(r, 'fruit', 80).recipe.fruit, 80, 'room freed by lowering milk');
  for (let i = 0; i < 2000; i++) {
    const k = ['matcha', 'milk', 'fruit'][i % 3];
    r = setIngredient(r, k, (i * 37) % 300).recipe;
    assert.ok(totalMl(r) <= 250);
  }
});

test('recipe: Classic disables fruit; Vanilla calls the third channel "Vanilla base"', () => {
  assert.equal(setIngredient(EMPTY, 'fruit', 30, { fruitEnabled: false }).recipe.fruit, 0);
  assert.equal(fruitEnabledFor('classic'), false);
  assert.ok(['strawberry', 'mango', 'vanilla', 'blueberry'].every(fruitEnabledFor));
  assert.equal(channelLabel('fruit', 'vanilla'), 'Vanilla base');
  assert.equal(channelLabel('fruit', 'mango'), 'Fruit');
  assert.deepEqual(ticksFor('matcha'), [0, 20, 40, 60, 80]);
  assert.deepEqual(ticksFor('milk'), [0, 50, 100, 150, 200, 250]);
});

test('recipe: Save needs 250 ml, positive milk and matcha, and the glass caught up with the targets', () => {
  assert.ok(isReady(EXAMPLE, EXAMPLE));
  assert.ok(!isReady({ matcha: 0, milk: 250, fruit: 0 }, { matcha: 0, milk: 250, fruit: 0 }));
  assert.ok(!isReady({ matcha: 40, milk: 170, fruit: 30 }, { matcha: 40, milk: 170, fruit: 30 }));
  assert.ok(!isReady(EXAMPLE, { matcha: 40, milk: 120, fruit: 30 }), 'still pouring');
});

test('pour: raising a channel pours only that channel and converges exactly on the target', () => {
  let s = setTarget(createPour(), 'milk', 120);
  for (let i = 0; i < 20; i++) s = stepPour(s, 0.016);
  assert.ok(s.shown.milk > 0 && s.shown.milk < 120);
  assert.equal(s.shown.matcha, 0); assert.equal(s.shown.fruit, 0);
  assert.equal(s.active, 'milk');
  s = settle(s);
  assert.equal(s.shown.milk, 120);
  assert.equal(s.active, null);
  assert.ok(isSettled(s));
});

test('pour: a knob that stays high does not keep filling the glass', () => {
  let s = settle(setTarget(createPour(), 'matcha', 60));
  const before = s.shown.matcha;
  for (let i = 0; i < 600; i++) s = stepPour(s, 0.016);
  assert.equal(s.shown.matcha, before);
  assert.equal(s.active, null);
  assert.equal(s.env, 0);
});

test('pour: the shown amount never overshoots the target', () => {
  let s = setTarget(createPour(), 'matcha', 35);
  for (let i = 0; i < 400; i++) { s = stepPour(s, 0.016); assert.ok(s.shown.matcha <= 35 + 1e-9); }
});

test('pour: lowering a channel reduces smoothly with no stream, then frees capacity', () => {
  let s = settle(setTarget(createPour(), 'milk', 200));
  s = setTarget(s, 'milk', 100);
  assert.ok(isReducing(s));
  let steps = 0;
  while (isReducing(s) && steps++ < 500) {
    const prev = s.shown.milk;
    s = stepPour(s, 0.016);
    assert.equal(s.active, null, 'no pouring while reducing');
    assert.ok(s.shown.milk <= prev);
  }
  assert.equal(s.shown.milk, 100);
});

test('pour: reductions take priority and additions are served one at a time; total never exceeds 250', () => {
  let s = settle(setTarget(setTarget(createPour(), 'milk', 180), 'matcha', 40));
  s = setTarget(s, 'milk', 120);
  s = setTarget(s, 'fruit', 50);
  s = setTarget(s, 'matcha', 80);
  let sawBoth = false;
  for (let i = 0; i < 4000 && !isSettled(s); i++) {
    const before = s.shown;
    s = stepPour(s, 0.016);
    assert.ok(shownTotal(s) <= 250 + 1e-9, 'capacity');
    if (isReducing(before ? { ...s, shown: before } : s)) assert.equal(s.active, null, 'reduction first');
    const moved = ['matcha', 'milk', 'fruit'].filter((k) => s.shown[k] > before[k] + 1e-12);
    assert.ok(moved.length <= 1, 'one channel at a time');
    if (moved.length) sawBoth = true;
  }
  assert.ok(sawBoth);
  assert.deepEqual(s.shown, s.target);
});

test('pour: rapid direction reversals reconcile to the latest target without queued work', () => {
  let s = createPour();
  const seq = [60, 10, 80, 25, 70, 0, 45];
  for (let i = 0; i < seq.length; i++) {
    s = setTarget(s, 'matcha', seq[i]);
    for (let j = 0; j < 3; j++) s = stepPour(s, 0.016);
    assert.ok(shownTotal(s) <= 250);
  }
  s = settle(s);
  assert.equal(s.shown.matcha, 45);
});

test('pour: reset returns everything to zero immediately, even midway through a pour', () => {
  let s = setTarget(createPour(), 'milk', 200);
  for (let i = 0; i < 25; i++) s = stepPour(s, 0.016);
  assert.ok(s.shown.milk > 0);
  s = resetPour();
  assert.deepEqual(s.shown, EMPTY); assert.deepEqual(s.target, EMPTY); assert.equal(s.active, null); assert.equal(s.env, 0);
});

test('pour: a very long frame cannot make the glass jump', () => {
  const s = stepPour(setTarget(createPour(), 'milk', 250), 5);
  assert.ok(s.shown.milk <= 7.1);
});

test('glass: volume maps to height through the radius profile, monotonically, with headroom below the rim', () => {
  assert.equal(yForMl(0), BOTTOM);
  assert.ok(Math.abs(yForMl(250) - Y_FULL) < 6, `full at ${yForMl(250)}`);
  assert.ok(Y_FULL > TOP + 60, 'headroom below the rim');
  let prev = Infinity;
  for (let ml = 0; ml <= 250; ml += 5) { const y = yForMl(ml); assert.ok(y <= prev + 1e-9); prev = y; }
  // not linear: the narrow waist makes the second 125 ml rise through less height than a linear mapping would imply
  const linear = (ml) => BOTTOM - (ml / 250) * (BOTTOM - Y_FULL);
  assert.ok(Math.abs(yForMl(125) - linear(125)) > 3);
  assert.ok(halfWidthAt(600) < halfWidthAt(460) && halfWidthAt(600) < halfWidthAt(820), 'pinched waist');
  assert.ok(Math.abs(CX - 632) < 4);
});

test('glass: levels stack fruit, milk, matcha from the base and collapse when an ingredient is absent', () => {
  const full = levelsFor({ matcha: 40, milk: 180, fruit: 30 });
  assert.ok(full.l1 < BOTTOM && full.l2 < full.l1 && full.top < full.l2);
  const noMatcha = levelsFor({ matcha: 0, milk: 180, fruit: 30 });
  assert.equal(noMatcha.top, noMatcha.l2, 'no matcha: no green layer');
  const noMilk = levelsFor({ matcha: 40, milk: 0, fruit: 30 });
  assert.equal(noMilk.l2, noMilk.l1, 'no milk: no ivory body');
  const noFruit = levelsFor({ matcha: 40, milk: 180, fruit: 0 });
  assert.equal(noFruit.l1, BOTTOM, 'no fruit: no fruit layer');
  assert.equal(levelsFor(EMPTY).total, 0);
});

import { FLAVOUR_COLORS, fruitHex, hexToRgb01 } from '../src/mixer/flavourColors.js';
test('one flavour colour map drives the strip, stream, base liquid and pills', () => {
  assert.deepEqual(Object.keys(FLAVOUR_COLORS), ['classic', 'strawberry', 'mango', 'vanilla', 'blueberry']);
  assert.equal(fruitHex('strawberry'), '#d9697d');
  assert.equal(fruitHex('mango'), '#e8ad34');
  assert.equal(fruitHex('blueberry'), '#78548a');
  assert.equal(fruitHex('vanilla'), '#dfcba1');
  assert.equal(fruitHex('classic'), '#eee3ca');
  assert.equal(fruitHex('nonsense'), '#eee3ca', 'unknown flavour falls back to the neutral colour');
  const [r, g, b] = hexToRgb01('#e8ad34');
  assert.ok(Math.abs(r - 232 / 255) < 1e-9 && Math.abs(g - 173 / 255) < 1e-9 && Math.abs(b - 52 / 255) < 1e-9);
});
