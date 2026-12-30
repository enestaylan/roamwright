import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { hallBays, openHall } from '../geometry/premises/open-hall.js';
import { shopArcade } from '../geometry/premises/shop-arcade.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';

const outlineOf = (wide, long) => [[0, 0], [0, long], [wide, long], [wide, 0]]; // prettier-ignore
const shelves = places => ({ thing: 'longShelves', wide: 4, places });
// a supermarket cut both ways, a works along its length alone, a hall of a fair across it alone
const HALLS = [
  { wide: 60, long: 36, x: [20, 40], z: [18], places: [[8, 6, 0], [28, 6, 0], [48, 30, 0], [52, 6, 0]], columns: [[20, 9], [40, 27]] }, // prettier-ignore
  { wide: 90, long: 16, x: [30, 60], places: [[8, 6, 0], [75, 6, 0]] }, // prettier-ignore
  { wide: 20, long: 50, z: [25], places: [[8, 6, 0], [9, 40, 0], [8, 45, 0]] }, // prettier-ignore
];

test('a large hall told once is as many open rooms as it is cut into, each with what stands in it', () => {
  for (const { wide, long, x, z, places, columns } of HALLS) {
    const { rooms, names } = openHall({
        name: 'hall',
        x,
        z,
        columns,
        things: [shelves(places)],
        own: { hall1: { doors: [{ at: [0, 3] }] } },
      }),
      building = readBuilding({ name: 'Hall', outline: outlineOf(wide, long), storeys: [{ height: 5, rooms }] }),
      parts = ((x?.length ?? 0) + 1) * ((z?.length ?? 0) + 1);
    assert.equal(names.length, parts);
    assert.deepEqual(building.rooms.map(({ name }) => name).sort(), names.toSorted());
    assert.deepEqual(
      [...new Set(building.walls.filter(({ b }) => b !== null).map(({ kind }) => kind))],
      ['open'],
      'nothing stands between its parts',
    );
    const standing = building.rooms.flatMap(({ told }) => told.things.flatMap(thing => thing.places));
    assert.deepEqual(standing.toSorted(), places.toSorted());
    const posts = building.rooms.flatMap(({ told }) => told.columns?.at ?? []);
    assert.equal(posts.length, columns?.length ?? 0);
  }
});

test('it says what it cannot do', () => {
  assert.throws(() => openHall({ name: 'hall', x: [5], own: { hall9: {} } }), /no part "hall9"/);
  assert.throws(() => openHall({ name: 'hall', things: [{ thing: 'table' }] }), /needs its `places`/);
});

test('nobody works or waits at a till that is told so, nor in a room that keeps itself', () => {
  const till = (x, more) => ({ thing: 'checkout', places: [[x, 5, 0]], ...more }),
    at = (things, row) => {
      const rooms = { name: 'shop', things, doors: [{ at: [0, 9] }] },
        building = readBuilding({ name: 'Shop', outline: outlineOf(14, 12), storeys: [{ height: 4, rooms }] });
      return peopleIndoors(building, [{ room: 'shop', does: 'shop', ...row }])[0];
    };
  for (const [middle, row, many, lines] of [
    [{}, {}, 3, 3],
    [{ unmanned: true }, {}, 2, 2],
    [{}, { staff: false }, 0, 3],
  ]) {
    const { posts, queues } = at([till(2.5), till(7, middle), till(11.5)], row);
    assert.deepEqual([posts.length, queues.length], [many, lines]);
  }
});

test('the rows of an arcade stand in a cut of one’s own, and two of them in one storey share no name', () => {
  const half = (from, to, walk) =>
      shopArcade({
        area: [from, 0, to, 18],
        walk: { name: walk, ...(from ? {} : { doors: [{ at: [0, 13] }], sides: { east: 'open' } }) },
        back: { deep: 8, shops: [{ sign: 'BİR' }, { sign: 'İKİ' }] },
      }).rows,
    [west, east] = [half(0, 24, 'west'), half(24, 48, 'east')],
    side = row => ({ cut: 'x', at: [24], parts: [west[row], east[row]] }),
    building = readBuilding({ name: 'Two', outline: outlineOf(48, 18), storeys: [{ height: 5, rooms: { cut: 'z', at: [8], parts: [side('back'), side('walk')] } }] }), // prettier-ignore
    names = building.rooms.map(({ name }) => name);
  assert.equal(names.length, 6);
  assert.equal(new Set(names).size, 6);
});

test('long fittings end inside the same cuts that divide a hall', () => {
  const { cuts, bays } = hallBays({ x: [-2, 4, 8], z: [1, 5, 11], gap: [0.5, 0.25] });
  assert.deepEqual(cuts, { x: [4], z: [5] });
  assert.deepEqual(bays, [
    { x: 1, z: 3, wide: 5.5, deep: 3.75 },
    { x: 1, z: 8, wide: 5.5, deep: 5.75 },
    { x: 6, z: 3, wide: 3.5, deep: 3.75 },
    { x: 6, z: 8, wide: 3.5, deep: 5.75 },
  ]);
  assert.throws(() => hallBays({ x: [2, 2], z: [0, 1] }), /span/);
});
