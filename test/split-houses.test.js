import assert from 'node:assert/strict';
import test from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { splitHouses } from '../geometry/premises/split-houses.js';

const HALVES = [
    { outline: [[0, 0], [0, 6], [8, 6], [8, 0]], door: [6.5, 6], windows: [{ near: [3, 6], at: [3] }, { near: [4, 0], at: [4] }] },
    { outline: [[7.9, 0.1], [7.9, 5.9], [16, 5.9], [16, 0.1]], door: [9, 5.9], windows: [{ near: [16, 3], at: [3] }] },
  ], // prettier-ignore
  [lower, upper] = splitHouses(
    {
      ...{ halves: HALVES, up: 1.4, levels: [2.9, 2.8, 2.8], window: { sill: 0.95, head: 2.1, width: 1.6 } },
      ...{ entry: { wide: 1.5, high: 2.2 }, sign: { place: [2, 6.02, 0], y: 1.6, high: 0.5, color: 0xa3195b } },
      way: { out: 9, widths: [3, 2], surface: 'flags' },
    },
    [{ name: 'House 4', number: 4, at: [10, 20], turn: 0.3, y: 2 }],
  );

test('the halves of a house stand so far apart from floor to floor, each with a door from the ground and its windows over its own floors', () => {
  const [low, high] = [lower, upper].map(readBuilding);
  assert.equal(upper.name, 'House 4, upper half');
  // (their cellars come first)
  for (const k of [2, 3]) assert.ok(Math.abs(high.storeys[k].y - low.storeys[k].y - 1.4) < 1e-9);
  for (const half of [low, high]) assert.equal(half.doors.filter(({ isOuter, y }) => isOuter && y === 0).length, 1);
  const isGround = ({ storeys }) => storeys.length === 1;
  // on the ground floor as over its door: at one height over the floor of its half, and none in the wall of the door
  assert.deepEqual(lower.fronts.filter(isGround).map(({ near }) => near), [[4, 0]]); // prettier-ignore
  assert.ok(Math.abs(upper.fronts.find(isGround).windows.sill - 2.35) < 1e-9);
});

test('the lower half bears the number, and what leads to each door is as wide as told', () => {
  const texts = plan => plan.around.things.flatMap(({ letters }) => letters?.text ?? []);
  assert.deepEqual([texts(lower), texts(upper)], [['4'], []]);
  assert.deepEqual([lower, upper].map(({ around }) => around.ways[0].width), [3, 2]); // prettier-ignore
});
