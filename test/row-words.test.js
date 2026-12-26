// A row of buildings or things says the same words wherever it stands, and one with a word that is none of its own is refused before anything is
// built: a slip in a word would else be passed over, and the thing stand the wrong way.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { wrackLine } from '../geometry/props/shore-parts.js';
import { standThings } from '../geometry/props/things-on-set.js';
import { strewnRows } from '../geometry/props/strewn-rows.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { createLandmarks } from '../geometry/towns/landmarks.js';
import { raiseHouses } from '../geometry/towns/raised-houses.js';
import { raiseInRoom } from '../geometry/towns/room-houses.js';
import { wallMass } from '../geometry/towns/stonework-parts.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  list = createKindList(),
  screen = { title: 'Screen', recipe: { board: { part: wallMass, uncut: true, wide: 3, deep: 0.4, high: 2, sunk: 0 } } };
defineKind('house', 'screen', screen, { list });
defineKind('house', 'screen', screen); // landmarks take the world's own list

function stage() {
  const kit = houses.kitNew(),
    solids = [];
  return { kit, solids, Y: () => 0, build: draw => draw(kit, () => 0.5), block: solid => solids.push(solid) };
}

const made = kit => houses.KIT_KEYS.reduce((sum, key) => sum + kit[key].count, 0);

test('a row with a word that is none of its own is refused, by its number, before the rows before it are built', () => {
  const set = stage(),
    room = startRoom('row-words', { x: 0, z: 0 }),
    town = { kit: houses.kitNew(), grey: set.kit.stone, f: { world: (u, v) => [u, -v] }, Y: () => 0, solid() {}, sp: { decks: [] } };
  for (const [stand, call, row] of [
    [rows => raiseHouses(set, rows, houses, list), 'raiseHouses', { kind: 'screen' }],
    [rows => standThings(set, rows), 'standThings', { kind: 'jug' }],
    [rows => raiseInRoom(room, rows, houses, list), 'raiseInRoom', { kind: 'screen' }],
    [rows => createLandmarks({ houses, plots: {} }).raise(town, rows, Math.random), 'createLandmarks, raise', { kind: 'screen', seed: 1 }],
  ]) {
    const before = made(set.kit);
    assert.throws(
      () => stand([row, { ...row, yaw: 1 }]),
      error =>
        error instanceof TypeError &&
        error.message.startsWith(`${call}: rows[1]: there is no field "yaw"`) &&
        /\bturn\b/.test(error.message),
    );
    assert.throws(() => stand([{ ...row, trun: 1 }]), /did you mean "turn"\?/);
    assert.equal(made(set.kit), before, `${call} built nothing`);
  }
});

test('a turn is the same turn for a building and for a thing', () => {
  const turn = 0.7,
    [house, thing] = [stage(), stage()];
  raiseHouses(house, [{ kind: 'screen', x: 4, z: -2, turn }], houses, list);
  standThings(thing, [{ kind: 'jug', x: 4, z: -2, turn, stops: [1.5, 0.2] }]);
  assert.equal(house.solids[0].rot, turn);
  assert.equal(thing.solids[0].rot, turn);
  const [row] = strewnRows({ kind: 'jug', count: 1, faces: turn, strays: 0 });
  assert.equal(row.turn, turn);
});

test('a row that is to follow the ground, of a kind that cannot, is refused before anything is built', () => {
  const set = stage(),
    before = made(set.kit);
  assert.throws(
    () => standThings(set, [{ kind: 'jug' }, { kind: 'jug', onGround: true }]),
    /^TypeError: standThings: rows\[1\]: no part of "jug" follows the ground/,
  );
  assert.equal(made(set.kit), before);
  // a word of the row's that is a part's name as well says nothing of what that part can do
  const line = [[0, 0], [4, 0]]; // prettier-ignore
  defineKind('thing', 'strand', { title: 'Strand', recipe: { weed: { part: wrackLine } } });
  standThings(set, [{ kind: 'strand', onGround: true, told: { lines: [line], weed: 0x928468 } }]);
  assert.ok(made(set.kit) > before);
});
