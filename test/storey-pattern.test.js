/** A storey told once and said again with what differs. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { cutRooms } from '../geometry/premises/plan-rooms.js';
import { storeyRooms } from '../geometry/premises/storey-pattern.js';

const FLOOR = {
    cut: 'z',
    at: [6, 8],
    parts: [
      { cut: 'x', into: 3, parts: [{ slot: 'north', to: 'corridor{floor}' }] },
      { name: 'corridor{floor}', wall: 'white' },
      { slot: 'south', to: 'corridor{floor}', wall: 'blue' },
    ],
  },
  OUTLINE = [[0, 0], [0, 14], [18, 14], [18, 0]], // prettier-ignore
  USES = { classroom: { use: 'lessons', along: 0.88, sign: 'Class {name}' } },
  options = floor => ({ uses: USES, use: 'classroom', words: { floor } });

test('an inset follows a bent wall within a cut and leaves the rest to be divided again', () => {
  const inset = [
    [4, -1],
    [4, 4],
    [8, 4],
    [8, 2],
    [10, 2],
    [10, -1],
  ];
  const shop = { inset, parts: [{ name: 'shop' }, { cut: 'x', at: [7], parts: [{ name: 'west' }, { name: 'east' }] }] };
  const rooms = cutRooms({ cut: 'z', at: [6], parts: [shop, { name: 'yard' }] }, OUTLINE);
  assert.deepEqual(
    rooms.map(r => Math.round(r.area)),
    [20, 30, 58, 144],
  );
  assert.equal(rooms[0].round[0].length, 6);
  assert.throws(() => cutRooms({ ...shop, parts: [] }, OUTLINE), /two parts/);
  assert.throws(() => cutRooms({ ...shop, inset: OUTLINE }, OUTLINE), /both sides/);
});

test('a pattern is a storey of its own with each row of rooms told', () => {
  const rooms = storeyRooms(
    FLOOR,
    { north: ['101', '102', ['dean{floor}', 'office', 0.5]], south: { name: 'hall', things: [1] } },
    options('A'),
  );
  assert.deepEqual(rooms.parts[0].parts[0], { use: 'lessons', doors: [{ to: 'corridorA', along: 0.88 }], sign: 'Class 101', name: '101' });
  assert.deepEqual(rooms.parts[0].parts[2], { use: 'office', doors: [{ to: 'corridorA', along: 0.5 }], name: 'deanA' });
  assert.deepEqual(rooms.parts[2], { wall: 'blue', name: 'hall', things: [1] });
  assert.deepEqual(cutRooms(rooms, OUTLINE).map(({ name }) => name), ['101', '102', 'deanA', 'corridorA', 'hall']); // prettier-ignore
});

test('a room of the pattern takes what the storey says of it by name, and the pattern stays as it was', () => {
  const before = structuredClone(FLOOR),
    [, corridor] = storeyRooms(FLOOR, { north: ['1', '2', '3'], south: 'hall', corridorB: { wall: 'red' } }, options('B')).parts;
  assert.deepEqual(corridor, { name: 'corridorB', wall: 'red' });
  assert.deepEqual(FLOOR, before);
});

test('rooms by their outlines are told in a list, each with its own', () => {
  const [west, east] = storeyRooms([{ slot: 'rooms', to: 'hall', outlines: [[[0, 0]], [[1, 1]]] }], { rooms: ['a', 'b'] }, options('A'));
  assert.deepEqual([west.outline, east.outline], [[[0, 0]], [[1, 1]]]); // prettier-ignore
});

test('what no slot has room for, and a slot nothing is told for, are named', () => {
  assert.throws(() => storeyRooms(FLOOR, { north: ['1'], south: 'hall', west: 'x' }, options('A')), /no slot "west"/);
  assert.throws(() => storeyRooms(FLOOR, { north: ['1'] }, options('A')), /slot "south"/);
});
