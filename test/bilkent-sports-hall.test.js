// The court is a single tall room. The gallery and the gym have a lower roof along its east side.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cabinetSize } from '../geometry/towns/service-things.js';
import { COURT_BORDERS, COURT_FLOWERS, COURT_FITTINGS } from '../examples/bilkent/data/sports-garden.js';
import { turnedAbout } from '../math/plane/turned.js';
import { lampsOf } from '../rendering/towns/street-light-map.js';
import plan, { around } from '../examples/bilkent/buildings/sports-hall.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { ceilingOf } from '../geometry/premises/plan-rooms.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { insidePolygon } from '../math/plane/polygon.js';

const hall = readBuilding({ ...plan, at: [0, 0], turn: 0, y: 0 });
const slabs = buildingSolids(hall).filter(s => s.floor);
const levels = (x, z) =>
  slabs
    .filter(s => insidePolygon(s.points, x, z))
    .map(s => s.y1)
    .sort((a, b) => a - b);

test('the court is clear to its high roof and the plant stands on the two different roof levels', () => {
  const court = hall.cells.find(c => c.rooms[0].name === 'court');
  const { lamps } = buildCell(hall, court);
  assert.ok(lamps.length && lamps.every(l => l.y > hall.top - 1));
  assert.deepEqual(levels(13, 20.6), [0, hall.top]);
  const [ground, gallery, low] = levels(27.6, 19);
  assert.equal(ground, 0);
  assert.equal(gallery, 4.2);
  assert.ok(hall.top - low > 3);
  const house = HOUSES.find(h => h.file === 'sports-hall');
  assert.ok(Math.abs(house.storeys.reduce((a, h) => a + h, 0) - hall.top) < 0.001);
  const vents = around.things.filter(t => t.thing === 'ventHood' || t.thing === 'roofUnit');
  for (const t of vents) for (const [x, z] of t.places) assert.equal(levels(x, z).at(-1), t.y);
  assert.ok(vents.some(t => t.y === low && t.y + t.high > hall.top));
});

test('the four west grids lie between piers and no drain runs across a pane', () => {
  const wall = hall.fronts.find(f => f.from[0] === 0 && f.to[0] === 0);
  const pitch = wall.length / 4;
  assert.equal(wall.holes.length, 4);
  const pipes = around.things.filter(t => t.thing === 'drainpipe').flatMap(t => t.places);
  for (const [i, h] of wall.holes.entries()) {
    assert.deepEqual(h.panes, [6, 2]);
    assert.ok(h.v0 > 5 && h.v1 - h.v0 > 2);
    assert.ok(h.u0 > i * pitch + wall.words.piers.width / 2 && h.u1 < (i + 1) * pitch - wall.words.piers.width / 2);
    assert.ok(pipes.every(([x, z]) => x !== 0 || z + 0.06 < h.u0 || z - 0.06 > h.u1));
  }
});

test('the four east doors open on the correct side of the street level with rails along each flight', () => {
  const doors = hall.doors.filter(d => d.isOuter && !d.barred);
  assert.equal(doors.length, 4);
  for (const door of doors) {
    const level = [...around.decks, ...around.areaways].find(a => insidePolygon(a.outline, door.x + door.nx, door.z + door.nz));
    assert.equal(level.y, door.y);
  }
  for (const flight of around.flights) assert.ok(flight.rail.at.length >= 2);
});

test('each full-height bay fits between partitions and the upper bench rests on its level paving', () => {
  const east = hall.fronts.find(f => f.from[0] === 44.6 && f.to[0] === 44.6);
  const bays = east.holes.filter(h => h.kind === 'window' && h.storey === 1);
  assert.equal(bays.length, 4);
  assert.ok(bays.every(h => h.u1 - h.u0 > 4 && h.v1 - h.v0 > 3.6));
  const bench = around.things.find(t => t.thing === 'slattedBench');
  const seat = bench.places[0];
  const apron = around.aprons.find(a => insidePolygon(a.outline, seat.x, seat.z));
  assert.equal(apron.y, seat.y);
  for (const side of [-1, 1]) assert.ok(insidePolygon(apron.outline, seat.x, seat.z + side * 0.93));
});

