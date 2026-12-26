/** Small beasts that stand, dart and give way: where each is, and which way it faces. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createSkittering } from '../rendering/animals/skittering.js';

function run({ eye, ways, seconds = 20 }) {
  const seen = [],
    crowd = { begin() {}, end() {}, place: (i, x, y, z, yaw, size) => seen.push({ x, y, z, yaw, size }) },
    step = createSkittering({
      ...{ crowd, places: [{ x: 3, z: 0, size: 0.1 }], ground: x => x, eye, origin: { x: 100, z: 0 }, random: mulberry32(5), ways },
    });
  for (let frame = 0; frame < seconds * 60; frame++) step(frame / 60);
  return seen;
}
const NOBODY = { x: 1e6, z: 0 };

test('it stands and darts about its own place, on its ground', () => {
  const seen = run({ eye: NOBODY });
  assert.ok(seen.every(({ x, y, z, size }) => Math.hypot(x - 103, z) < 1.01 && Math.abs(y - (x - 100)) < 1e-9 && size === 0.1));
  const moved = seen.slice(1).filter(({ x, z }, i) => Math.hypot(x - seen[i].x, z - seen[i].z) > 1e-4).length;
  assert.ok(moved > 60 && moved < seen.length * 0.4, `${moved} of ${seen.length} frames`);
});

test('it gives way to who comes near and is back when they have gone', () => {
  const eye = { x: 103, z: 0.2 },
    seen = run({ eye });
  assert.ok(Math.min(...seen.slice(120).map(({ x, z }) => Math.hypot(x - eye.x, z - eye.z))) > 1);
  assert.ok(run({ eye, ways: { gives: 0 } }).some(({ x, z }) => Math.hypot(x - eye.x, z - eye.z) < 1));
});

test('it faces where it runs, and a crab goes sidelong the shorter way about', () => {
  const heading = (seen, i) => Math.atan2(seen[i].x - seen[i - 1].x, seen[i].z - seen[i - 1].z),
    settled = seen => {
      for (let i = seen.length - 1; i > 1; i--)
        if (Math.hypot(seen[i].x - seen[i - 1].x, seen[i].z - seen[i - 1].z) > 1e-3) return [seen[i].yaw, heading(seen, i)];
      return null;
    };
  const [yaw, way] = settled(run({ eye: NOBODY }));
  assert.ok(Math.cos(yaw - way) > 0.99);
  const [crabs, along] = settled(run({ eye: NOBODY, ways: { sidelong: true } }));
  assert.ok(Math.abs(Math.cos(crabs - along)) > 0.99);
});
