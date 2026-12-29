// The street door has a projecting sign. The marquee belongs to the dining room inside.
import assert from 'node:assert/strict';
import test from 'node:test';
import { TERRACE_FITTINGS, TERRACE_PLANTS } from '../examples/bilkent/data/food-terrace.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { turnedAbout } from '../math/plane/turned.js';
import plans, { around } from '../examples/bilkent/buildings/food-court.js';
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
  const { lamps, solids } = fitRoom({ ...shop, stairs: [], walls: [] }, outside, []);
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
