/** What stands right behind a door is found, and what hangs, lies flat or stands beside the way in is not. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { thingsInDoorways } from '../geometry/premises/doorway-room.js';

const house = things => ({
  ...{ name: 'House', at: [20, 5], y: 3, turn: 0.4, outline: [[0, 0], [8, 0], [8, 6], [0, 6]] }, // prettier-ignore
  cellars: 1,
  storeys: [
    { height: 3, rooms: { name: 'cellar', things } },
    { height: 3.4, rooms: { name: 'hall', doors: [{ at: [4, 0], wide: 1.8 }], things } },
  ],
});

test('a table before the door is found in a house that is turned, whichever row tells it', () => {
  const [one, ...more] = thingsInDoorways(house([[{ thing: 'highTable', places: [[7, 1, 0], [4.2, 1.1, 0]] }]])); // prettier-ignore
  assert.equal(more.length, 0);
  assert.deepEqual([one.thing, one.place], ['highTable', [4.2, 1.1, 0]]);
  assert.ok(Math.abs(one.ahead - 0.925) < 1e-6 && Math.abs(one.aside - 0.2) < 1e-6);
});

test('a mat, a lamp overhead and a chair beside the way in are not', () => {
  const free = [
    { thing: 'doormat', places: [[4, 1, 0]] },
    { thing: 'ceilingBox', y: 2.8, places: [[4, 1, 0]] },
    { thing: 'chair', places: [[5.2, 1, 0], [4, 2.4, 0]] }, // prettier-ignore
  ];
  assert.deepEqual(thingsInDoorways(house(free)), []);
});
