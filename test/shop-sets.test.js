/** The sets of a shop and whole shops made of them, goods laid out on what bears them, and the bins of a walk, which stand in no bench. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { shopArcade } from '../geometry/premises/shop-arcade.js';
import { fromFront } from '../geometry/rooms/dining-sets.js';
import { clothesHouse, counterHouse, madeBed, shelfHouse, sittingGroup, windowFigures } from '../geometry/rooms/shop-fitouts.js';
import { clothesWall, figures, goodsTables, islands, litBand, payDesk, wallBays } from '../geometry/rooms/shop-sets.js';

const RIGHT = Math.PI / 2;

// Every thing of a room with the box it fills, metres.
function thingsOf(size, rows) {
  const { wide, deep } = size,
    outline = [[0, 0], [0, deep], [wide, deep], [wide, 0]], // prettier-ignore
    plan = { name: 'shop', at: [0, 0], y: 0, outline, storeys: [{ height: 5, rooms: { name: 'shop', towards: '-z', doors: [{ at: [wide / 2, deep], wide: 1.4 }], ceiling: { surface: 'paint', high: 4.2 }, dressing: null, things: fromFront({ area: [0, 0, wide, deep], towards: '-z' }, rows) } }] }, // prettier-ignore
    house = readBuilding(plan),
    room = house.rooms[0],
    floor = buildCell(house, house.cells[0]).floors.get(room.id),
    { fits, missing } = fitRoom(house, room, floor, { detail: 1, isMarked: true }),
    corner = new Vector3();
  assert.deepEqual(missing, []);
  return fits.flatMap(({ marks, builders, matrix }) =>
    marks.map(({ name, from, to }) => {
      const [low, high] = [new Vector3().setScalar(Infinity), new Vector3().setScalar(-Infinity)];
      for (const [stuff, end] of Object.entries(to))
        for (let i = from[stuff] ?? 0; i < end; i++) {
          corner.fromArray(builders[stuff].positions, i * 3).applyMatrix4(matrix);
          low.min(corner);
          high.max(corner);
        }
      return { name, low, high };
    }),
  );
}

test('whole shops keep within their walls and leave the way in free', () => {
  const colors = [0x31405a, 0xe2dfd6],
    shops = {
      clothes: size =>
        clothesHouse({ ...size, colors, wears: [{ coat: 1, legs: 2 }], floor: ['rail', 'table', 'figures'], desk: { name: 'COATS' } }),
      shelves: size => shelfHouse({ ...size, stock: ['boxes', 'bottles'], head: { names: ['ONE', 'TWO'] } }),
      byTheDoor: size => shelfHouse({ ...size, stock: ['books'], pays: 'left' }),
      counters: size => counterHouse({ ...size, stock: ['boxes'], tables: [{ goods: 'folded' }, { thing: 'glassCase' }] }),
    };
  for (const [name, fit] of Object.entries(shops))
    for (const size of [
      { wide: 6, deep: 11 },
      { wide: 12, deep: 14 },
      { wide: 18, deep: 14 },
    ]) {
      // prettier-ignore
      const things = thingsOf(size, fit(size));
      assert.ok(things.length > 12, `${name}: ${things.length} things`);
      for (const { name: thing, low, high } of things) {
        const told = `${name} ${size.wide}: ${thing} ${low.toArray()} ${high.toArray()}`;
        assert.ok(low.x > 0 && high.x < size.wide && low.z > 0 && high.z < size.deep + 0.01, told);
        // before the door, in the middle of the front, two metres inwards
        const isInTheWay = low.x < size.wide / 2 + 0.7 && high.x > size.wide / 2 - 0.7 && high.z > size.deep - 2 && low.y < 2;
        assert.ok(!isInTheWay, `in the way in: ${told}`);
      }
    }
});

test('a run along a wall fills its length, bay by bay, with goods that take turns', () => {
  const rows = wallBays({
      at: [0.1, 5],
      turn: RIGHT,
      long: 6,
      each: 1.2,
      stock: ['shoes', 'boxes'],
      head: { names: ['A', ''], lit: [1, 2] },
    }),
    shelves = rows.filter(({ thing }) => thing === 'displayShelves'),
    bands = rows.filter(({ thing }) => thing === 'litBox');
  assert.deepEqual(shelves.map(({ goods, places }) => [goods, places.length]), [['shoes', 3], ['boxes', 2]]); // prettier-ignore
  const inwards = shelves.flatMap(({ places }) => places.map(([, v]) => v)).toSorted((a, b) => a - b);
  assert.ok(Math.abs(inwards[0] - 2.6) < 1e-9 && Math.abs(inwards.at(-1) - 7.4) < 1e-9);
  assert.deepEqual(bands.map(({ name, lit }) => [name?.text ?? null, lit]), [['A', 1], [null, 2]]); // prettier-ignore
  assert.equal(wallBays({ at: [0, 0], long: 2, head: null }).length, 1);
  assert.equal(litBand({ at: [0, 0], long: 3, y: 2 }).length, 1);
});

test('two rails hang over each other and a shelf stands between them', () => {
  const rows = clothesWall({ at: [0, 5], turn: RIGHT, long: 4.8, bays: ['rails', 'shelf'], colors: [1] }),
    rails = rows.filter(({ thing }) => thing === 'clothesRail');
  assert.equal(rails.length, 2);
  const [low, high] = rails;
  assert.ok(high.y > low.high && high.y + high.high < 2.2);
  assert.equal(rows.filter(({ thing }) => thing === 'displayShelves')[0].places.length, 1);
});

test('goods lie on their table and figures stand on their block', () => {
  const [table, goods] = goodsTables({ places: [[1, 1]], high: 0.7, goods: 'books' });
  assert.equal(goods.y, table.high);
  assert.ok(goods.wide < table.wide && goods.deep < table.deep);
  const [block, ...stood] = figures({ at: [2, 1], wears: [{ coat: 1 }, { coat: 2 }], block: { high: 0.3 } });
  assert.ok(stood.every(({ y }) => y === block.high));
  assert.ok(figures({ at: [2, 1], wears: [{}], block: null }).every(({ y }) => y === 0));
  // no figure before a door, wherever that is
  for (const door of [0, 0.5, 1])
    for (const { places } of windowFigures({ wide: 9, door, wears: [{}] }))
      for (const [u] of places) assert.ok(Math.abs(u - Math.min(7.5, Math.max(1.5, door * 9))) > 1);
});

test('runs to walk between, a desk before its wall, a bed and seats as at home', () => {
  const runs = islands({ places: [[2, 6, RIGHT], [5, 6, RIGHT]], long: 3.6, stock: ['boxes', 'bottles', 'tins'] }); // prettier-ignore
  assert.equal(runs.length, 3);
  assert.equal(runs.flatMap(({ places }) => places).length, 6);
  const desk = payDesk({ at: [5, 10], tills: 2, name: 'HERE' });
  assert.equal(desk[0].places.length, 2);
  assert.ok(desk[0].places.every(([, v]) => v < 9));
  assert.equal(payDesk({ at: [5, 10], wall: null }).length, 1);
  assert.equal(thingsOf({ wide: 8, deep: 8 }, [...madeBed({ at: [6, 7.9] }), ...sittingGroup({ at: [2.4, 4], turn: RIGHT })]).length, 11);
});

test('the bins of a walk stand between its benches', () => {
  for (const [long, seats, bins] of [
    [26, 14, 40],
    [60, 14, 40],
    [60, 14, 20],
    [14, 16, 40],
  ]) {
    // prettier-ignore
    const { rooms } = shopArcade({ area: [0, 0, long, 8], along: 'x', walk: { name: 'walk', dress: { seats, bins, grid: 0, lights: 0 } } }),
      at = thing => rooms.things.filter(row => row.thing === thing).flatMap(({ places }) => places.map(([x]) => x));
    assert.ok(at('sortingBins').length);
    for (const bin of at('sortingBins'))
      for (const bench of [...at('paddedBench')]) assert.ok(Math.abs(bin - bench) > 2.4, `${long}: ${bin} in the bench at ${bench}`);
  }
});
