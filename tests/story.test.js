import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CHAPTERS, INITIAL_CHAPTER, columnsFor } from '../src/story/storyData.js';

test('four chapters with their real images; Whisked opens first', () => {
  assert.deepEqual(CHAPTERS.map((c) => c.name), ['Grown', 'Whisked', 'Blended', 'Yours']);
  assert.equal(CHAPTERS[INITIAL_CHAPTER].name, 'Whisked');
  for (const c of CHAPTERS) assert.ok(existsSync(new URL(`../public/assets/stir-story/${c.image}`, import.meta.url)), c.image);
});

test('the active column is half the row and the total never changes', () => {
  assert.deepEqual(columnsFor(1), [16, 50, 16, 18]);
  for (let i = 0; i < 4; i++) {
    assert.equal(columnsFor(i)[i], 50);
    assert.equal(columnsFor(i).reduce((a, b) => a + b), 100);
  }
});
