import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { featherFlag } from '../geometry/props/feather-flag.js';

test('a feather flag is as tall and as broad as told at every detail, and its cloth hangs clear of the ground', () => {
  for (const detail of [0, 1, 2]) {
    const into = new GB(),
      { top } = featherFlag(into, { high: 3, wide: 0.8, low: 0.9, foot: 0, detail }),
      { position } = into.parts(false),
      of = axis => position.filter((_, i) => i % 3 === axis),
      high = Math.max(...of(1));
    assert.ok(position.every(Number.isFinite));
    assert.ok(Math.abs(high - 3) < 0.04, `${high} m`);
    assert.ok(Math.max(...of(0)) < 0.83 && Math.max(...of(0)) > 0.75);
    for (let i = 0; i < position.length; i += 3) if (position[i] > 0.05) assert.ok(position[i + 1] > 0.88);
    assert.ok(Math.abs(top.at.elements[12] - 0.8) < 1e-6);
  }
});
