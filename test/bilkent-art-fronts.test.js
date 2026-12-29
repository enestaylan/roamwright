// The art school has four separate addresses round one court. An emergency leaf or a glazed gallery must not become a visitor entrance.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as fa from '../examples/bilkent/buildings/fa.js';
import * as fb from '../examples/bilkent/buildings/fb.js';
import * as fc from '../examples/bilkent/buildings/fc.js';
import * as fd from '../examples/bilkent/buildings/fd.js';
import { layFlight } from '../geometry/ground/outdoor-flight.js';
import { readBuilding } from '../geometry/premises/building-plan.js';

const westOrEast = (building, x) => building.fronts.find(({ from, to }) => Math.abs(from[0] - x) < 0.01 && Math.abs(to[0] - x) < 0.01);

test('FA presents blank wing ends to the street and two closed escape doors to its yard', () => {
  const building = readBuilding(fa.default);
  for (const x of [98, 98.7, 95.9, 95.2]) assert.equal(westOrEast(building, x).holes.length, 0);
  const doors = building.doors.filter(door => door.isOuter);
  assert.equal(doors.filter(door => !door.barred).length, 1);
  assert.ok(doors.find(door => !door.barred).nx < -0.99);
  const exits = doors.filter(door => door.barred);
  assert.equal(exits.length, 2);
  assert.deepEqual(exits.map(door => building.rooms[door.a].name).sort(), ['middle1', 'middle2']);
  for (const door of exits) {
    assert.equal(door.storey, 0);
    assert.ok(door.x > 81.8 && door.x < 83.6);
  }
});

test('FD has a low glass corner under a ribbon of windows and a solid end beyond it', () => {
  const building = readBuilding(fd.default);
  const front = westOrEast(building, 2.2);
  assert.ok(front.holes.length > 1);
  assert.ok(front.holes.every(hole => hole.storey === 1 && hole.band));
  assert.equal(westOrEast(building, 2.5).holes.length, 0);
  const panes = westOrEast(building, 4.7).holes.filter(hole => hole.storey === 0);
  assert.ok(panes.length >= 4);
  assert.ok(panes.every(hole => hole.kind === 'window' && hole.v0 < 0.1 && hole.v1 > 3));
});

test('each flight at the four art blocks has a handrail with a solid beside the walking line', () => {
  for (const { default: plan, around } of [fa, fb, fc, fd]) {
    for (const flight of around.flights) {
      const { solids } = layFlight(flight);
      assert.ok(solids.length, plan.name);
      assert.ok(solids.every(rail => rail.hx > 0 && rail.hz > 0));
    }
    for (const deck of around.decks ?? []) assert.ok(deck.rail, plan.name);
    for (const storey of plan.storeys) for (const stair of storey.stairs ?? []) assert.ok(stair.rail, plan.name);
  }
});
