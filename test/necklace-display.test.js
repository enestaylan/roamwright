import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { necklaceDisplay } from '../geometry/props/necklace-display.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

test('a necklace stand fits even a shelf too short for a second stand', () => {
  const into = new GeometryBuilder();
  const { tops } = necklaceDisplay(into, { wide: 0.18, deep: 0.095, high: 0.19 });
  assert.equal(tops.length, 1);
  assert.ok(into.count > 0);
  for (let i = 0; i < into.count; i += 3) {
    const [x, y, z] = into.positions.subarray(i, i + 3);
    assert.ok(Math.abs(x) < 0.09 && Math.abs(z) < 0.0475 && y >= 0 && y < 0.19);
  }
});

test('necklace stands sit on the counter, stop under the glass and retain their places at distance', () => {
  for (const [wide, high, deep] of [
    [0.48, 0.72, 0.24],
    [1.6, 0.88, 0.64],
    [3.1, 1.04, 0.85],
  ]) {
    let near;
    for (const detail of [0, 2]) {
      const into = Object.fromEntries(['wood', 'clear', 'cloth', 'polished'].map(key => [key, new GeometryBuilder()]));
      const made = buildThing(into, 'jewelCounter', { wide, high, deep, detail });
      const tops = made.display.tops.map(joint => joint.at.elements.slice(12, 15));
      assert.equal(tops.length, Math.round((wide - 0.06) / 0.29));
      if (near) assert.deepEqual(tops, near);
      near = tops;
      for (const [key, builder] of Object.entries(into)) {
        assert.ok(builder.count > 0, key);
        let low = Infinity,
          top = -Infinity;
        for (let i = 0; i < builder.count; i += 3) {
          const [x, y, z] = builder.positions.subarray(i, i + 3);
          assert.ok(Math.abs(x) <= wide / 2 + 0.021 && Math.abs(z) <= deep / 2 + 0.021, key);
          low = Math.min(low, y);
          top = Math.max(top, y);
        }
        if (key === 'wood') assert.ok(low === 0 && Math.abs(top - high) < 1e-5);
        else {
          assert.ok(low >= high - 1e-5 && top <= high + 0.481, key);
          if (key === 'cloth') assert.ok(Math.abs(low - high) < 1e-5 && top < high + 0.46);
        }
      }
    }
  }
});
