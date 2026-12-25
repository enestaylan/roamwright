import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evenEdges } from '../geometry/people/cloth-edges.js';
import { hangsAt, hangsOut } from '../geometry/people/cloth-hangs.js';

const ROUND = 48,
  STEP = 0.02, // metres between two rings
  TOP = 1.4,
  LEAN = 0.1;

// A trunk of rings from the breast down, with a belly that goes in again under it.
const bellied = y => 0.15 + 0.08 * Math.exp(-(((y - 1.15) / 0.08) ** 2));
function trunk(girth) {
  const at = [];
  for (let row = 0; row <= 25; row++)
    for (let k = 0; k < ROUND; k++) {
      const a = (k / ROUND) * Math.PI * 2,
        y = TOP - row * STEP;
      at.push(Math.sin(a) * girth(y), y, Math.cos(a) * girth(y) - 0.012);
    }
  return at;
}

test('cloth falls from the fullest of a belly and does not go in under it', () => {
  const at = trunk(bellied),
    out = hangsOut(at, () => 1, { lean: LEAN });
  for (let i = 0; i < out.length; i++) {
    const y = at[i * 3 + 1],
      far = bellied(y) + out[i];
    assert.ok(out[i] >= -1e-6, 'never into the body');
    if (y < 1.1) assert.ok(far > 0.23 - LEAN * (1.15 - y) - 0.012, `${far} m out at ${y}`);
  }
});

test('at the flanks cloth comes in under a belly sooner than before it', () => {
  const at = trunk(bellied),
    out = hangsOut(at, () => 1, { lean: LEAN, flanks: 5 * LEAN }),
    low = 20 * ROUND, // a ring well under the belly
    far = k => bellied(at[(low + k) * 3 + 1]) + out[low + k];
  assert.ok(far(0) - far(ROUND / 4) > 0.03, `${far(0)} m before, ${far(ROUND / 4)} m at the side`);
  assert.ok(Math.abs(far(ROUND / 4) - far(ROUND / 2)) < 0.01, 'and behind as at the side');
});

test('a point creased deep into the cloth is drawn out to a fold', () => {
  const at = trunk(() => 0.16),
    creased = 12 * ROUND + 12; // at the side, where an arm hung
  at[creased * 3] -= 0.03;
  const out = hangsOut(at, () => 1, { lean: LEAN });
  assert.ok(at[creased * 3] + out[creased] > 0.142, `${at[creased * 3] + out[creased]}`);
  assert.ok(out[creased + 6] < 0.001, 'and what lies whole stays');
});

test('cloth that is held at its hem goes in there, and a sleeve stays where it is', () => {
  assert.equal(hangsAt(1.45, 0.9, 0), 0);
  assert.equal(hangsAt(0.9, 0.9, 1), 0);
  assert.equal(hangsAt(0.9, 0.9, 0), 1);
  const at = trunk(bellied),
    out = hangsOut(at, i => (i % ROUND < 6 ? 0 : 1), { lean: LEAN });
  for (let i = 0; i < out.length; i += ROUND) assert.equal(out[i], 0);
});

test('an edge is evened with what lies behind it', () => {
  // a strip of cloth whose upper edge was cut in teeth
  const [wide, deep] = [30, 5],
    at = [],
    index = [];
  for (let j = 0; j < deep; j++) for (let i = 0; i < wide; i++) at.push(i * 0.01, -j * 0.01 + (j ? 0 : (i % 2) * 0.006), 0);
  for (let j = 0; j + 1 < deep; j++)
    for (let i = 0; i + 1 < wide; i++) {
      const a = j * wide + i;
      index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
  const cloth = Float64Array.from(at);
  evenEdges(cloth, { index }, 4);
  for (let i = 4; i < wide - 5; i++) assert.ok(Math.abs(cloth[i * 3 + 1] - cloth[i * 3 + 4]) < 0.0015, `a tooth at ${i}`);
});
