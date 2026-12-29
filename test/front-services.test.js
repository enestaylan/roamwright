/** Drainpipes, cooling boxes and what stands on the roof of a house of today. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { serviceRows } from '../geometry/premises/front-services.js';
import { roundSlopes } from '../geometry/premises/sloped-roof.js';

const plan = more => ({
    ...{ name: 'house', outline: [[0, 0], [0, 14], [40, 14], [40, 0]] }, // prettier-ignore
    storeys: [3.4, 3.4, 3.4].map((height, i) => ({ height, rooms: { name: `hall${i}`, ...(!i && { doors: [{ at: [9, 0], wide: 2 }] }) } })),
    ...more,
  }),
  told = { pipes: 9, boxes: 1, units: 2, hoods: 3 },
  of = (rows, thing) => rows.filter(row => row.thing === thing);

test('every pipe and box is on the outside of a wall and before no window and no door', () => {
  const building = readBuilding(plan()),
    rows = serviceRows(building, told);
  assert.ok(of(rows, 'drainpipe').length >= 8 && of(rows, 'coolingBox').length > 10);
  for (const row of [...of(rows, 'drainpipe'), ...of(rows, 'coolingBox')]) {
    const [[x, z, yaw]] = row.places,
      [out, over] = [x + Math.sin(yaw), z + Math.cos(yaw)],
      low = row.y,
      high = row.y + (row.high ?? 0.56);
    assert.ok(out < 0 || out > 40 || over < 0 || over > 14, `${row.thing} at ${x}, ${z} looks into the house`);
    for (const { from, to, holes } of building.fronts) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
        u = (x - from[0]) * ax + (z - from[1]) * az;
      if (Math.abs((x - from[0]) * az - (z - from[1]) * ax) > 0.01) continue;
      assert.ok(!holes.some(hole => u > hole.u0 && u < hole.u1 && high > hole.v0 && low < hole.v1), `${row.thing} before a window`);
    }
  }
});

test('a flat roof has its units well within the edge, a pitched one none, and a wall told bare keeps nothing', () => {
  const rows = serviceRows(readBuilding(plan()), told);
  assert.deepEqual([of(rows, 'roofUnit')[0].places.length, of(rows, 'ventHood')[0].places.length], [2, 3]);
  for (const [x, z] of of(rows, 'roofUnit')[0].places) assert.ok(x > 2 && x < 38 && z > 2 && z < 12);
  assert.equal(of(serviceRows(readBuilding(plan({ roof: { kind: 'pitched', slope: 0.3, eave: 0.6 } })), told), 'roofUnit').length, 0);
  const left = serviceRows(readBuilding(plan()), { ...told, bare: [[20, 0]] });
  assert.ok(left.filter(row => row.y < 10).every(({ places: [[, z]] }) => z > 0.01));
});

test('under a roof told slope by slope the pipes reach no eave of their own, and every number of them is one', () => {
  const eaves = [[-1, -1], [-1, 15], [41, 15], [41, -1]], // prettier-ignore
    roof = { kind: 'sloped', slopes: roundSlopes({ top: 15, low: 10, eaves }), surface: 'pantiles', colour: 0xb4694a },
    pipes = of(serviceRows(readBuilding(plan({ roof })), told), 'drainpipe');
  assert.ok(pipes.length);
  for (const { high, reach } of pipes) assert.ok(high > 0 && reach === 0, `${high} high, reaching ${reach}`);
});

test('a house has them by a word of what stands around it, the same each time', () => {
  const building = readBuilding(plan()),
    [one, two] = [0, 1].map(() => layAround(building, { things: [{ thing: 'doormat', places: [[9, -1]] }], services: told }).things);
  assert.deepEqual(one, two);
  assert.ok(one[0].thing === 'doormat' && one.length > 20);
});
