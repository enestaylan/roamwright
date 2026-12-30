import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { longArcade } from '../geometry/premises/long-arcade.js';
import { marketAisles, tillLine } from '../geometry/premises/market-aisles.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { hungBoard } from '../geometry/props/arcade-parts.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';

const outlineOf = (wide, long) => [[0, 0], [0, long], [wide, long], [wide, 0]], // prettier-ignore
  STOCK = [
    { board: 'ÇAY', goods: [{ form: 'carton', wide: 0.1, high: 0.2, deep: 0.07, color: 0x9c2414 }] },
    { board: 'UN', goods: [{ form: 'bag', wide: 0.18, high: 0.26, deep: 0.08, color: 0xe0a83a }] },
    { goods: [{ form: 'tin', wide: 0.08, high: 0.11, deep: 0.08, color: 0x3f6a8a }] },
  ],
  openAt = (building, room) => {
    const cell = building.cells.find(({ id }) => id === room.cell);
    return fitRoom(building, room, buildCell(building, cell).floors.get(room.id), { isStocked: true });
  };

// a supermarket in two pieces, a small grocer's in one, and one whose shelves run the other way
const MARKETS = [
  { wide: 30, long: 40, aisles: { first: 6, every: 3.1, count: 7, blocks: [8, 21], long: 10 }, tills: { first: 7, every: 2.6, count: 6, at: 31, shut: [1, 4], past: 5 }, door: [15, 40] }, // prettier-ignore
  { wide: 14, long: 20, aisles: { first: 3.4, every: 2.8, count: 3, blocks: [6], long: 6, boards: null }, tills: { first: 4, every: 2.8, count: 2, at: 13, past: 4 }, door: [7, 20] }, // prettier-ignore
  { wide: 40, long: 30, aisles: { first: 6, every: 3.1, count: 7, blocks: [8, 21], long: 10, along: 'x' }, tills: { first: 7, every: 2.6, count: 6, at: 31, along: 'z', past: 5 }, door: [40, 15] }, // prettier-ignore
];

test('shelves and tills by rule leave every way through a market open, and somebody at each open till', () => {
  for (const { wide, long, aisles: told, tills: line, door } of MARKETS) {
    const aisles = marketAisles({ ...told, stock: STOCK }),
      tills = tillLine(line),
      building = readBuilding({
        ...{ name: 'Market', outline: outlineOf(wide, long) },
        storeys: [
          {
            height: 5,
            rooms: { name: 'market', things: [...aisles.things, ...tills.things], doors: [{ at: door, wide: 2.4, leaves: 2 }] },
          },
        ],
      }),
      ways = [...aisles.ways, ...tills.ways],
      { solids } = openAt(building, building.rooms[0]),
      [people] = peopleIndoors(building, [{ room: 'market', does: 'shop', share: 0.3, along: ways }]);
    assert.equal(aisles.aisles.length, told.count - 1);
    assert.ok(solids.length >= told.count * told.blocks.length + line.count);
    for (const [from, to] of ways)
      for (let k = 0; k <= 20; k++) {
        const [x, z] = [0, 1].map(axis => from[axis] + ((to[axis] - from[axis]) * k) / 20);
        assert.ok(people.isFree(x, z), `one walks at ${x.toFixed(1)}, ${z.toFixed(1)} of ${wide} by ${long}`);
      }
    assert.equal(people.queues.length, line.count - (line.shut?.length ?? 0), 'a line before each open till');
    const boards = aisles.things.filter(({ thing }) => thing === 'aisleBoard');
    assert.equal(boards.length > 0, told.boards !== null);
  }
});

