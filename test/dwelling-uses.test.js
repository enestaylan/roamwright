/** The rooms of a residence: that all a bedroom needs finds its place in rooms of every usual size, with the way from the door free, and that shared rooms are whole. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { bedroom, doorOfBedroom, sleepersIn } from '../geometry/rooms/dwelling-uses.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const fit = (use, wide, deep, { door = 0, seed = 1 } = {}) =>
    furnishRoom(startRoom('room', { x: 0, z: 0 }), use, {
      ...{ wide, deep, seed },
      doors: [[door, deep / 2]],
      low: [{ x: 0, z: -deep / 2, hx: wide / 2, hz: 0.3, under: 0.85 }],
    }),
  count = (placed, name) => placed.filter(({ thing }) => thing === name).length;

test('a bedroom has a bed, a desk, a chair and a wardrobe for each who sleeps there', () => {
  // metres across and deep, and for how many: rooms of a residence as its pages give them
  for (const [
    sleepers,
    wide,
    deep,
  ] of [[1, 2.7, 3.2], [1, 2.8, 3.5], [2, 2.85, 4.9], [2, 3.4, 4.65], [2, 3.8, 5.2], [3, 4.27, 4.67], [3, 4.35, 4.9], [3, 3.4, 6.1], [3, 3.12, 6.0]]) // prettier-ignore
    for (const isMirrored of [false, true])
      for (let seed = 1; seed < 6; seed++) {
        assert.equal(sleepersIn(wide, deep), sleepers);
        const { placed, missing } = fit(bedroom({ sleepers, deep, isMirrored }), wide, deep, {
            door: doorOfBedroom(sleepers, wide, isMirrored),
            seed,
          }),
          told = `${sleepers} in ${wide} x ${deep}${isMirrored ? ', mirrored' : ''}, seed ${seed}`;
        assert.deepEqual(missing, [], told);
        for (const name of ['drawerBed', 'deskRun', 'wardrobe', 'swivelChair'])
          assert.equal(count(placed, name), sleepers, `${told}: ${name}`);
      }
});

test('a room nobody has moved into has its furniture and nothing on it', () => {
  const lived = fit(bedroom({ left: 3 }), 2.7, 3.2).placed.length,
    empty = fit(bedroom({ left: 0 }), 2.7, 3.2).placed.length;
  assert.ok(empty < lived, `${empty} and ${lived}`);
});

test('what a floor shares has all it is for', () => {
  for (const [
    use,
    wide,
    deep,
  ] of [['sharedKitchen', 3.4, 3.6], ['sharedKitchen', 6, 7], ['eatingRoom', 5, 5], ['laundry', 4, 3.6], ['laundry', 6, 7], ['showerRoom', 3.2, 3.6], ['studyHall', 6, 8], ['televisionRoom', 4, 4]]) // prettier-ignore
    assert.deepEqual(fit(use, wide, deep).missing, [], `${use} of ${wide} x ${deep}`);
});
