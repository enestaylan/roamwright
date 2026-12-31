// A pergola before a house: piers of three shafts under a post each, a deep eave that stands back at the door, joists that end in the wall.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layColonnade } from '../geometry/premises/colonnade.js';

const WALL = -3, // the wall's z, the line lies at 0
  ROW = {
    line: [[-12, 0], [0, 0], [12, 0]], // prettier-ignore
    high: 6,
    every: 6,
    pair: 1.2,
    column: { broad: 0.7 },
    beam: { high: 1.4, deep: 0.6 },
    gap: { near: [0, 0], wide: 4, columns: { kind: 'fluted', broad: 0.4, many: 2 } },
    wallAt: ([x]) => [x, WALL],
    roof: 'wall',
  },
  PERGOLA = { ...ROW, plinth: { high: 0.2, out: 0.15 }, head: { high: 2, out: 0.1 }, between: { kind: 'fluted', broad: 0.5, out: 0.2 }, post: { high: 1, broad: 0.8 }, eave: { out: 1.1, clear: 0.5 }, joists: { every: 0.6 } }; // prettier-ignore

function pointsOf(row) {
  const faces = new CityFaces();
  layColonnade(row).build(faces);
  return Array.from({ length: faces.faces * 4 }, (_, i) => [...faces.position.subarray(i * 3, i * 3 + 3)]);
}
const reachOf = (points, axis) => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))];

test('a pergola stands on plinths, broadens at its heads and carries its beam on one post to a pier', () => {
  const points = pointsOf(PERGOLA);
  assert.ok(points.flat().every(Number.isFinite));
  const pier = (low, high) => points.filter(([x, y, z]) => x > 4 && x < 8 && Math.abs(z) < 1 && y >= low && y <= high),
    breadth = (low, high) => {
      const [from, to] = reachOf(pier(low, high), 0);
      return to - from;
    };
  assert.ok(Math.abs(breadth(0, 0.2) - 2.2) < 0.01, `the plinth is ${breadth(0, 0.2)} m long`);
  assert.ok(Math.abs(breadth(2.99, 3.01) - 2.1) < 0.01, `the heads are ${breadth(2.99, 3.01)} m across`);
  assert.ok(Math.abs(breadth(5.99, 5.995) - 0.8) < 0.05 || breadth(5.9, 5.999) <= 0.81, 'one post carries the beam');
});

test('its eave reaches out before the piers, away from the wall, and stands back at the gap', () => {
  const front = pointsOf(PERGOLA).filter(([, y, z]) => y > 5.9 && z > 1);
  assert.ok(Math.abs(reachOf(front, 2)[1] - 1.1) < 0.01);
  assert.ok(Math.min(...front.map(([x]) => Math.abs(x))) > 2.45, 'nothing of it hangs over the door');
});

test('its joists run from the beam into the wall under the roof', () => {
  const at = pointsOf(PERGOLA).filter(([, y, z]) => Math.abs(z - WALL) < 1e-6 && y < 6.1);
  assert.ok(at.length > 4 * 30);
  assert.ok(Math.min(...at.map(([, y]) => y)) > 6.05, 'they hang over the underside of the beam');
});

test('without those words a colonnade is as it was, and its beam has no seam at a bend', () => {
  const bent = pointsOf({ ...ROW, gap: null, roof: null, line: [[-12, 1], [0, 0], [12, 1]] }), // prettier-ignore
    atBend = bent.filter(([x, y]) => Math.abs(x) < 1e-6 && Math.abs(y - 6.7) < 0.75);
  assert.ok(
    atBend.every(([, , z]) => Math.abs(Math.abs(z) - 0.3) < 0.03),
    'no face lies across the beam',
  );
  assert.equal(layColonnade(ROW).columns.length, 10);
});

test('one engaged shaft stands entirely in front of a return wall, without a beam or a second post', () => {
  const row = {
    line: [
      [2, 4],
      [2, 2],
    ],
    high: 7,
    column: { kind: 'fluted', engaged: true, flutes: 40, broad: 2 },
    beam: null,
  };
  const { solids, columns } = layColonnade(row);
  assert.equal(columns.length, 1);
  assert.equal(solids.length, 1);
  const points = pointsOf(row);
  assert.deepEqual(reachOf(points, 0), [2, 3]);
  assert.deepEqual(reachOf(points, 1), [0, 7]);
  assert.deepEqual(reachOf(points, 2), [2, 4]);
  assert.ok(solids[0].points.every(([x]) => x >= 2 - 1e-6));
});

test('the two edges of an engaged shaft must both end on a ridge', () => {
  assert.throws(
    () =>
      layColonnade({
        line: [
          [0, 0],
          [1, 0],
        ],
        column: { kind: 'fluted', engaged: true, flutes: 9 },
      }).build(new CityFaces()),
    /even count/,
  );
});

test('a roof that ends before the wall is tied to it by a beam behind every stand, with open sky between them', () => {
  const free = { ...PERGOLA, roof: 2 },
    low = Math.min(...pointsOf(free).map(([, , z]) => z));
  assert.ok(low > WALL + 0.8, `the roof ends before the wall (${low})`);
  const tied = pointsOf({ ...free, ties: { wide: 0.3, high: 0.4 } }).filter(([, , z]) => z < low - 0.2),
    beams = tied
      .map(([x]) => x)
      .sort((a, b) => a - b)
      .filter((x, i, all) => !i || x - all[i - 1] > 1);
  assert.ok(tied.length > 0 && tied.every(([, , z]) => Math.abs(z - WALL) < 0.05));
  assert.equal(beams.length, layColonnade(ROW).columns.filter(({ isPlain }) => !isPlain).length / 2, 'one behind every pair');
  const covered = layColonnade({ ...free, roofing: { surface: 'asphalt', colour: 0x5d5a5c } });
  assert.doesNotThrow(() => covered.build(new CityFaces()));
});
