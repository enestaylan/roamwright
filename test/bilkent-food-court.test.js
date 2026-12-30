// The street door has a projecting sign. The marquee belongs to the dining room inside.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRACE_FITTINGS, TERRACE_PLANTS } from '../examples/bilkent/data/food-terrace.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { turnedAbout } from '../math/plane/turned.js';
import plans, { around } from '../examples/bilkent/buildings/food-court.js';
import { SOUTH_INDOORS } from '../examples/bilkent/life/indoors-south.js';
import { SURFACE } from '../geometry/builder/city-surface.js';
import { columnsOf } from '../geometry/premises/building-solids.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';

const [court, shop] = plans.map(plan => readBuilding({ ...plan, at: [0, 0], turn: 0, y: 0 }));

test('the bookshop has ten high lights above two barred display windows and the projecting sign clears its doors', () => {
  const wall = shop.fronts.find(f => f.from[0] === 40.5 && f.to[0] === 40.5),
    door = wall.holes.find(h => h.kind === 'door'),
    sign = around[1].things.find(t => t.thing === 'shopSign'),
    high = wall.holes.filter(h => h.v0 > 3);
  assert.equal(high.length, 10);
  assert.equal(wall.holes.filter(h => h.guard).length, 2);
  assert.ok(high.every(h => !h.guard && h.v0 > sign.y + sign.high && h.v1 < shop.top));
  assert.ok(door.v1 < sign.y);
  assert.deepEqual(
    sign.lines.map(line => line.text),
    ['METEKSAN', 'KİTAP & KIRTASİYE'],
  );
  const outside = { id: null, name: 'outside', y: 0, told: { things: [sign], dressing: null } };
  const { lamps, solids, fits } = fitRoom({ ...shop, stairs: [], walls: [] }, outside, []);
  assert.equal(sign.of, 'glow');
  // The lamps alone make three small bright spots. The full board must read behind the dark enamel letters.
  assert.ok(fits.some(f => f.builders.flame?.drawn > 0));
  assert.equal(solids.length, 0);
  assert.equal(lamps.length, 1);
  assert.ok(lamps[0].x > 40.5 + sign.deep && Math.abs(lamps[0].z - 8.5) < 0.001);
});

test('the dining room marquee shines over the opening below the timber slats', () => {
  const corner = court.rooms.find(room => room.name === 'corner'),
    room = court.rooms.find(room => room.name === 'redHall'),
    entry = room.told.doors.find(d => d.to === corner.name),
    sign = corner.told.things.find(t => t.thing === 'shopSign'),
    canopy = corner.told.things.find(t => t.thing === 'doorCanopy'),
    cell = court.cells.find(c => c.id === corner.cell),
    { floors } = buildCell(court, cell),
    { lamps, fits } = fitRoom(court, corner, floors.get(corner.id));
  assert.equal(sign.lines[0].text, 'KIRAÇ');
  assert.equal(sign.places[0][0], entry.at[0]);
  assert.ok(sign.y > entry.high && sign.y + sign.high < canopy.high - 0.04);
  assert.ok(lamps.some(l => Math.abs(l.x - entry.at[0]) < 0.001 && l.z < entry.at[1] && l.y > entry.high));
  assert.ok(fits.some(f => f.builders.flame?.drawn > 0));
});

test('the street below the bookshop joins the terrace by fourteen grey steps between green rails', () => {
  const [upper, lower] = plans.map((plan, i) => groundAround(plan, around[i])),
    ground = layGround({
      rect: { x0: -96, z0: 288, x1: 0, z1: 384 },
      heightAt: () => plans[1].y,
      areas: [...upper.areas, ...lower.areas],
      flights: upper.flights,
    }),
    at = turnedAbout(...plans[0].at, plans[0].turn),
    foot = plans[1].y,
    top = plans[0].y + around[0].aprons[0].y,
    heights = Array.from({ length: 90 }, (_, i) => ground.heightAt(...at(46.35, 9 + i / 10)));
  assert.equal(heights[0], foot);
  assert.equal(heights.at(-1), top);
  assert.equal(new Set(heights.map(h => h.toFixed(4))).size, 15);
  assert.ok(heights.every((h, i) => !i || (h >= heights[i - 1] - 1e-6 && h - heights[i - 1] < 0.16)));
  assert.equal(upper.flights.find(f => f.steps === 14).rail.colour, around[0].decks.find(d => d.rail).rail.colour);
  assert.equal(ground.surfaceAt(...at(42, 8.5)), 'setts');
  assert.equal(ground.surfaceAt(...at(47, 30.9)), 'setts');
  for (const { x, z, kind } of [...TERRACE_FITTINGS, ...TERRACE_PLANTS]) {
    assert.equal(ground.surfaceAt(x, z), kind === 'bollard' ? 'setts' : 'grass');
    if (kind === 'floodlight') assert.ok(Math.abs(ground.heightAt(x, z) - top - 0.55) < 1e-6);
  }
});

