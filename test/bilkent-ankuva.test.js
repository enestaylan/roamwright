import assert from 'node:assert/strict';
import test from 'node:test';

import ankuva from '../examples/bilkent/buildings/ankuva.js';
import { around } from '../examples/bilkent/ankuva/outside.js';
import { EAST, LOWER, SOUTH, UPPER } from '../examples/bilkent/ankuva/shape.js';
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
const plan = { ...ankuva, at: [0, 0], y: 0, turn: 0 };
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
  const entrances = building.doors.filter(door => door.b === null);
  assert.equal(entrances.length, 4);
  for (const door of entrances) {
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
  const { building, actor, field } = visit(plan, around),
    well = building.rooms.find(room => room.name === 'well'),
    { lantern } = well;
  assert.equal(well.under.name, 'hall');
  const escalators = building.stairs.filter(stair => stair.moving);
  assert.equal(escalators.length, 2);
  assert.ok(lantern.barrel.long > 50 && lantern.top > LOWER + UPPER + 2);
  for (const stair of escalators) {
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
  const sign = well.under.told.things.find(row => row.thing === 'wallName' && row.text === 'ANKUVA');
  const [[x, z]] = well.under.told.things.find(row => row.thing === 'piercedWall' && row.top === 'round').places;
  assert.ok(x > escalators[0].flights[0].from[0] && x < escalators[0].flights[0].to[0]);
  assert.equal(z, (escalators[0].flights[0].from[1] + escalators[1].flights[0].from[1]) / 2);
  assert.ok(field.clear(x, z, 0, 0.4));
  assert.ok(!field.clear(x, z, sign.y, 0.2));
  for (const side of [-1, 1]) {
    assert.ok(!field.clear(x, z + side * 0.97, 0, 0.1));
    assert.ok(field.clear(x, z + side * 1.54, 0, 0.28));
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
  const middle = tile(33.72);
  for (let x = 36.75; x < 98; x += 3) {
    assert.deepEqual(tile(x), middle, `missing court square at ${x}`);
  }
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
  for (const name of ['lowerLobby', 'upperLobby']) {
    const lobby = building.rooms.find(room => room.name === name);
    assert.equal(lobby.told.sides[name === 'lowerLobby' ? 'hall' : 'northLights'], 'open');
    for (let z = 20; z >= 10; z -= 0.25) clear(90, z, lobby.y);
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

test('both jeweller’s boards sit on the fitted shop front with their lettering towards the gallery', () => {
  const building = readBuilding(plan),
    room = building.rooms.find(room => room.name === 'northLights'),
    cell = building.cells.find(cell => cell.rooms.includes(room)),
    { fits } = fitRoom(building, room, buildCell(building, cell).floors.get(room.id), { detail: 1, isMarked: true });
  // The fitter can move a shop front off the wall. Measure after that move.
  const { builders, marks } = fits.find(fit => fit.marks.some(mark => mark.name === 'shopSign')),
    depth = ({ from, to }, surface) =>
      builders[surface].positions.subarray(3 * from[surface], 3 * to[surface]).filter((_, i) => i % 3 === 2),
    front = marks.find(mark => mark.name === 'shopFront' && mark.told.name?.text === 'BİLKENT KUYUMCULUK'),
    face = Math.max(...depth(front, 'metal')),
    boards = marks.filter(mark => mark.name === 'shopSign' && mark.told.lines[0].text === 'KUYUMCU');
  assert.equal(boards.length, 2);
  for (const board of boards) {
    assert.ok(Math.abs(Math.min(...depth(board, 'wood')) - face) < 0.001);
    const letters = depth(board, 'cloth');
    assert.ok(letters.length && Math.min(...letters) > face + 0.01);
  }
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

test('the stairs and lift share three clear landings, with washrooms beyond the flights', () => {
  const { building, actor, field } = visit(plan, around),
    stairs = building.stairs.filter(stair => !stair.moving);
  assert.equal(stairs.length, 2);
  const [lift] = building.lifts;
  assert.deepEqual(
    lift.stops.map(stop => stop.name),
    ['-1', '0', '1'],
  );
  function walk(x, z) {
    assert.ok(
      goTo(actor, [x, z], { seconds: 12 }),
      `blocked heading to ${x},${z} at ${actor.player.x},${actor.player.y},${actor.player.z}`,
    );
  }
  for (const { door, y } of lift.stops) {
    actor.place(90, 20, 0);
    actor.player.y = EYE + y;
    walk(door.x, 20);
    walk(door.x, door.z + 0.55);
    assert.ok(Math.abs(actor.player.y - EYE - y) < 0.05);
    assert.ok(field.clear(door.x, door.z + 0.25, y, 0.3));
  }
  actor.place(86, 23, 0);
  actor.player.y = EYE + building.base;
  function ascend(stair, up) {
    const [a, b] = stair.flights,
      [x, z] = a.from,
      other = b.to[0],
      turn = a.to[1] - 0.82;
    walk(up ? x : other, z + 1.55);
    walk(up ? x : other, turn);
    assert.ok(Math.abs(actor.player.y - EYE - a.y1) < 0.05);
    walk(up ? other : x, turn);
    walk(up ? other : x, z + 1.55);
    assert.ok(Math.abs(actor.player.y - EYE - (up ? b.y1 : a.y0)) < 0.05);
  }
  for (const stair of stairs) ascend(stair, true);
  for (const stair of stairs.reverse()) ascend(stair, false);
  const washrooms = building.rooms.filter(room => room.told.use === 'washroom');
  assert.equal(washrooms.length, 4);
  for (const room of washrooms) {
    const door = building.doors.find(door => door.a === room.id || door.b === room.id);
    actor.place(90, 21, 0);
    actor.player.y = EYE + room.y;
    walk(90, 10);
    walk(door.x, 10);
    walk(door.x, door.z - 1);
    assert.ok(Math.abs(actor.player.y - EYE - room.y) < 0.05);
  }
});

test('all twenty-four lanes open on level approaches, with a cross aisle to the billiard room', () => {
  const { building, actor, field } = visit(plan, around),
    room = building.rooms.find(r => r.name === 'bowling'),
    tables = building.rooms.find(r => r.name === 'billiards'),
    pairs = room.told.things.filter(row => row.thing === 'bowlingPair'),
    y = room.y;
  assert.deepEqual(
    pairs.map(row => row.first),
    Array.from({ length: 12 }, (_, i) => 2 * i + 1),
  );
  assert.equal(room.told.things.filter(row => row.thing === 'pointsBoard').length, 12);
  assert.equal(room.told.things.filter(row => row.thing === 'wallScreen').length, 12);
  for (const {
    places: [[x]],
  } of pairs) {
    assert.ok(!field.clear(x, 33.5, y + 0.105, 0.1));
    for (const side of [-1, 1]) {
      actor.place(x + side * 0.88, 35.1, 0);
      actor.player.y = EYE + y;
      assert.ok(goTo(actor, [x + side * 0.88, 29.85]));
      assert.ok(Math.abs(actor.player.y - EYE - y - 0.105) < 0.015);
    }
  }
  actor.place(86, 21, 0);
  actor.player.y = EYE + y;
  for (const [x, z] of [
    [86, 40],
    [28, 40],
    [71.8, 40],
    [71.8, 44],
    [28, 44],
  ]) {
    assert.ok(goTo(actor, [x, z], { seconds: 35 }), `blocked to ${x},${z} at ${actor.player.x},${actor.player.z}`);
    assert.ok(Math.abs(actor.player.y - EYE - y) < 0.05);
  }
  for (const { thing, places } of tables.told.things) {
    if (!['caromTable', 'poolTable', 'snookerTable'].includes(thing)) continue;
    const [[x, z]] = places;
    assert.ok(!field.clear(x, z, y, 0.1));
    for (const side of [-1, 1]) assert.ok(field.clear(x + side * 1.6, z, y, 0.32));
  }
});

test('the billiard lamps light the cloth and the players sit clear of the ball racks', () => {
  const building = readBuilding(plan);
  for (const name of ['bowling', 'billiards', 'rollhouse']) {
    const room = building.rooms.find(room => room.name === name),
      cell = building.cells.find(cell => cell.rooms.includes(room)),
      { fits, lamps, seats, solids } = fitRoom(building, room, buildCell(building, cell).floors.get(room.id), { detail: 1 });
    for (const { builders } of fits)
      for (const builder of Object.values(builders)) {
        assert.ok(builder.positions.subarray(0, builder.count).every(Number.isFinite), name);
      }
    if (name === 'billiards') {
      assert.equal(lamps.length, 33);
      for (const { x, y, z } of lamps) {
        assert.ok(y - room.y > 1.7 && y - room.y < 1.8);
        assert.ok(solids.some(({ points, y1 }) => insidePolygon(points, x, z) && y1 < y));
      }
    }
    if (name === 'bowling') {
      assert.equal(seats.length, 48);
      for (const { x, y, z } of seats) {
        const bars = solids.filter(({ points, y0, y1 }) => y0 <= y && y1 > y - 0.1 && insidePolygon(points, x, z));
        assert.ok(bars.length <= 1, `blocked seat at ${x},${z}`);
      }
    }
  }
});

test('Rollhouse opens from the landing to the screens, both sides of the dining room and the lanes', () => {
  const { building, actor, field } = visit(plan, around);
  const roomOf = name => building.rooms.find(room => room.name === name),
    lounge = roomOf('lounge'),
    consoles = roomOf('consoles'),
    games = roomOf('games'),
    y = games.y;
  assert.ok(Math.abs(lounge.area - 165) < 1e-6);
  actor.place(86, 21, 0);
  actor.player.y = EYE + y;
  for (const point of [
    [86, 29.5],
    // Get past the backs to both ranks of screens, even at the enclosed end.
    [78.72, 29.5],
    [78.72, 27.2],
    [75.41, 27.2],
    [82.08, 27.2],
    [78.72, 27.2],
    [78.72, 31.8],
    [75.41, 31.8],
    [82.08, 31.8],
    [78.72, 31.8],
    [78.72, 29.5],
    [86, 29.5],
    [86, 32.5],
    [90.67, 32.5],
    [90.67, 27],
    [90.67, 32.5],
    [94.22, 32.5],
    [94.22, 41],
    [94.22, 32.5],
    [86, 32.5],
    [86, 40],
    [71.8, 40],
    [71.8, 44],
  ]) {
    assert.ok(goTo(actor, point, { seconds: 10 }), 'blocked approaching ' + point + ' at ' + [actor.player.x, actor.player.z]);
    assert.ok(Math.abs(actor.player.y - y - EYE) < 0.02);
  }
  for (const [x, z] of games.told.things.find(row => row.thing === 'tableTennis').places) {
    assert.ok(!field.clear(x, z, y, 0.25));
    for (const dx of [-2.4, 2.4]) assert.ok(field.clear(x + dx, z, y, 0.4));
  }
  for (const room of [lounge, consoles, games]) {
    const cell = building.cells.find(cell => cell.rooms.includes(room)),
      floor = buildCell(building, cell).floors.get(room.id),
      { seats, solids, lamps, fits } = fitRoom(building, room, floor, { detail: 0 });
    // Leaves and upholstery can reach past the seat or pot that stops a walker.
    for (const {
      builders: { cloth },
    } of fits) {
      for (let i = 0; i < cloth.count; i += 3) {
        const x = cloth.positions[i],
          z = cloth.positions[i + 2];
        if (!floor.some(p => insidePolygon(p, x, z))) assert.fail(room.name + ' through wall at ' + [x, z]);
      }
    }
    const placesOf = thing => room.told.things.find(row => row.thing === thing).places;
    if (room === lounge) {
      assert.ok(seats.every(seat => seat.desk > 0.73 && seat.desk < 0.75));
      assert.equal(placesOf('goblet').length, seats.length);
      assert.equal(placesOf('plate').length, seats.length);
      assert.equal(lamps.length, placesOf('shadeLamp').length);
      for (const light of lamps) assert.ok(light.y - y > 2.2 && light.y - y < 2.7);
    } else if (room === consoles) {
      const screens = placesOf('wallScreen');
      assert.equal(seats.length, 2 * screens.length);
      for (const [x, z] of screens) {
        const pair = seats.filter(seat => Math.abs(seat.x - x) < 0.85 && Math.abs(seat.z - z) < 2.1);
        assert.equal(pair.length, 2);
        for (const seat of pair) assert.ok((z - seat.z) * Math.cos(seat.yaw) > 1.65);
      }
    }
    for (const seat of seats) {
      const blockers = solids.filter(({ points, y0, y1 }) => y0 <= seat.y && y1 > seat.y - 0.1 && insidePolygon(points, seat.x, seat.z));
      assert.ok(blockers.length <= 1, 'obstructed ' + seat.thing + ' at ' + [seat.x, seat.z]);
    }
  }
});
