import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { AWNING_KINDS, buildAwning } from '../geometry/towns/city-awning.js';
import { buildParasol } from '../geometry/towns/parasol.js';

const boxOf = ({ position }) => {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { low, high };
};
const awning = (lowered, form, level = 0, seed = 1) => {
  const walls = new CityFaces();
  buildAwning({ walls, dress: { awning: { colour: [0.4, 0.05, 0.05] }, wear: 0.3, seed }, level }, [0, 4], 3.4, lowered, form);
  return walls.parts();
};
const parasol = o => {
  const faces = new CityFaces();
  buildParasol(faces, { x: 0, y: 0, z: 0, ...o });
  return faces.parts();
};

test('every kind of awning comes out as far as asked and hangs over the pavement, at every level', () => {
  for (const kind of AWNING_KINDS)
    for (const level of [0, 1, 2]) {
      const parts = awning(1, { kind, out: 1.4, fall: 0.8 }, level),
        { low, high } = boxOf(parts);
      assert.ok(parts.position.every(Number.isFinite));
      assert.ok(high[2] > 1.35 && high[2] < 1.45, `${kind} comes out ${high[2]} m`);
      assert.ok(low[1] < 3.4 - 0.8 && low[1] > 2.2, `${kind} hangs down to ${low[1]} m`);
      assert.ok(low[0] > -0.1 && high[0] < 4.1);
    }
  assert.ok(boxOf(awning(0.2)).high[2] < boxOf(awning(1)).high[2]);
  assert.throws(() => awning(1, { kind: 'sail' }), /sail.*arms/);
});

test('the cloth of an awning has the pattern asked for', () => {
  const colours = pattern => {
    const { paint, kind } = awning(1, { pattern, edge: 'straight' }),
      count = {};
    for (let i = 0; i < kind.length; i += 16)
      if (kind[i] % SURFACES === 21) count[paint[i] > 150 ? 'other' : 'own'] = (count[paint[i] > 150 ? 'other' : 'own'] ?? 0) + 1;
    return count;
  };
  assert.equal(colours('plain').other, undefined);
  assert.equal(colours('striped').other, colours('striped').own);
  assert.ok(colours('edged').other < colours('edged').own);
});

test('a tent stands on a leg at each corner and has nothing in its middle', () => {
  const { position } = parasol({ sides: 4, reach: 2.1, height: 2.2, legs: true }),
    feet = new Set();
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = position.slice(i, i + 3);
    if (y < 1.5) feet.add([Math.sign(x), Math.sign(z)].join());
    if (y < 1.5) assert.ok(Math.hypot(x, z) > 1.95 && Math.hypot(x, z) < 2.17);
  }
  assert.equal(feet.size, 4);
});

test('what is lettered on a parasol lies on its hem, on every side', () => {
  const o = { sides: 4, reach: 2, height: 2.3, hem: 0.24, turn: 0.4 },
    [bare, lettered] = [parasol(o), parasol({ ...o, hemColour: [0, 0.1, 0], words: { text: 'CAFE' } })],
    written = lettered.faces - bare.faces,
    off = 2 * Math.SQRT1_2 + 0.006;
  assert.ok(written > 0 && written % 4 === 0);
  let found = 0;
  for (let i = 0; i < lettered.faces; i++) {
    const at = [0, 1, 2, 3].map(k => [...lettered.position.slice((i * 4 + k) * 3, (i * 4 + k) * 3 + 3)]),
      [cos, sin] = [Math.cos(0.4), Math.sin(0.4)];
    if (lettered.kind[i * 16] % SURFACES !== SURFACE.paint) continue;
    found++;
    for (const [x, y, z] of at) {
      assert.ok(y > 2.06 && y < 2.3);
      assert.ok(Math.abs(Math.max(Math.abs(x * cos + z * sin), Math.abs(z * cos - x * sin)) - off) < 1e-3);
    }
  }
  assert.equal(found, written);
});

test('a parasol is as wide and as high as asked, sinks together when folded, and tips over its joint', () => {
  for (const sides of [4, 6, 8]) {
    const { low, high } = boxOf(parasol({ sides, reach: 1.8, height: 2.4, rise: 0.5 }));
    assert.ok(high[0] <= 1.81 && high[0] > 1.8 * Math.cos(Math.PI / sides) - 0.01 && low[1] >= 0, `${sides} ribs: ${high}`);
    assert.ok(high[1] > 2.9 && high[1] < 3.1);
  }
  const folded = boxOf(parasol({ reach: 1.8, open: 0 }));
  assert.ok(folded.high[0] < 0.3 && folded.high[1] > 2.8);
  assert.ok(boxOf(parasol({ lean: 0.3 })).high[2] > boxOf(parasol({})).high[2] + 0.1);
  assert.ok(parasol({ isPlain: true }).faces < parasol({}).faces / 3);
});
