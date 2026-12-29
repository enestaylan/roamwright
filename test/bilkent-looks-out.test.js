// The buildings of the campus from within: from every room and through each of its doors a look ends on a wall, a floor, a ceiling, a door or a pane, never in a hole to the
// outdoors; and nobody who walks there can fall, for every edge over a drop has a wall or a rail,
// and every stair leads to a floor one goes on over.
import assert from 'node:assert/strict';
import test from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { leadsOn } from '../geometry/premises/doors-out.js';
import { blindStairs, fallsIn } from './falls-in.js';
import { looksOut } from './looks-out.js';

const told = ({ room, storey, from, at, what }) =>
  `${what}: from ${room}, storey ${storey}, ${from.map(value => value.toFixed(1))} to ${at.map(value => value.toFixed(1))}`;

for (const plan of plans.filter(({ storeys }) => storeys)) {
  const building = readBuilding(plan);
  test(`${plan.name}: from each room and through each door a look ends within the house or on a pane`, () => {
    const isLed = ({ x, z, nx, nz, y }) => leadsOn(plan, [x + nx, z + nz], plans, y);
    assert.deepEqual(looksOut(building, { leadsOn: isLed }).map(told), []);
  });
  test(`${plan.name}: no edge over a drop is without a wall or a rail`, () => {
    const { places, falls } = fallsIn(building);
    assert.ok(places > 500, `one comes to ${places} places`);
    assert.deepEqual(falls, []);
    assert.deepEqual(blindStairs(building), [], 'a stair leads to a wall');
  });
}