test('overhead steel and ducts span the rooms between the lights without crossing one another', () => {
  for (const name of ['court', 'fitness']) {
    const room = hall.rooms.find(r => r.name === name && r.told.things?.some(t => t.thing === 'ceilingTruss')),
      { lamps, floors } = buildCell(
        hall,
        hall.cells.find(cell => cell.id === room.cell),
      ),
      floor = floors.get(room.id).flat(),
      along = name === 'court' ? 0 : 1,
      across = 1 - along,
      spans = [];
    assert.ok(lamps.length);
    for (const t of room.told.things.filter(t => ['ceilingTruss', 'airDuct'].includes(t.thing))) {
      assert.ok(Math.abs(t.y - ceilingOf(room)) < 1e-6);
      for (const [x, z, turn] of t.places) {
        assert.equal(turn, (along * Math.PI) / 2);
        const middle = [x, z][along],
          centre = [x, z][across],
          half = t.wide / 2 + 0.03;
        const ends = floor.map(p => p[along]);
        assert.ok(Math.abs(middle - t.long / 2 - Math.min(...ends)) < 1e-5);
        assert.ok(Math.abs(middle + t.long / 2 - Math.max(...ends)) < 1e-5);
        for (const lamp of lamps) assert.ok(Math.abs(centre - [lamp.x, lamp.z][across]) > half + 0.63);
        for (const span of spans) assert.ok(Math.abs(centre - span.centre) > half + span.half);
        spans.push({ centre, half });
      }
    }
    assert.ok(spans.length >= 6);
  }
});

test('the scoring wall carries its three banners below the board and clear of the west windows', () => {
  const { things } = hall.rooms.find(r => r.name === 'court').told,
    board = things.find(t => t.thing === 'pointsBoard'),
    flags = things.filter(t => t.thing === 'wallBanner'),
    west = hall.fronts.find(f => f.from[0] === 0 && f.to[0] === 0);
  assert.equal(flags.length, 3);
  assert.ok(flags.every(t => t.y < board.y && t.y - t.long > 1.25));
  assert.ok(west.holes.every(h => h.v0 > board.y + board.high));
  assert.ok(Math.abs(board.places[0][1] - west.length / 2) < 1e-6);
});

test('both flower borders clear the south stair and its lamp shines over the steps', () => {
  const south = around.flights.find(row => row.to[1] === 29.4);
  const local = turnedAbout(0, 0, -plan.turn);
  const fromSite = (x, z) => local(x - plan.at[0], z - plan.at[1]);
  const outer = south.width / 2 + south.cheeks.width;
  const ends = COURT_BORDERS.map(({ points }, i) => {
    assert.ok(COURT_FLOWERS[i].points.every(p => insidePolygon(points, ...p)));
    const offsets = points.map(p => fromSite(...p)[1] - south.to[1]);
    assert.ok(offsets.every(d => Math.abs(d) > outer && Math.sign(d) === Math.sign(offsets[0])));
    return Math.sign(offsets[0]);
  });
  assert.deepEqual(ends.sort(), [-1, 1]);
  const lamps = lampsOf(COURT_FITTINGS);
  assert.equal(lamps.length, 2);
  assert.ok(
    lamps.some(({ x, z }) => {
      const [u, v] = fromSite(x, z);
      return u > south.to[0] && u < south.from[0] && Math.abs(v - south.to[1]) < south.width / 2;
    }),
  );
});

test('both backed benches and the cabinet are on the lawn beside the lower entrance rail', () => {
  const bench = around.things.find(t => t.thing === 'settle');
  const lawn = around.aprons.find(a => a.surface === 'grass');
  const [first, last] = bench.places;
  const cabinet = COURT_FITTINGS.find(f => f.kind === 'cabinet'),
    box = { ...cabinet, ...cabinetSize(cabinet) };
  const [u, v] = turnedAbout(0, 0, -plan.turn)(box.x - plan.at[0], box.z - plan.at[1]);
  assert.ok(first.z + bench.wide / 2 < v - box.wide / 2 && v + box.wide / 2 < last.z - bench.wide / 2);
  for (const seat of bench.places) assert.equal(seat.y, lawn.y);
  for (const { x, z, wide, deep } of [{ ...box, x: u, z: v }, ...bench.places.map(place => ({ ...bench, ...place }))]) {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        assert.ok(insidePolygon(lawn.outline, x + (side * deep) / 2, z + (end * wide) / 2));
      }
  }
});