test('a numbered aisle keeps its number across a crossing and leaves room for words on both faces', () => {
  for (const along of ['x', 'z']) {
    const rows = marketAisles({
        ...MARKETS[0].aisles,
        count: 3,
        along,
        firstNumber: 11,
        numberStep: -1,
        stock: [STOCK[0], STOCK[1], STOCK[0], STOCK[0]],
        boards: { wide: 2 },
      }),
      signs = rows.things.filter(row => row.thing === 'aisleBoard');
    assert.deepEqual(
      signs.map(row => row.number.text),
      ['11', '10', '10'],
    );
    assert.deepEqual(
      signs.map(row => row.places[0][along === 'x' ? 0 : 1]),
      [14.5, 13.4, 15.6],
    );
    assert.deepEqual(
      signs.map(row => row.words.text),
      ['ÇAY', 'UN', 'ÇAY'],
    );
    const { wide, board, number, words } = signs[0],
      { ends, lines } = hungBoard(new GeometryBuilder(), { wide, ...board });
    assert.equal(ends.length, 2);
    for (const [i, end] of ends.entries()) {
      assert.equal(end.wide, number.fit);
      assert.equal(lines[i].wide, words.fit);
      assert.ok(end.at.elements[12] + number.fit / 2 < lines[i].at.elements[12] - words.fit / 2);
      assert.equal(Math.sign(end.at.elements[14]), i ? -1 : 1);
    }
  }
});

test('a long walk is cut into open stretches, each with its own shops, and a way through between them', () => {
  const shops = (...signs) => signs.map(sign => ({ sign }));
  for (const [along, area, at, back] of [
    ['x', [0, 8, 90, 16], [30, 60], [shops('BİR', 'İKİ'), [{ name: 'gap', wide: 5, passage: ['yard'] }, { sign: 'ÜÇ' }], shops('DÖRT')]],
    ['z', [8, 0, 16, 60], [25], [shops('BİR'), { shops: shops('İKİ', 'ÜÇ', 'DÖRT') }]],
    ['x', [0, 8, 40, 14], [], [shops('BİR', 'İKİ')]],
  ]) {
    // prettier-ignore
    const isX = along === 'x',
      { walk, stretches, shops: laid } = longArcade({ name: 'street', along, area, at, back: { deep: 8, shops: back }, own: { street1: { doors: [{ at: isX ? [0, 11] : [11, 0] }] } } }),
      cutBy = (axis, lines, parts) => (parts.length > 1 ? { cut: axis, at: lines, parts } : parts[0]),
      hasYard = at.length === 2,
      rooms = { cut: isX ? 'z' : 'x', at: hasYard ? [2, 8] : [8], parts: [...(hasYard ? [{ name: 'yard' }] : []), cutBy(along, at, stretches.map(stretch => stretch.back)), walk] },
      building = readBuilding({ name: 'Street', outline: outlineOf(area[2], area[3]), storeys: [{ height: 6, rooms }] }),
      open = building.walls.filter(({ kind }) => kind === 'open').length;
    assert.equal(stretches.length, at.length + 1);
    assert.equal(building.rooms.length, stretches.length + laid.length + (hasYard ? 1 : 0));
    assert.ok(open >= at.length + laid.length + (hasYard ? 1 : 0), 'each stretch is open to the next, and each shop to its stretch');
    for (const room of building.rooms.filter(({ name }) => name.startsWith('street'))) assert.ok(openAt(building, room), room.name);
  }
  assert.throws(() => longArcade({ name: 'street', area: [0, 0, 40, 8], own: { street3: {} } }), /no stretch "street3"/);
});

test('a mat lies inside each door of a walk, within it', () => {
  for (const door of [
    [0, 4],
    [40, 4],
    [12, 8],
  ]) {
    // prettier-ignore
    const { walk } = longArcade({ name: 'hall', area: [0, 0, 40, 8], own: { hall1: { doors: [{ at: door, wide: 2 }] } } }),
      mats = walk.things.filter(({ thing }) => thing === 'doormat');
    assert.equal(mats.length, 1);
    const [x, z] = mats[0].places[0];
    assert.ok(x > 0.8 && x < 39.2 && z > 0.8 && z < 7.2, `${x}, ${z}`);
    assert.ok(Math.hypot(x - door[0], z - door[1]) < 2);
  }
});
