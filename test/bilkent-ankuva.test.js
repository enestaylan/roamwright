import assert from 'node:assert/strict';
import test from 'node:test';

import { escalators, gallery, hall } from '../examples/bilkent/ankuva/hall.js';
import { around } from '../examples/bilkent/ankuva/outside.js';
import { EAST, entrances, LOWER, shape, SOUTH, UPPER } from '../examples/bilkent/ankuva/shape.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { archSize } from '../geometry/props/arch-sign.js';
import { furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { EYE, goTo, visit } from './visit-building.js';

// Leave out the shops around the hall. Heights are relative to the entry storey.
const plan = {
  ...shape,
  at: [0, 0],
  y: 0,
  turn: 0,
  storeys: [
    { height: 4, rooms: { name: 'cellar' } },
    { height: LOWER, rooms: { ...hall, doors: Object.values(entrances) }, stairs: escalators },
    { height: UPPER, rooms: gallery },
  ],
};
test('Ankuva’s sign reaches both piers and hangs clear of the walk and the beam', () => {
  const building = readBuilding(plan),
    stands = layAround(building, around),
    faces = new CityFaces(),
    sign = stands.things.find(row => row.thing === 'archSign'),
    { wide, deep, high } = archSize(sign),
    [[x, z]] = sign.places,
    { grades } = groundAround(plan, around),
    heightAt = workedHeights({ heightAt: () => -1, grades });
  stands.build(faces, new CityFaces({ panes: true }));
  assert.ok(faces.faces > 0 && buildOutside(building).faces.faces > 0);
  assert.equal(x, EAST);
  assert.equal(sign.text, 'ANKUVA');
  assert.ok(sign.y >= 3);
  const { solids } = stands;
  for (const side of [-1, 1]) {
    const end = x + (side * wide) / 2;
    for (const at of [z, z + deep]) {
      const pier = solids.find(p => !p.floor && insidePolygon(p.points, end + side * 0.001, at));
      assert.ok(pier && pier.y1 > sign.y + high);
      assert.ok(!insidePolygon(pier.points, end - side * 0.001, at));
    }
  }
  assert.ok(solids.some(p => p.floor && insidePolygon(p.points, x, z) && p.y0 > sign.y + high));
  assert.ok(!solids.some(p => p.floor && insidePolygon(p.points, x, SOUTH + 1)));
  for (const { points, y0, floor } of solids) {
    if (!floor) for (const [px, pz] of points) assert.ok(Math.abs(heightAt(px, pz) - y0) < 0.001, 'foot on paving');
  }
});

test('each automatic doorway has a clear route from beyond the restaurant terraces and back', () => {
  const { building, actor, land } = visit(plan, around),
    room = startRoom('court', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS }),
    { grades } = groundAround(plan, around),
    heightAt = workedHeights({ heightAt: () => -1, grades });
  furnishRows(room, around.things);
  assert.equal(building.doors.length, 4);
  for (const door of building.doors) {
    const { x, z, ways } = door;
    assert.equal(door.kind, 'sliding');
    assert.ok(Math.abs(ways[0].off) < 1e-6);
    const from = [x, SOUTH + 15],
      to = [x, z - 2];
    land.y = heightAt(...from);
    for (let at = z + 0.1; at <= from[1]; at += 0.2) assert.ok(Math.abs(heightAt(x, at) - land.y) < 0.001);
    for (const item of room.solid) {
      const depth = item.r ?? item.hx * Math.abs(Math.sin(item.rot)) + item.hz * Math.abs(Math.cos(item.rot));
      if (item.z - depth > from[1] || item.z + depth < to[1]) continue;
      const extent = item.r ?? item.hx * Math.abs(Math.cos(item.rot)) + item.hz * Math.abs(Math.sin(item.rot));
      assert.ok(Math.abs(x - item.x) > extent + 0.65, `blocked at ${x} by ${item.x},${item.z}`);
    }
    for (const fly of [false, true]) {
      actor.place(...from, 0);
      actor.player.y = EYE + land.y;
      assert.ok(goTo(actor, to, { fly, seconds: 10 }) && goTo(actor, from, { fly, seconds: 10 }), `through ${x} flying=${fly}`);
    }
  }
});

test('the two escalators reach the bridge under the skylight, with a way between them below', () => {
  const { building, actor } = visit(plan, around),
    well = building.rooms.find(room => room.name === 'well'),
    { lantern } = well;
  assert.equal(well.under.name, 'hall');
  assert.equal(building.stairs.length, 2);
  assert.ok(lantern.barrel.long > 50 && lantern.top > LOWER + UPPER + 2);
  for (const stair of building.stairs) {
    assert.equal(stair.above, well.id);
    assert.equal(stair.moving.lanes, 1);
    const [{ from, to }] = stair.flights;
    const foot = [from[0] - 2, from[1]],
      bridge = [to[0] + 2, to[1]];
    actor.place(...foot, 0);
    actor.player.y = EYE;
    assert.ok(goTo(actor, bridge, { seconds: 12 }), `up from ${foot} to ${bridge}`);
    assert.ok(Math.abs(actor.player.y - EYE - LOWER) < 0.1, `off the bridge at ${actor.player.y}`);
    assert.ok(goTo(actor, foot, { seconds: 12 }), `down from ${bridge} to ${foot}`);
    assert.ok(Math.abs(actor.player.y - EYE) < 0.1);
  }
  actor.place(87, 35, 0);
  actor.player.y = EYE;
  assert.ok(goTo(actor, [101, 35], { seconds: 12 }));
  assert.ok(Math.abs(actor.player.y - EYE) < 0.1);
});
