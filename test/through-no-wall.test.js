// Whoever is indoors comes through no wall but by a door, over no rail and into no well, and nobody stands where the floor of their own storey is open.
import assert from 'node:assert/strict';
import test from 'node:test';

import { createPrismField } from '../motion/solids/prism-field.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { indoorsOf, readIndoors } from '../motion/towns/people-indoors.js';
import { createPlacePeople } from '../motion/towns/place-people.js';
import { spaceStays } from '../motion/towns/standing-room.js';
import { createStoreySolids } from '../motion/towns/storey-solids.js';
import { houseWalls, wrongIndoors } from './house-walls-check.js';

const L = [[0, 0], [0, 6], [14, 6], [14, 20], [20, 20], [20, 0]], // prettier-ignore
  // A house round a corner: a passage in two legs beside rooms, a hall through both its storeys, and a stair whose well takes most of the landing.
  school = readBuilding({
    ...{ name: 'School', at: [30, -12], turn: 0.4, y: 3, outline: L },
    storeys: [
      {
        height: 3.4,
        rooms: {
          ...{ cut: 'z', at: [3.6] },
          parts: [
            {
              cut: 'x',
              at: [8],
              parts: [
                { name: 'hall', doors: ['passage'] },
                { name: 'class', use: 'classroom', doors: ['passage'] },
              ],
            },
            { name: 'passage', doors: [{ at: [0, 4.8], wide: 1.4 }] },
          ],
        },
        stairs: [{ area: [14.4, 9, 17.4, 15], up: '+z', turns: 'left' }],
      },
      {
        height: 3.4,
        rooms: {
          ...{ cut: 'z', at: [3.6] },
          parts: [
            {
              cut: 'x',
              at: [8],
              parts: [
                { name: 'void', over: 'hall' },
                { name: 'studio', use: 'classroom', doors: ['passage'] },
              ],
            },
            { name: 'passage' },
          ],
        },
      },
    ],
  }),
  told = [0, 1].flatMap(storey => [
    { storey, does: 'pass', many: 24 },
    { storey, room: storey ? 'studio' : 'class', does: 'lecture', share: 0.6, hours: [[8.4, 0], [8.5, 1], [17, 1], [17.1, 0]] },
  ]), // prettier-ignore
  parts = readIndoors(school, told, { seed: 5 });

test('the ways of a house and all who stop along them stay between its walls and off its open floors', () => {
  assert.equal(parts.length, 2);
  assert.ok(parts.every(({ ways, stays }) => ways.length > 3 && stays.length > 3));
  assert.deepEqual(wrongIndoors(school, parts), []);
});

test('nobody goes through a wall or over a well on their way, whatever they make room for', () => {
  const wallsOf = houseWalls(school);
  for (const hour of [9, 12.5, 16])
    for (const part of parts) {
      const { crosses, isOverNothing } = wallsOf(part.floor),
        people = createPlacePeople({ ...indoorsOf(part), hour }),
        was = new Map();
      let met = 0;
      for (let i = 0; i < 1200; i++) {
        people.update(0.1, hour);
        for (const [n, { ax, az, out }] of people.figures.entries()) {
          const here = [ax, az],
            before = was.get(n);
          if (!(out > 0)) was.delete(n);
          else {
            met++;
            if (before && Math.hypot(ax - before[0], az - before[1]) < 1) assert.equal(crosses([before, here]), null);
            assert.equal(isOverNothing(here), null);
            was.set(n, here);
          }
        }
      }
      assert.ok(met > 1000, `hardly anybody is there at ${hour}`);
    }
});

test('one comes to a stair before its first step, and from it past its last', () => {
  const { solidsOf, comesBy } = createStoreySolids(school, { put: (x, z) => [x, z] }),
    [stair] = school.stairs,
    [up, down] = [comesBy(stair, 0), comesBy(stair, 1)];
  assert.ok(up[1] < 9 && down[1] < 9 && up[0] < down[0] === stair.flights[0].from[0] < stair.flights[1].to[0], `${up} and ${down}`);
  const well = solidsOf(1).filter(({ y0 }) => y0 === school.y + 3.4 - 0.25);
  assert.equal(well.length, 2, 'the hole of the stair and the open height of the hall are among what holds them upstairs');
});

test('nobody makes room for others by standing in the shaft of a lift, though its door is open', () => {
  const pair = (x, z) => ({
      ...{ rest: 'talk', by: [[x, 1]] },
      spots: [
        { x: x - 0.4, z, yaw: Math.PI / 2 },
        { x: x + 0.4, z, yaw: -Math.PI / 2 },
      ],
    }),
    shaft = {
      cut: 'z',
      at: [2.4],
      parts: [
        { name: 'corridor', doors: [{ at: [0, 1.2], wide: 1.2 }] },
        { name: 'lift', use: 'lift' },
      ],
    },
    rooms = storey => (storey ? { ...shaft, parts: [{ name: 'corridor' }, { name: 'lift', over: 'lift' }] } : shaft),
    lift = { at: [5, 2.4], wide: 1.6, high: 2.2 },
    building = readBuilding({
      ...{ name: 'Tower', at: [0, 0], turn: 0, y: 0, outline: [[0, 0], [0, 5], [10, 5], [10, 0]] },
      storeys: [0, 1].map(storey => ({ height: 3, rooms: rooms(storey), doors: [lift] })),
    }), // prettier-ignore
    [upper] = [createStoreySolids(building, { put: (x, z) => [x, z] }).solidsOf(1)],
    field = createPrismField(upper),
    isFree = (x, z) => field.clear(x, z, 3, 0.1);
  assert.ok(isFree(5, 1.6) && !isFree(5, 3.7), 'one may stand before the lift, and not in it');
  // the corridor is full: the second pair may go nowhere but through the door
  const [{ stays }] = spaceStays([{ ways: [], stays: [pair(5, 1.9), pair(5, 1.9)], heightAt: () => 3, isFree }], { apart: 1.2, reach: 3 });
  for (const { spots } of stays) for (const { x, z } of spots) assert.ok(z < 2.6, `at ${x}, ${z}`);
});
