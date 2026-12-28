import assert from 'node:assert/strict';
import test from 'node:test';
import { SHORE_STEPS, openShore } from '../geometry/land/open-shore.js';
import { crownRoosts } from '../geometry/plants/crown-roosts.js';
import { mulberry32 } from '../math/numbers/random.js';

test('open water follows its shore, finely by the middle and coarsely far along, and goes on out of sight', () => {
  const shoreAt = x => 20 * Math.sin(x / 80),
    outline = openShore(shoreAt, { inland: 5, out: 12000 }),
    shore = outline.slice(0, -2);
  assert.deepEqual(outline.slice(-2), [
    [6000, -12000],
    [-6000, -12000],
  ]);
  for (const [x, z] of shore) assert.ok(Math.abs(z - shoreAt(x) - 5) < 1e-9);
  for (let i = 1; i < shore.length; i++) {
    const step = shore[i][0] - shore[i - 1][0],
      far = Math.max(Math.abs(shore[i][0]), Math.abs(shore[i - 1][0]));
    assert.ok(step > 0 && step <= (far <= 1000 ? 6 : far <= 4000 ? 50 : 500), `${step} m at ${far}`);
  }
  assert.deepEqual([shore[0][0], shore.at(-1)[0]], [-6000, 6000]);
  assert.equal(SHORE_STEPS.length, 2);
});

test('a small sheet of water is drawn no farther than it reaches', () => {
  const xs = openShore(() => 0, { out: 900 }).map(([x]) => x);
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [-450, 450]);
});

test('birds sit within the crown they are told, wherever the tree stands', () => {
  const tree = { x: 40, y: 3, z: -7, size: 2 },
    places = crownRoosts({ ...tree, count: 30, random: mulberry32(5) });
  assert.equal(places.length, 30);
  for (const { x, y, z, yaw } of places) {
    const away = Math.hypot(x - tree.x, z - tree.z) / tree.size,
      up = (y - tree.y) / tree.size;
    assert.ok(away >= 1.2 - 1e-9 && away <= 3.8 && up >= 4.4 && up <= 6.8, `${away} ${up}`);
    assert.ok(yaw >= 0 && yaw < Math.PI * 2);
  }
});
