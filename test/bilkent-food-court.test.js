// The street door has a projecting sign. The marquee belongs to the dining room inside.
import assert from 'node:assert/strict';
import test from 'node:test';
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
