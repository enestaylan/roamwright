/** Library fittings, their supports, clearances and stock in a room. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { standing } from '../geometry/props/craft.js';
import { roomOf } from '../geometry/props/spread.js';
import { booksOf } from '../geometry/props/shelved-books.js';
import { gatherStock } from '../geometry/props/stock-rows.js';
import { buildThing, THINGS } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-5, actual + ' instead of ' + expected);

test('six tiers, four bays and two sides, with each run resting on a board inside its own bay', () => {
  const into = gatherStock(new GB()),
    at = standing(5, 0.3, -2, 1.4),
    { frame, panels, volumes } = buildThing(into, 'bookStack', { at, text: 'QA 76', seed: 318 });
  assert.equal(frame.boards.length, 48);
  assert.equal(panels.length, 2);
  assert.equal(volumes.length, 48);
  assert.ok(new Set(volumes.map(({ free }) => free.wide)).size > 40);
  close(frame.top.at.elements[13], 2.5);
  const rows = into.stock,
    books = rows.reduce((sum, row) => sum + booksOf(row.books).length, 0);
  assert.ok(books > 1100 && rows.length === 48);
  const frames = frame.boards.map(({ at }) => at.clone().invert());
  const used = new Set();
  for (const { matrix, form, size } of rows) {
    assert.equal(form, 'books');
    const bay = frames.findIndex((inverse, i) => {
      const local = matrix.clone().premultiply(inverse),
        [x, y, z] = new Vector3().setFromMatrixPosition(local).toArray(),
        board = frame.boards[i];
      return (
        local.elements[10] > 0.99 &&
        Math.abs(y) < 1e-5 &&
        size[1] < board.high &&
        Math.abs(x) + size[0] / 2 <= board.wide / 2 &&
        z < board.deep / 2 &&
        z - size[2] > -board.deep / 2
      );
    });
    assert.ok(bay >= 0);
    used.add(bay);
  }
  assert.equal(used.size, 48);
});

test('a single side, a shelf stripped for cleaning and files in a store', () => {
  const into = gatherStock(new GB()),
    small = { shelves: 4, sides: 1, high: 1.4, wide: 1.8 },
    { frame } = buildThing(into, 'bookStack', { ...small, full: 0 });
  assert.equal(frame.boards.length, 8);
  assert.equal(into.stock.length, 0);
  const { back, deep } = roomOf(THINGS.bookStack, small);
  close(back, 0.02);
  close(deep - back, 0.27);
  buildThing(into, 'bookStack', { ...small, goods: 'files', full: 1 });
  assert.ok(into.stock.length && into.stock.every(row => row.size[0] >= 0.05));
  assert.throws(() => buildThing(new GB(), 'bookStack', { high: 0.45, shelves: 9 }), /9 cm/);
});

test('a journal rests on its sloping tray and a cart has two rows per tier above the wheels', () => {
  const into = new GB(),
    { trays, issues } = buildThing(into, 'journalRack', { full: 1 }),
    { wheels, shelves } = buildThing(into, 'bookCart', { tiers: 2 });
  assert.equal(trays.places.length, 24);
  assert.equal(issues.length, 24);
  for (const [i, { face }] of issues.entries()) {
    assert.ok(face.at.elements[14] < trays.places[i].at.elements[14]);
    close(face.at.elements[6], trays.places[i].at.elements[6]);
  }
  assert.equal(wheels.feet.length, 4);
  assert.equal(shelves.grips.length, 2);
  assert.equal(shelves.boards.length, 4);
  close(shelves.boards[0].at.elements[13], wheels.top.at.elements[13] + 0.015);
  assert.ok(into.parts(false).position.every(Number.isFinite));
});

test('reading tables have seats on both sides, with a low divider between the two sets of books', () => {
  for (const [wide, deep] of [
    [6, 5],
    [25, 25],
  ]) {
    const room = startRoom('hall', { x: 0, z: 0 });
    gatherStock(room.B);
    const { placed } = furnishRoom(room, 'readingRoom', { wide, deep, doors: [[0, deep / 2]] }),
      tables = placed.filter(each => each.thing === 'readingTable'),
      stacks = placed.filter(each => each.thing === 'bookStack');
    assert.equal(placed[0].thing, 'readingTable');
    assert.ok(stacks.length && room.B.stock.length);
    assert.equal(room.seats.length, 6 * tables.length);
    close(tables[0].joints.top.top.at.elements[13], 0.74);
    close(tables[0].joints.divider.top.at.elements[13], 1.02);
    if (wide === 25) {
      assert.ok(stacks.length >= 12);
      const rows = [...new Set(stacks.filter(each => each.yaw === 0).map(each => each.z))].sort((a, b) => a - b);
      close(rows.at(-1) - rows.at(-2) - 0.54, 1.2);
    }
  }
});

test('carrels share a screen with a powered place on each face, within the table edges', () => {
  const at = standing(5, 0.3, -2, Math.PI / 2),
    into = new GB(),
    { divider, top } = buildThing(into, 'readingTable', { at, divider: { high: 0.45, stations: 3, wing: 0.8, power: true } });
  assert.equal(divider.places.length, 6);
  const home = top.top.at.clone().invert();
  for (const [i, place] of divider.places.entries()) {
    const local = home.clone().multiply(place.at).elements,
      side = i < 3 ? -1 : 1;
    close(local[12], ((i % 3) - 1) * 0.8);
    close(local[13], 0.02);
    close(local[14], side * 0.02);
    close(local[10], side);
    close(place.wide, 0.8);
    close(place.deep, 0.6);
  }
  assert.throws(() => buildThing(new GB(), 'readingTable', { divider: { stations: 9 } }), /30 cm/);
});
