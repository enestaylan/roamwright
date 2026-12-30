/** Houses wall to wall: which room a place lies in, and that no roof, eave, gutter or crown of the one comes into a room of the other. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { roomsOfHouses, strangersInRooms } from '../geometry/premises/houses-apart.js';
import { clearOfOthers, higherThan, withNeighbours } from '../geometry/premises/houses-beside.js';

const OUTLINE = [[0, 0], [0, 8], [8, 8], [8, 0]], // prettier-ignore
  storey = i => ({ height: 3, rooms: { name: 'room', ...(i ? {} : { doors: [{ at: [2, 0] }] }) } }),
  house = (name, at, high, more) => ({ name, at, outline: OUTLINE, storeys: Array.from({ length: high }, (_, i) => storey(i)), ...more }),
  ROOFS = {
    pitched: { roof: { kind: 'pitched', eaves: 0.7, gutter: true } },
    'two-part pitched': {
      roof: {
        kind: 'pitched',
        eave: 0.7,
        gutter: true,
        parts: [
          [[0, 0], [0, 4], [8, 4], [8, 0]],
          [[0, 4], [0, 8], [8, 8], [8, 4]],
        ], // prettier-ignore
      },
    },
    flat: { front: { crown: { kind: 'eave', high: 0.4, out: 0.6 } } },
  },
  strangers = plans => strangersInRooms(plans.map(plan => readBuilding(plan))).map(({ of, house }) => `${of} in ${house}`);

test('a place is told by house, room and storey, and nothing where there is only a yard', () => {
  const rooms = roomsOfHouses([house('west', [0, 0], 2), house('east', [20, 5], 1, { turn: 0.5, y: 2 })].map(readBuilding));
  assert.deepEqual(rooms.at(4, 4, 4), { house: 'west', room: 'room', storey: 1 });
  assert.equal(rooms.at(24, 7, 3).house, 'east');
  assert.equal(rooms.at(24, 7, 1), null, 'under its floor');
  assert.equal(rooms.at(14, 4, 1), null);
  assert.equal(rooms.at(0.2, 4, 1, 1, 0.3), null, 'within the wall');
});

for (const [kind, words] of Object.entries(ROOFS))
  test(`a ${kind} roof ends at the wall of a taller neighbour, and is whole beside a lower one`, () => {
    const plans = [house('low', [0, 0], 1, words), house('high', [8, 0.5], 2, words)];
    assert.deepEqual(strangers(plans), ['low in high'], 'told nothing of each other they are in each other');
    const beside = withNeighbours(plans);
    assert.deepEqual(strangers(beside), []);
    const facesOf = plan => buildOutside(readBuilding(plan)).faces;
    assert.equal(facesOf(beside[1]).faces, facesOf(plans[1]).faces, 'the higher one has all its roof');
  });

test('a neighbour is told in the frame of the plan, turned as it is; what stands farther off is none', () => {
  const [one] = withNeighbours([
    house('one', [10, 0], 1, { turn: Math.PI / 2, y: 1 }),
    house('two', [10, 0], 3, { y: 4 }),
    house('far', [40, 0], 1),
  ]);
  assert.equal(one.beside.length, 1);
  const [{ low, top, outline }] = one.beside;
  assert.deepEqual([low, top], [3, 12]);
  const [, , corner] = outline.map(point => point.map(v => Math.round(v))); // [18, 8] of the world, from [10, 0] a quarter turned
  assert.deepEqual(corner, [-8, 8]);
  assert.equal(higherThan(one.beside, 12).length, 0);
  assert.equal(higherThan(one.beside, 5).length, 1);
});

test('of a wall that stands half against a neighbour the free half is left', () => {
  const front = { from: [8, 8], to: [8, 0], length: 8 }, // outside to its right, east
    [left, ...more] = clearOfOthers(front, [{ from: 0, to: 8 }], [[[8, 4], [8, 12], [16, 12], [16, 4]]]); // prettier-ignore
  assert.equal(more.length, 0);
  assert.ok(Math.abs(left.from - 4) < 0.21 && left.to === 8, JSON.stringify(left));
});
