import assert from 'node:assert/strict';
import test from 'node:test';

import { escalators, groundRooms, upperRooms } from '../examples/bilkent/ankuva/hall.js';
import { around } from '../examples/bilkent/ankuva/outside.js';
import { EAST, LOWER, shape, SOUTH, UPPER } from '../examples/bilkent/ankuva/shape.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { archSize } from '../geometry/props/arch-sign.js';
import { furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { columnsOf, railsOf } from '../geometry/premises/building-solids.js';
import { laidFloor } from '../geometry/premises/floor-stripes.js';
import { ceilingParts, lampPlaces } from '../geometry/premises/room-ceiling.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { EYE, goTo, visit } from './visit-building.js';

// Heights are relative to the entry storey.
const plan = {
  ...shape,
  at: [0, 0],
  y: 0,
  turn: 0,
  storeys: [
    { height: 4, rooms: { name: 'cellar' } },
    { height: LOWER, rooms: groundRooms(), stairs: escalators },
    { height: UPPER, rooms: upperRooms() },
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
      to = [x, 35];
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
      assert.ok(goTo(actor, to, { fly, seconds: 22 }) && goTo(actor, from, { fly, seconds: 22 }), `through ${x} flying=${fly}`);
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

test('steel piers line both walks, the square tiles fill the street without overlap and the shop lights have a soffit', () => {
  const building = readBuilding(plan),
    named = name => building.rooms.find(room => room.name === name),
    hall = named('hall'),
    gallery = named('gallery'),
    posts = columnsOf(hall),
    laid = laidFloor(hall.parts, hall.floor),
    area = laid.flatMap(row => row.parts).reduce((sum, part) => sum + polygonArea(part), 0);
  assert.equal(posts.length, 22);
  assert.deepEqual(
    columnsOf(gallery).map(post => post.points),
    posts.map(post => post.points),
  );
  for (const { points, round } of posts) {
    assert.ok(round);
    for (const room of [hall, gallery]) for (const [x, z] of points) assert.ok(room.parts.some(part => insidePolygon(part, x, z)));
  }
  assert.ok(Math.abs(area - hall.area) < 0.001, `${area} instead of ${hall.area}`);
  const tile = x => laid.filter(({ parts }) => parts.some(part => insidePolygon(part, x, 30.71))).map(({ stuff }) => stuff.colour);
  assert.deepEqual(tile(33.72), tile(32.7));
  assert.deepEqual(tile(33.16), [hall.floor.colour]);
  assert.equal(new Set([...tile(33.72), ...tile(33.16), ...tile(35.28)]).size, 3);
  for (const name of ['northLights', 'southLights']) {
    const room = named(name),
      lamps = lampPlaces(room, ceilingParts(building, room));
    assert.ok(lamps.length >= 55);
    assert.ok(lamps.every(({ x, z }) => x > 22 && x < 108 && (name === 'northLights' ? z < 25.5 : z > 44.5)));
  }
  assert.ok(railsOf(building).some(rail => rail.length > 60));
});

test('both gallery walks meet the bridges, with headroom under the cornices and an open well between them', () => {
  const { actor, field } = visit(plan, around);
  actor.place(100, 35, 0);
  actor.player.y = EYE + LOWER;
  for (const point of [
    [100, 27],
    [30, 27],
    [30, 43],
    [100, 43],
    [100, 35],
  ]) {
    assert.ok(goTo(actor, point, { seconds: 36 }), `blocked on the way to ${point}`);
    assert.ok(Math.abs(actor.player.y - EYE - LOWER) < 0.1);
  }
  assert.ok(field.distance(50, LOWER, 35) > 1);
  assert.ok(field.distance(50, 3.7, 41.65) <= 0);
  for (const z of [24.7, 45.3]) {
    assert.ok(field.distance(50, LOWER + 3.36, z) > 0.16);
    assert.ok(field.distance(50, LOWER + 3.6, z) <= 0);
  }
});

test('both walks lead through each shopfront and on to the stairs and bank machines', () => {
  const { building, field } = visit(plan, around);
  const blocked = [];
  let windows = 0;
  function clear(x, z, y) {
    if (!field.clear(x, z, y, 0.32)) blocked.push([x, z, y]);
  }
  for (const room of building.rooms) {
    for (const front of room.told.things ?? []) {
      if (front.thing !== 'shopFront') continue;
      windows++;
      const [[x, z, yaw]] = front.places;
      const offset = ((front.along ?? 0.5) - 0.5) * (front.wide - 0.12);
      for (let ahead = -1.2; ahead <= 1.2; ahead += 0.2) {
        clear(x + offset * Math.cos(yaw) + ahead * Math.sin(yaw), z - offset * Math.sin(yaw) + ahead * Math.cos(yaw), room.y);
      }
    }
  }
  // On the gallery the glass rail is at z=29. Approach from the walk beside it.
  for (const y of [0, LOWER]) for (let z = y === 0 ? 29 : 27; z >= 19; z -= 0.25) clear(86, z, y);
  for (const z of [22.3, 23.95, 25.6]) {
    clear(81.75, z, 0);
    assert.ok(!field.clear(80.95, z, 0, 0.08));
  }
  assert.ok(windows >= 20);
  assert.deepEqual(blocked, []);
});

test('the chemist stocks medicines, the two cases flank the jeweller’s door and diners have seats where they eat', () => {
  const building = readBuilding(plan);
  const furnish = name => {
    const room = building.rooms.find(room => room.name === name);
    const cell = building.cells.find(cell => cell.rooms.includes(room));
    return fitRoom(building, room, buildCell(building, cell).floors.get(room.id), { detail: 1, isStocked: true });
  };
  const chemist = furnish('chemist');
  assert.ok(chemist.fits.some(({ stock }) => stock.some(({ label }) => label === 'pills')));
  const { solids } = furnish('jeweller');
  for (const x of [24.12, 29.88]) assert.ok(solids.some(({ points }) => insidePolygon(points, x, 23.48)));
  for (const name of ['restaurant', 'booths', 'coffee', 'lokal']) {
    const { seats, solids } = furnish(name);
    for (const { x, z, y } of seats) {
      const at = solids.filter(({ points, y0, y1 }) => y0 <= y && y1 > y - 0.1 && insidePolygon(points, x, z));
      assert.ok(at.length <= 1, `${name}: seat in another fitting at ${x},${z}`);
    }
    assert.ok(
      seats.some(seat => seat.desk > 0),
      name,
    );
  }
});
