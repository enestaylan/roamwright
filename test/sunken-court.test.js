import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding, groundUnder } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { sunkenCourt } from '../geometry/premises/sunken-court.js';
import { polygonArea } from '../math/plane/polygon.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { indoorsOf, readIndoors } from '../motion/towns/people-indoors.js';
import { COURT_HOUSE } from './walk-in-plan.js';

const plan = structuredClone(COURT_HOUSE),
  yard = plan.storeys[0].rooms.parts[0].parts[1],
  area = [6, 1, 14, 15],
  sunken = { area, depth: 0.36, steps: 3, tread: 0.4 };
Object.assign(plan, { turn: Math.PI / 2, at: [13, 22], y: 5 });
Object.assign(yard, { sunken, things: [] });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} differs from ${b}`);

test('the walks, returning steps and lower paving meet under the visitor and a passing crowd', () => {
  const house = readBuilding(plan),
    field = createPrismField(buildingSolids(house)),
    court = house.rooms.find(room => room.name === 'court').court,
    [people] = structuredClone(readIndoors(house, [{ does: 'pass', many: 8 }])).map(indoorsOf);
  close(groundUnder(plan).y, 4.34);
  close(
    court.rim.concat(court.floors.map(f => f.points)).reduce((sum, p) => sum + polygonArea(p), 0),
    160,
  );
  assert.ok(buildOutside(house).faces.faces > 0);
  for (const [x, z, level] of [
    [10, 8, 4.64],
    [10, 13.7, 4.64],
    [10, 14, 4.76],
    [10, 14.4, 4.88],
    [10, 14.8, 5],
    [10, 15.5, 5],
    [6.65, 1.65, 4.88],
    [13.1, 8, 4.76],
  ]) {
    const X = 13 + z,
      Z = 22 - x;
    close(field.ground(X, Z, 6), level);
    close(people.heightAt(X, Z), level);
    assert.ok(field.clear(X, Z, level, 0.15));
  }
  for (const { points } of court.rails) {
    const x = 13 + (points[0][1] + points[2][1]) / 2,
      z = 22 - (points[0][0] + points[2][0]) / 2;
    assert.equal(field.clear(x, z, 5, 0.15), false);
    assert.equal(people.isFree(x, z), false);
  }
});

test('a court needs room for its steps within its own walls', () => {
  assert.throws(() => sunkenCourt({ ...sunken, steps: 10 }), /room between/);
  const outside = structuredClone(plan);
  outside.storeys[0].rooms.parts[0].parts[1].sunken.area[0] = 4;
  assert.throws(() => readBuilding(outside), /outside the court/);
});
