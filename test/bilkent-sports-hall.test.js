// A tall box over the court, its raked stand and the passage behind it, and a low wing round its east and south.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cabinetSize } from '../geometry/towns/service-things.js';
import { COURT_BORDERS, COURT_FLOWERS, COURT_FITTINGS } from '../examples/bilkent/data/sports-garden.js';
import { turnedAbout } from '../math/plane/turned.js';
import { lampsOf } from '../rendering/towns/street-light-map.js';
import plan, { around } from '../examples/bilkent/buildings/sports-hall.js';
import { ANNEX, COURT_ROOF, UP, roofAt } from '../examples/bilkent/around/sports-hall.js';
import { INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { peopleIndoors } from '../motion/towns/people-indoors.js';
import { CENTRE, STAND } from '../examples/bilkent/data/sports-court.js';
import { HOUSES } from '../examples/bilkent/data/houses.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids, railsOf } from '../geometry/premises/building-solids.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { insidePolygon } from '../math/plane/polygon.js';

const LEFT = Math.PI / 2,
  hall = readBuilding({ ...plan, at: [0, 0], turn: 0, y: 0 });
const slabs = buildingSolids(hall).filter(s => s.floor);
const levels = (x, z) =>
  slabs
    .filter(s => insidePolygon(s.points, x, z))
    .map(s => s.y1)
    .sort((a, b) => a - b);

test('the box rises over the court and the passage behind the stand, the wing lies low round its east and south', () => {
  assert.equal(hall.top, COURT_ROOF);
  assert.equal(levels(9, 16).length, 2, 'one tall room');
  assert.deepEqual(levels(27.6, 14).slice(0, 2), [0, UP], 'a passage below and one above');
  assert.equal(levels(40, 20).at(-1), ANNEX);
  assert.equal(levels(24, 38).at(-1), ANNEX);
  assert.equal(levels(5, 37).at(-1), UP, 'the south-west corner has one storey');
  const house = HOUSES.find(h => h.file === 'sports-hall');
  assert.ok(Math.abs(house.storeys.reduce((a, h) => a + h, 0) - hall.top) < 0.001);
  const vents = around.things.filter(t => t.thing === 'ventHood' || t.thing === 'roofUnit');
  for (const t of vents) for (const [x, z] of t.places) assert.equal(levels(x, z).at(-1), t.y);
  assert.ok(vents.some(t => t.y === ANNEX && t.y + t.high > hall.top));
});

test('five groups of west lights lie between four piers, and no drain runs across a pane', () => {
  const wall = hall.fronts.find(f => f.from[0] === 0 && f.to[0] === 0 && f.storeys.includes(1)),
    piers = wall.words.piers;
  assert.equal(wall.holes.length, 5);
  assert.equal(piers.at.length, 4);
  const pipes = around.things.filter(t => t.thing === 'drainpipe').flatMap(t => t.places);
  for (const h of wall.holes) {
    assert.deepEqual(h.panes, [6, 2]);
    assert.ok(h.v0 > 5 && h.v1 - h.v0 > 2);
    assert.ok(piers.at.every(at => at + piers.width / 2 < h.u0 || at - piers.width / 2 > h.u1));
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
  assert.equal(bays.length, 5);
  assert.ok(bays.every(h => h.u1 - h.u0 > 3.8 && h.v1 - h.v0 > 3.6));
  const bench = around.things.find(t => t.thing === 'slattedBench');
  const seat = bench.places[0];
  const apron = around.aprons.find(a => insidePolygon(a.outline, seat.x, seat.z));
  assert.equal(apron.y, seat.y);
  for (const side of [-1, 1]) assert.ok(insidePolygon(apron.outline, seat.x, seat.z + side * 0.93));
});

const court = hall.rooms.find(r => r.name === 'court' && !r.over),
  fitted = fitRoom(
    hall,
    court,
    buildCell(
      hall,
      hall.cells.find(c => c.id === court.cell),
    ).floors.get(court.id),
  ),
  over = (x, z) => fitted.solids.filter(({ points }) => insidePolygon(points, x, z));

test('the stand climbs from its parapet to the upper passage, whose rail is open where its aisles arrive', () => {
  const { hall: stand } = court.told,
    top = stand.base + (stand.rows - 1) * stand.rise;
  assert.ok(Math.abs(top - UP) < 1e-9);
  const rails = railsOf(hall).filter(({ from, to, y }) => y === UP && Math.abs(from[0] - 26) < 0.01 && Math.abs(to[0] - 26) < 0.01),
    isRailed = z => rails.some(({ from, to }) => z > Math.min(from[1], to[1]) && z < Math.max(from[1], to[1]));
  for (const [from, to] of STAND.aisles) {
    const z = (from + to) / 2;
    assert.ok(!isRailed(z), `a way at ${z}`);
    const floor = over(25.8, z).find(each => each.floor);
    assert.ok(Math.abs(floor.y1 - UP) < 0.01, 'level with the passage');
  }
  assert.ok(isRailed(16) && isRailed(30.5));
  assert.ok(fitted.seats.filter(({ thing }) => thing === 'grandstand').length > 300);
});

test('all nine rows of seats remain in use and are reached from the gallery in the placed building', () => {
  const placed = readBuilding(plan),
    crowds = peopleIndoors(placed, INDOORS_HERE['sports-hall'], { seed: 7 }),
    stand = crowds.filter(({ stays, heightAt }) => {
      const levels = stays.flatMap(({ spots }) => spots.map(({ x, z }) => heightAt(x, z)));
      return new Set(levels.map(y => y.toFixed(2))).size === court.told.hall.rows;
    });
  const seats = fitted.seats.filter(({ thing }) => thing === 'grandstand');
  assert.equal(stand.flatMap(({ stays }) => stays.flatMap(({ spots }) => spots)).length, seats.length);
  for (const { doors, heightAt, count } of stand) {
    assert.ok(count > 0 && doors.length > 0);
    for (const { x, z } of doors) assert.ok(Math.abs(heightAt(x, z) - placed.y - UP) < 0.01);
  }
});

test('tables, lamps and whoever plays have room under the high end of the stand', () => {
  const { things } = court.told,
    lowest = (x, z) =>
      Math.min(
        ...over(x, z)
          .filter(each => each.floor)
          .map(({ y0 }) => y0),
      );
  for (const { places } of things.filter(({ thing }) => thing === 'tableTennis'))
    for (const [x, z] of places) {
      assert.ok(lowest(x - 0.76, z) > 2.2, `a head clears the slab at ${z}`);
      const legs = over(x, z).filter(({ floor, y0 }) => !floor && y0 < 1);
      assert.ok(legs.length <= 1, 'nothing but the table itself stands there');
    }
  const lamp = things.find(({ thing }) => thing === 'ceilingBox');
  for (const [x, z] of lamp.places) assert.ok(lowest(x, z) > lamp.y - 0.02, 'it hangs below the slab');
});

test('the hoops hang over the ends of the court, and the run-off is as broad as in the photograph', () => {
  const { x, z } = CENTRE,
    hoops = court.told.things.filter(({ thing }) => thing === 'wallHoop');
  assert.ok(Math.abs(z - 14 - 2.15) < 0.01 && Math.abs(z + 14 - 30.15) < 0.01);
  for (const { reach, places } of hoops) {
    const [[hx, hz, yaw]] = places,
      board = hz + Math.cos(yaw) * reach;
    assert.equal(hx, x);
    assert.ok(Math.abs(Math.abs(board - z) - 12.8) < 0.02, 'the board 1.2 m within the end line');
  }
  assert.ok(x + 7.5 < STAND.front - 1.3, 'clear before the stand');
});

test('ducts and trusses hang in the hall between the lamps without crossing one another', () => {
  const lid = hall.rooms.find(r => r.name === 'court' && r.storey === 2),
    lines = lid.told.ceiling.beams.map(({ line }) => line[0][1]),
    [branches, trunks] = [0, LEFT].map(turn =>
      lid.told.things.flatMap(({ places, wide, long }) => places.filter(p => p[2] === turn).map(([x, z]) => ({ x, z, wide, long }))),
    );
  for (const { z, wide } of branches) for (const line of lines) assert.ok(Math.abs(z - line) > wide / 2 + 0.3);
  for (const { x, long } of branches) assert.ok(x + long / 2 <= trunks[0].x - trunks[0].wide / 2 + 0.01 && x - long / 2 > 0.35);
  assert.ok(lid.y + lid.told.things[0].y < roofAt(0) - 0.3);
});

test('the scoreboard hangs before the middle lights with the three banners below it', () => {
  const air = hall.rooms.find(r => r.name === 'court' && r.storey === 1),
    board = air.told.things.find(t => t.thing === 'pointsBoard'),
    flags = court.told.things.filter(t => t.thing === 'wallBanner'),
    west = hall.fronts.find(f => f.from[0] === 0 && f.to[0] === 0 && f.storeys.includes(1));
  assert.equal(flags.length, 3);
  assert.ok(flags.every(t => t.y < UP + board.y && t.y - t.long > 1.25));
  const middle = west.holes[2];
  assert.ok(board.places[0][1] > middle.u0 && board.places[0][1] < middle.u1);
});

test('one comes to the conditioning room from the landing through a glazed door, past nothing that stands in the way', () => {
  for (const name of ['fitness', 'machines']) {
    const room = hall.rooms.find(r => r.name === name),
      door = hall.doors.find(d => [d.a, d.b].includes(room.id) && d.glazed),
      { solids } = fitRoom(
        hall,
        room,
        buildCell(
          hall,
          hall.cells.find(c => c.id === room.cell),
        ).floors.get(room.id),
      ),
      way = door.z > 30 ? 1 : -1;
    for (let far = 0.3; far < 1.6; far += 0.2)
      assert.ok(
        !solids.some(({ points, y0 }) => y0 < room.y + 1.5 && insidePolygon(points, door.x, door.z + way * far)),
        `${name}, ${far}`,
      );
  }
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

test('a net hangs between the tables and the passage, and leaves room to pass and to come round its end', () => {
  const passage = hall.rooms.find(r => r.name === 'corridor'),
    net = passage.told.things.find(({ thing }) => thing === 'ballNet'),
    [[x, z]] = net.places,
    { ceiling, height } = passage;
  assert.ok(net.high <= Math.min(ceiling?.high ?? Infinity, height - 0.3), 'below the ceiling');
  assert.ok(29.2 - x > 3 && x > 25.8, 'at the edge of the passage, a metre and more beside those who walk along its middle');
  assert.ok(z - net.wide / 2 > 0.35, 'it begins at the wall');
  const tables = court.told.things.find(({ thing }) => thing === 'tableTennis').places;
  assert.ok(tables.some(([, at]) => at > z - net.wide / 2 && at < z + net.wide / 2));
  assert.ok(z + net.wide / 2 < Math.max(...tables.map(([, at]) => at)), 'one comes in past its end');
});

test('the machine room has a bank on each side of the full approach from the landing', () => {
  const room = hall.rooms.find(r => r.name === 'machines'),
    entry = hall.doors.find(d => [d.a, d.b].includes(room.id) && d.glazed),
    banks = room.told.things.filter(t => t.thing === 'stackMachine').flatMap(t => t.places),
    { solids } = fitRoom(
      hall,
      room,
      buildCell(
        hall,
        hall.cells.find(c => c.id === room.cell),
      ).floors.get(room.id),
    );
  for (const side of [-1, 1]) {
    const beside = banks.filter(([x]) => (x - entry.x) * side > 0 && Math.abs(x - entry.x) <= 4);
    for (const z of [19, 21, 23])
      assert.ok(
        beside.some(([, at]) => Math.abs(at - z) <= 1),
        `bank ${side} at ${z}`,
      );
  }
  for (let z = 18; z < entry.z - 0.2; z += 0.15) {
    for (let dx = -1.2; dx <= 1.2; dx += 0.15) {
      assert.ok(!solids.some(({ points, y0 }) => y0 < room.y + 1.9 && insidePolygon(points, entry.x + dx, z)), `aisle ${dx}, ${z}`);
    }
  }
});
