// Data told once for many: a battle line and its orders, places round an arc, and a column of fliers set down in a street.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placesOnArc } from '../math/plane/arc-places.js';
import { sidedWay } from '../math/plane/sided-way.js';
import { columnWays, dismounts } from '../motion/animals/column-landing.js';
import { createCompanyFlight } from '../motion/animals/company-flight.js';
import { ordersInTurn, troopsInLine, troopsLike } from '../motion/troops/troop-rows.js';
import { vaneInWind } from '../motion/weather/vane-turn.js';

test('a line of troops, its orders in turn, and the same troops in another scene', () => {
  const lanes = [-8, 0, 8],
    line = troopsInLine('wedge', lanes, { x: -60, faceX: 300, standard: 1, like: { n: 36 } });
  assert.deepEqual(line.wedge2, { n: 36, at: [-60, 0], face: [300, 0], standard: true });
  const orders = ordersInTurn({
    set: 'field',
    troop: 'wedge',
    lanes,
    at: 1,
    apart: 0.5,
    inTurn: 2,
    x: 4,
    seconds: 3,
    faceX: 300,
    more: [0.6],
  });
  assert.deepEqual(orders[0], [1, 'cue', 'field', 'go', 'wedge1', 4, -8, 3, 300, -8, 0.6]);
  assert.deepEqual(orders.map(([at]) => at), [1, 1.5, 1]); // prettier-ignore
  assert.deepEqual(ordersInTurn({ set: 'f', troop: 'w', lanes, only: [2], at: 0, apart: 1, x: 0, seconds: 1, faceX: 1, spread: 2 }), [
    [2, 'cue', 'f', 'go', 'w3', 0, 16, 1, 1, 16],
  ]);
  const moved = troopsLike(line, { hide: true }, [0, -10]);
  assert.deepEqual([moved.wedge1.at, moved.wedge1.hide, line.wedge1.at], [[-60, -18], true, [-60, -8]]);
});

test('places stand at even distances round an arc', () => {
  const [first, , , last] = placesOnArc({ count: 4, radius: 2, from: 0, to: Math.PI, middle: [10, 0] });
  assert.ok(Math.abs(first[0] - last[0]) > 3 && Math.abs(first[1] - last[1]) < 1e-9);
  assert.equal(placesOnArc({ count: 6, radius: 1 }).length, 6);
});

test('a column of fliers settles pair behind pair, and its riders stand clear of them', () => {
  const street = sidedWay([[0, 0], [0, 200]], [0, 0]), // prettier-ignore
    told = { count: 8, lane: 2.5, skim: 18, route: [[0, -300, 14], [0, -20, 9]] }, // prettier-ignore
    ways = columnWays({ ...told, rows: [{ street, pairs: 2, first: 30, gap: 7, farFirst: true }, { street, first: 60, gap: 7 }] }), // prettier-ignore
    ends = ways.map(points => points.at(-1));
  assert.ok(ends.every(([, height]) => height === 0.45));
  assert.deepEqual(ends.map(([, , along]) => along), [37, 40.5, 30, 33.5, 60, 63.5, 67, 70.5]); // prettier-ignore
  const flight = createCompanyFlight({ ways: ways.map((points, i) => ({ points, start: (i >> 1) * 0.3 })), out: [[0, 40, 40], [0, 34, 400]] }), // prettier-ignore
    down = dismounts(flight, { count: 8, dismount: 0.7 });
  for (const [i, { t, p }] of down.entries()) {
    const mount = flight.poseAt(i, t - 0.01, {});
    assert.ok(Math.abs(Math.hypot(p[0] - mount.x, p[1] - mount.z) - Math.hypot(2.1, 0.08)) < 1e-6);
  }
});

test('a vane eases round to the wind the shorter way', () => {
  const vane = { rotation: { y: 0 } },
    turn = vaneInWind(vane, { tremble: 0 });
  for (let i = 0; i < 600; i++) turn({ x: -1, y: 0 }, i / 60, 1 / 60);
  assert.ok(Math.abs(vane.rotation.y + Math.PI / 2) < 1e-3);
});
