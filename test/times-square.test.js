import assert from 'node:assert/strict';
import test from 'node:test';
import { screens } from '../examples/times-square/signs.js';
import { things } from '../examples/times-square/crowd.js';
import { pointSegmentDistance } from '../math/light/sight-rays.js';

test('the café chairs and their guests stand clear of the granite seats', () => {
  const tables = things.filter(row => row.kind === 'tables');
  const benches = things.filter(row => row.kind === 'wedgeBench');
  assert.ok(tables.length && benches.length);
  for (const { x, z, yaw, long = 10, wide = 1.1 } of benches) {
    const end = along => [x + Math.cos(yaw) * along, 0, z - Math.sin(yaw) * along];
    for (const table of tables) {
      // The same metre around a table that walkers give its chairs.
      const distance = pointSegmentDistance([table.x, 0, table.z], end(-long / 2), end(long / 2));
      assert.ok(distance >= wide / 2 + 1, `table at ${table.x}, ${table.z} crosses the bench at ${x}, ${z}`);
    }
  }
});

test('the two banks of shop signs facing across the crossing run different campaigns', () => {
  const bank = side =>
    screens.find(({ line, up, cells }) => {
      const [x, z] = line[0];
      return Math.sign(x) === side && z > 20 && z < 60 && up[0] < 10 && cells?.[0] >= 3;
    }).show.shots;
  const east = bank(1),
    west = bank(-1);
  assert.ok(east.length >= 4 && west.length >= 3);
  assert.deepEqual(
    east.filter(shot => west.includes(shot)),
    [],
  );
});
