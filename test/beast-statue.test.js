import assert from 'node:assert/strict';
import test from 'node:test';
import { createBeastStatue } from '../rendering/animals/beast-statue.js';

const carved = options => createBeastStatue({ look: { breed: 'hound' }, height: 10, bow: 0.4, gape: 0.3, detail: 1, ...options });

test('a stone beast stands on the ground at the height asked for, whole and still', () => {
  const statue = carved({ lifted: 1 }),
    { position, normal, color, skinIndex } = statue.attributes;
  assert.equal(skinIndex, undefined, 'no bones');
  assert.ok(position.array.every(Number.isFinite) && normal.count === position.count && color.count === position.count);
  let low = Infinity,
    high = 0;
  for (let v = 0; v < position.count; v++) {
    low = Math.min(low, position.getY(v));
    high = Math.max(high, position.getY(v));
  }
  assert.ok(low >= 0 && low < 0.1 && Math.abs(high - 10) < 0.6, `from ${low} to ${high}`);
});

test('it holds up the forepaw it is told to, and keeps the other on the ground', () => {
  // the lowest point of each forefoot, ahead of the haunches
  const feet = statue => {
    const { position } = statue.attributes,
      low = [Infinity, Infinity];
    for (let v = 0; v < position.count; v++)
      if (position.getZ(v) > 1.5) {
        const side = position.getX(v) > 0 ? 1 : 0;
        low[side] = Math.min(low[side], position.getY(v));
      }
    return low;
  };
  const both = feet(carved({})),
    right = feet(carved({ lifted: 1 })),
    left = feet(carved({ lifted: -1 }));
  assert.ok(both[0] < 0.1 && both[1] < 0.1, `both down: ${both}`);
  assert.ok(right[0] < 0.1 && right[1] > 0.8, `the right up: ${right}`);
  assert.ok(left[1] < 0.1 && left[0] > 0.8, `the left up: ${left}`);
});

test('no two are alike, and one is the same each time it is carved', () => {
  const of = seed => Array.from(carved({ seed }).attributes.position.array.slice(0, 3000));
  assert.deepEqual(of(1), of(1));
  assert.notDeepEqual(of(1), of(2));
});