test('terrace seats and tables clear the poles, the canopy and the approach to the six steps', () => {
  const {
      parasols: [shade],
      things,
    } = around[0],
    { solids } = layAround(court, { parasols: [shade] }),
    tables = things.find(t => t.thing === 'footTable'),
    chairs = things.filter(t => t.thing === 'shellChair').flatMap(t => t.places);
  assert.equal(solids.length, 12);
  assert.equal(chairs.length, 24);
  for (const [i, [x, z]] of shade.places.entries()) {
    assert.ok(x - shade.reach > 45.4 || z + shade.reach < 22.4 || z - shade.reach > 39);
    for (const [tx, tz] of shade.places.slice(i + 1)) assert.ok(Math.hypot(x - tx, z - tz) > shade.reach * 2);
    assert.ok(Math.abs(z - 30.9) > shade.reach);
    const [tx, tz] = tables.places[i];
    assert.ok(Math.hypot(x - tx, z - tz) > tables.wide / 2 + 0.27);
    for (const [cx, cz] of chairs) assert.ok(Math.hypot(x - cx, z - cz) > 0.65);
  }
});

test('the bookshop strips, book displays and browsing spots clear the round columns', () => {
  const room = shop.rooms.find(r => r.name === 'books'),
    { floors, lamps } = buildCell(
      shop,
      shop.cells.find(c => c.id === room.cell),
    ),
    { solids, fits } = fitRoom(shop, room, floors.get(room.id), { isStocked: true }),
    columns = columnsOf(room),
    stops = SOUTH_INDOORS['food-court'][1].flatMap(row => row.spots ?? row.line ?? []);
  assert.ok(columns.length && lamps.length && fits.some(f => f.stock.length));
  for (const post of columns) {
    assert.ok(post.round);
    const clear = (x, z, dx, dz) => Math.abs(x - post.x) > dx + post.wide / 2 || Math.abs(z - post.z) > dz + post.wide / 2;
    assert.ok(stops.every(([x, z]) => clear(x, z, 0.3, 0.3)));
    assert.ok(lamps.every(({ x, z }) => clear(x, z, room.lamps.size[0] / 2, room.lamps.size[1] / 2)));
    for (const { points } of solids)
      assert.ok(
        [0, 1].some(axis => {
          const centre = axis ? post.z : post.x;
          return points.every(p => p[axis] < centre - post.wide / 2) || points.every(p => p[axis] > centre + post.wide / 2);
        }),
      );
  }
});

test('the restaurant has a clear tiled aisle from the glazed opening between both banks of tables', () => {
  const room = court.rooms.find(r => r.name === 'redHall'),
    door = court.doors.find(d => d.kind === 'open' && d.glazed && d.x === 28 && d.z === 43.8),
    { still, moving } = hangDoor(door, court),
    { floors, faces } = buildCell(
      court,
      court.cells.find(c => c.id === room.cell),
    ),
    { solids, seats } = fitRoom(court, room, floors.get(room.id));
  assert.ok(still.clear.drawn && !moving.length);
  assert.deepEqual(new Set(seats.map(s => s.thing)), new Set(['tubChair', 'shellChair']));
  assert.ok(seats.every(s => s.desk > 0));
  const west = door.x - door.wide / 2,
    east = door.x + door.wide / 2;
  for (const { points } of solids) assert.ok(points.every(([x]) => x < west) || points.every(([x]) => x > east));
  const { position, along, kind, normal } = faces.parts();
  let tiles = 0;
  for (let i = 0; i < position.length / 3; i++) {
    if (kind[i * 4] !== SURFACE.tile || normal[i * 4 + 1] !== 127 || position[i * 3 + 1] !== room.y) continue;
    const x = position[i * 3],
      z = position[i * 3 + 2];
    assert.ok(x >= west - 1e-5 && x <= east + 1e-5);
    assert.ok(Math.abs(along[i * 2] - (x - z) * Math.SQRT1_2) < 1e-5);
    assert.ok(Math.abs(along[i * 2 + 1] - (x + z) * Math.SQRT1_2) < 1e-5);
    tiles++;
  }
  assert.ok(tiles);
});
