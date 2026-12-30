// A way over open ground goes round what stands on it (math/plane/way-round.js), and whoever goes to a seat behind a table goes round the table (foot-net.js, `cross`).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { wayRound } from '../math/plane/way-round.js';
import { createFootLayer } from '../motion/towns/foot-net.js';
import { footWay } from '../motion/towns/pavement-ways.js';

const TABLE = [{ x: -0.6, z: 0, r: 0.5 }, { x: 0, z: 0, r: 0.5 }, { x: 0.6, z: 0, r: 0.5 }]; // prettier-ignore

// how near a way comes to what stands there, metres outside it
const nearest = (points, rounds) =>
  Math.min(
    ...points.slice(1).flatMap(([bx, bz], i) => {
      const [ax, az] = points[i];
      return Array.from({ length: 41 }, (_, k) => [ax + ((bx - ax) * k) / 40, az + ((bz - az) * k) / 40]).flatMap(([x, z]) =>
        rounds.map(round => Math.hypot(round.x - x, round.z - z) - round.r),
      );
    }),
  );

test('straight on where nothing is between', () => {
  assert.deepEqual(wayRound([3, 2], [3, -2], TABLE), [[3, -2]]);
  assert.deepEqual(wayRound([0, 2], [0, -2], []), [[0, -2]]);
});

test('round a table by its nearer end, and not much longer than it has to be', () => {
  const way = [[0.4, 2], ...wayRound([0.4, 2], [0.4, -2], TABLE)];
  assert.deepEqual(way.at(-1), [0.4, -2]);
  assert.ok(nearest(way, TABLE) > -1e-6, `it goes ${-nearest(way, TABLE)} m into the table`);
  assert.ok(
    way.slice(1, -1).every(([x]) => x > 0.9),
    'about the nearer end',
  );
  const long = way.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - way[i][0], z - way[i][1]), 0);
  assert.ok(long < 4.8, `${long.toFixed(2)} m for 4 m straight on`);
});

test('from a place within something it goes out, and where the ground is shut straight on as before', () => {
  assert.deepEqual(wayRound([0, 0.3], [0, -2], TABLE).at(-1), [0, -2]);
  assert.deepEqual(
    wayRound([0, 2], [0, -2], TABLE, () => false),
    [[0, -2]],
  );
  // a wall on the nearer side sends one round the other
  const way = wayRound([0.4, 2], [0.4, -2], TABLE, (a, b) => Math.max(a[0], b[0]) < 0.9);
  assert.ok(way.length > 1 && way.slice(0, -1).every(([x]) => x < 0.9));
});

test('a way on foot is led round what stands between the lane and a seat', () => {
  const { put, cross } = createFootLayer({ heightAt: () => 0, blocks: TABLE }),
    way = footWay();
  put(way, 0, 2);
  cross(way, 0, -1.2);
  const points = way.x.map((x, i) => [x, way.z[i]]);
  assert.deepEqual(points.at(-1), [0, -1.2]);
  assert.ok(nearest(points, TABLE) > -1e-6);
});

test('a goal that is shut in is given up after a few places, not after every line there is', () => {
  const stands = Array.from({ length: 60 }, (_, i) => ({ x: (i % 10) * 2 - 9, z: Math.floor(i / 10) * 2 - 5, r: 0.5 })),
    isWithin = ([x, z]) => Math.hypot(x - 1, z - 9) < 1.5; // walls about the goal
  let asked = 0;
  const way = wayRound([-9, -8], [1, 9], stands, (a, b) => {
    asked++;
    return isWithin(a) === isWithin(b);
  });
  assert.deepEqual(way, [[1, 9]]);
  assert.ok(asked < 1500, `${asked} lines were asked for`);
});
