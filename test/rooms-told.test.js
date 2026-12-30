import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { roomsTold } from '../geometry/premises/rooms-told.js';

const WALLS = {
    ...{ cut: 'z', at: [5] },
    parts: [
      { name: 'corridor' },
      {
        ...{ cut: 'x', at: [6] },
        parts: [
          { name: 'west', floor: { surface: 'wood' }, doors: [{ to: 'corridor', sign: 1 }] },
          { name: 'east', doors: [{ to: 'corridor', sign: 12 }] },
        ],
      },
    ],
  },
  OUTLINE = [[0, 0], [0, 12], [14, 12], [14, 0]]; // prettier-ignore

test('one plan of walls makes storeys of other rooms, their doors numbered', () => {
  const before = JSON.stringify(WALLS),
    storeys = [
      { height: 3.4, rooms: roomsTold(WALLS, { west: { use: 'office' }, corridor: { doors: [{ at: [0, 2] }] } }, { signs: 'A-1' }) },
      {
        height: 3.4,
        rooms: roomsTold(WALLS, { west: { use: 'store', floor: { surface: 'tile' } }, east: { use: 'classroom' } }, { signs: 'A-2' }),
      },
      { height: 3, rooms: roomsTold(WALLS, { corridor: { use: 'studyCorridor' } }) },
    ],
    { rooms } = readBuilding({ name: 'house', at: [0, 0], outline: OUTLINE, storeys }),
    of = (storey, name) => rooms.find(room => room.storey === storey && room.name === name).told;
  assert.equal(JSON.stringify(WALLS), before, 'the plan of walls stays as it is');
  assert.deepEqual(
    [0, 1, 2].map(storey => of(storey, 'west').doors[0].sign),
    ['A-101', 'A-201', '01'],
  );
  assert.equal(of(1, 'east').doors[0].sign, 'A-212');
  assert.deepEqual([of(0, 'west').use, of(1, 'west').use, of(2, 'west').use], ['office', 'store', undefined]);
  assert.deepEqual([of(0, 'west').floor.surface, of(1, 'west').floor.surface], ['wood', 'tile']);
  assert.equal(of(2, 'corridor').use, 'studyCorridor');
});

test('a name no room has is an error that says which there are', () => {
  assert.throws(() => roomsTold(WALLS, { nort: {} }), /There is no room "nort" here. There are corridor, west, east/);
});

test('a directory signs only the named rooms and their internal doors', () => {
  const walls = { name: 'shop', doors: ['store', { to: 'hall', sign: 9 }, { at: [0, 1] }] },
    shop = roomsTold(walls, {}, { signs: { shop: 'B-08C' } });
  assert.equal(shop.sign, 'B-08C');
  assert.deepEqual(
    shop.doors.map(door => door.sign),
    ['B-08C', 'B-08C', undefined],
  );
  assert.equal(roomsTold(walls, {}, { signs: {} }).sign, null);
  assert.equal(walls.doors[1].sign, 9);
  assert.throws(() => roomsTold(walls, {}, { signs: { shed: '2' } }), /no room "shed"/);
});
