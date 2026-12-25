import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planFarmyard } from '../geometry/towns/farmyard-plan.js';

test('a farmyard turns with its angle, walled round but for its track', () => {
  const flat = planFarmyard(100, 50, 0),
    turned = planFarmyard(100, 50, Math.PI / 2);
  assert.equal(flat.buildings.length, 2);
  assert.deepEqual(
    flat.buildings.map(b => b.barn),
    [false, true],
  );
  assert.deepEqual(
    flat.props.map(p => p.kind),
    ['cart', 'woodpile', 'haystacks', 'stonePile'],
  );
  for (const { a, b } of flat.walls) assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) <= 9.5, 'laid in short lengths');
  // a quarter turn takes the yard's u axis from east to north (-z)
  const [house] = flat.buildings,
    [turnedHouse] = turned.buildings;
  assert.ok(Math.abs(turnedHouse.x - (100 + (house.z - 50))) < 1e-9);
  assert.ok(Math.abs(turnedHouse.z - (50 - (house.x - 100))) < 1e-9);
  assert.equal(turnedHouse.yaw, house.yaw + Math.PI / 2);
});
