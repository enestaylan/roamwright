import assert from 'node:assert/strict';
import test from 'node:test';
import plan, { around, TERRACE_TABLES } from '../examples/bilkent/buildings/marmara.js';
import { terracePeople } from '../examples/bilkent/green/life.js';
import { HANDS } from '../motion/people/pastime-places.js';
import { STANDER_SIZE } from '../motion/crowds/crowd-stander.js';

test('two people can eat across each Marmara table without either tray crossing the middle or overhanging', () => {
  const { stays, blocks, ways } = terracePeople(),
    [, , reach] = HANDS.dine.table.thing.place,
    { min, spread } = STANDER_SIZE;
  assert.equal(stays.length, TERRACE_TABLES.length);
  assert.ok(!around.things.some(row => row.thing === 'mealTray'));
  for (const [i, { spots, at, by }] of stays.entries()) {
    const [top, chairs] = TERRACE_TABLES[i],
      [x, z] = top.places[0],
      diners = spots.filter(spot => (spot.at ?? at).dine);
    assert.ok(around.things.includes(top) && around.things.includes(chairs));
    assert.deepEqual([blocks[i].x, blocks[i].z], [x + plan.at[0], z + plan.at[1]]);
    assert.ok(ways.some(({ line }) => line.some(([u, v]) => u === by[0][0] && v === by[0][1])));
    assert.equal(diners.length, 2);
    for (const seat of diners) {
      const dx = seat.x - blocks[i].x,
        dz = seat.z - blocks[i].z,
        sin = Math.sin(seat.yaw),
        cos = Math.cos(seat.yaw);
      // The meal in pastime-things is 40 by 28 cm. Tea and napkins occupy the outer strips.
      for (const scale of [min, min + spread])
        for (const across of [-0.2, 0.2])
          for (const ahead of [reach - 0.14, reach + 0.14]) {
            const u = dx + scale * (across * cos + ahead * sin),
              v = dz + scale * (ahead * cos - across * sin);
            assert.ok(Math.abs(u) < Math.min(0.34, top.wide / 2) && Math.abs(v) < top.deep / 2 && v * dz > 0, `table ${i}: ${u}, ${v}`);
          }
    }
  }
});
