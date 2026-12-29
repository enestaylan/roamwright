// What hangs on lines over a street, where it is hung from, and the light it throws.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildGarland, garlandGlows, spansAcross, zigzagOver } from '../geometry/towns/street-garlands.js';
import { ringOfFloods, rowOfFloods } from '../rendering/light/flood-light.js';

const SPAN = { from: [0, 5, 0], to: [8, 5, 0] };
const built = more => {
  const faces = new CityFaces();
  buildGarland(faces, { ...SPAN, ...more });
  return faces.parts();
};
const heights = ({ position }) => position.filter((_, i) => i % 3 === 1);

test('a line sags between its ends and carries bulbs, lanterns, pennants or nothing', () => {
  const bare = built({ hangs: 'none' });
  for (const hangs of ['bulbs', 'lanterns', 'pennants']) assert.ok(built({ hangs }).faces > bare.faces);
  assert.ok(Math.abs(Math.min(...heights(built({ hangs: 'none', sag: 1 }))) - 4) < 0.1);
  assert.ok(Math.abs(Math.min(...heights(built({ hangs: 'none', posts: 1 }))) - 4) < 0.01);
  assert.throws(() => built({ hangs: 'shoes' }), /Unknown thing on a line/);
});

test('bulbs and lanterns light the ground, pennants and wires do not', () => {
  assert.equal(garlandGlows(SPAN, () => 0).length, 2);
  assert.deepEqual(
    garlandGlows({ ...SPAN, hangs: 'pennants' }, () => 0),
    [],
  );
});

test('spans go from wall to wall where houses stand on both sides', () => {
  const street = { line: [[0, 0], [40, 0]], isHouse: (x, z) => z > 3 || (z < -4 && x < 25), heightAt: x => x / 10, every: 10, up: 5 }, // prettier-ignore
    spans = spansAcross(street);
  assert.equal(spans.length, 3);
  for (const { from, to } of spans) {
    assert.ok(Math.abs(from[2] - 3) < 0.2 && Math.abs(to[2] + 4) < 0.2);
    assert.ok(Math.abs(from[1] - from[0] / 10 - 5) < 1e-9);
  }
  const [first, second] = spansAcross({ ...street, skew: 4 });
  assert.ok(first.to[0] - first.from[0] > 3.9 && first.from[2] * second.from[2] < 0);
});

test('floodlights stand round a thing or along it and look up at it', () => {
  const ring = ringOfFloods({ x: 5, z: 0, away: 10, count: 4, up: 20, heightAt: x => x });
  assert.equal(ring.length, 4);
  for (const { at, to } of ring) {
    assert.ok(Math.abs(Math.hypot(at[0] - 5, at[2]) - 10) < 1e-9 && Math.abs(at[1] - at[0] - 0.3) < 1e-9);
    assert.ok(to[1] > at[1] && to[0] === 5);
  }
  assert.deepEqual(
    rowOfFloods({ from: [0, 0, 0], to: [6, 0, 0], count: 3, aim: [0, 9, -4] }).map(({ at }) => at[0]),
    [0, 3, 6],
  );
});

test('a zigzag goes from post to post along both sides of a place and ends where it does', () => {
  const lines = zigzagOver({ line: [[10, 0], [10, 30]], wide: 6, y: 2, up: 3, more: { hangs: 'lanterns' } }); // prettier-ignore
  assert.equal(lines.length, 6);
  lines.forEach(({ from, to, hangs, posts }, i) => {
    assert.deepEqual([hangs, posts, from[1]], ['lanterns', 3, 5]);
    assert.ok(Math.abs(Math.abs(from[0] - 10) - 3) < 1e-9 && Math.abs(from[0] + to[0] - 20) < 1e-9);
    if (i) assert.deepEqual(from, lines[i - 1].to);
  });
  assert.ok(Math.abs(lines.at(-1).to[2] - 30) < 1e-9);
});
