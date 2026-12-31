// The art school has four separate addresses round one court. An emergency leaf or a glazed gallery must not become a visitor entrance.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as fa from '../examples/bilkent/buildings/fa.js';
import * as fb from '../examples/bilkent/buildings/fb.js';
import * as fc from '../examples/bilkent/buildings/fc.js';
import * as fd from '../examples/bilkent/buildings/fd.js';
import * as ff from '../examples/bilkent/buildings/ff.js';
import { layAround, groundAround } from '../geometry/premises/around-house.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { layFlight } from '../geometry/ground/outdoor-flight.js';
import { buildingSolids, railsOf } from '../geometry/premises/building-solids.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { readBuilding } from '../geometry/premises/building-plan.js';

const westOrEast = (building, x) => building.fronts.find(({ from, to }) => Math.abs(from[0] - x) < 0.01 && Math.abs(to[0] - x) < 0.01);

test('FA presents blank wing ends to the street and two closed escape doors to its yard', () => {
  const building = readBuilding(fa.default);
  for (const x of [98, 98.7, 95.9, 95.2]) assert.equal(westOrEast(building, x).holes.length, 0);
  const doors = building.doors.filter(door => door.isOuter);
  assert.equal(doors.filter(door => !door.barred).length, 1);
  assert.ok(doors.find(door => !door.barred).nx < -0.99);
  const exits = doors.filter(door => door.barred);
  assert.equal(exits.length, 2);
  assert.deepEqual(exits.map(door => building.rooms[door.a].name).sort(), ['middle1', 'middle2']);
  for (const door of exits) {
    assert.equal(door.storey, 0);
    assert.ok(door.x > 81.8 && door.x < 83.6);
  }
});

test('FD has a low glass corner under a ribbon of windows and a solid end beyond it', () => {
  const building = readBuilding(fd.default);
  const front = westOrEast(building, 2.2);
  assert.ok(front.holes.length > 1);
  assert.ok(front.holes.every(hole => hole.storey === 1 && hole.band));
  assert.equal(westOrEast(building, 2.5).holes.length, 0);
  const panes = westOrEast(building, 4.7).holes.filter(hole => hole.storey === 0);
  assert.ok(panes.length >= 4);
  assert.ok(panes.every(hole => hole.kind === 'window' && hole.v0 < 0.1 && hole.v1 > 3));
});

test('each flight at the four art blocks has a handrail with a solid beside the walking line', () => {
  for (const { default: plan, around } of [fa, fb, fc, fd]) {
    for (const flight of around.flights) {
      const { solids } = layFlight(flight);
      assert.ok(solids.length, plan.name);
      assert.ok(solids.every(rail => rail.hx > 0 && rail.hz > 0));
    }
    for (const deck of around.decks ?? []) assert.ok(deck.rail, plan.name);
    // a stair whose plan tells of no rail gets the house's own
    for (const stair of readBuilding(plan).stairs) assert.ok(stair.rail, plan.name);
  }
});

test('the FD lawn leaves a paved path along the gallery and a gap at the end of the wall', () => {
  const { at, turn, y } = fd.default,
    { areas } = groundAround(fd.default, fd.around),
    areaAt = (x, z) =>
      areas.findLast(
        ({ points }) =>
          points && insidePolygon(points, at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] - x * Math.sin(turn) + z * Math.cos(turn)),
      ),
    wall = fd.around.things.find(t => t.thing === 'lowWall'),
    trees = fd.around.things.find(t => t.thing === 'leafTree'),
    [[wx, wz]] = wall.places;
  assert.ok(trees.places.length >= 6);
  for (const { x, z } of trees.places) {
    const turf = areaAt(x, z);
    assert.equal(turf.surface, 'grass');
    assert.equal(turf.y, y + trees.y);
    assert.ok(x > wx + wall.deep && x < 0);
  }
  for (const z of [13, 15, 17, 21]) {
    assert.equal(areaAt(1, z).surface, 'flags');
    assert.equal(areaAt(-1, z).surface, 'grass');
  }
  assert.ok(Math.abs(wall.y + wall.high - trees.y - 0.6) < 0.001);
  assert.ok(wz - wall.wide / 2 > 9.5 && wz + wall.wide / 2 < 22);
});

test('the FF terrace has an open slot below a solid band and a red handrail on the first flight', () => {
  const { porches, flights, things } = ff.around,
    rim = porches.filter(p => p.about && p.under > 12),
    slab = porches.find(p => p.about && p.under > 11 && p.under < 12),
    piers = porches.find(p => p.piers && p.y > 12),
    name = things.find(t => t.thing === 'wallName');
  assert.ok(rim.length > 10 && rim.every(p => p.thick > 1 && p.under > slab.under + slab.thick + 0.5));
  assert.ok(piers.y <= slab.under + slab.thick && piers.y + piers.under > rim[0].under);
  assert.equal(flights[0].rail.colour, 0x943d48);
  assert.ok(flights[0].rail.at.includes(0.5));
  assert.ok(name.of === 'glow' && name.y > 2.3 && name.y + name.high < 4.1);
});

test('the FF south stair looks through a tall grid beside the paired lights on the hill', () => {
  const building = readBuilding(ff.default),
    end = z => building.fronts.find(f => Math.abs(f.from[1] - z) < 0.01 && Math.abs(f.to[1] - z) < 0.01),
    stairs = end(60.5),
    wing = end(64.3),
    pipes = layAround(building, ff.around)
      .things.filter(t => t.thing === 'drainpipe' && t.color !== undefined)
      .flatMap(t => t.places.map(([x, z]) => ({ x, z, pipe: t })));
  assert.deepEqual(
    stairs.holes.map(h => h.storey),
    [2, 3],
  );
  for (const hole of stairs.holes) {
    assert.ok(stairs.from[0] + hole.u0 > -4.8 && hole.v1 - hole.v0 > 3.7);
    assert.deepEqual(hole.panes, [2, 5]);
  }
  assert.ok(stairs.holes[1].v0 - stairs.holes[0].v1 < 0.3);
  assert.equal(wing.holes.length, 4);
  assert.ok(wing.holes.every(h => h.storey >= 2 && h.panes[0] === 2));
  assert.ok(pipes.length >= 3);
  for (const { x, z, pipe } of pipes) {
    const front = z > 64 ? wing : stairs;
    const u = x - front.from[0];
    const lip = building.top - building.roof.slope * building.roof.eave;
    assert.ok(pipe.y + pipe.high > lip - 0.14 && pipe.y + pipe.high < lip);
    assert.ok(Math.abs(z + 0.1 + pipe.reach - front.from[1] - building.roof.eave - 0.07) < 0.01);
    assert.ok(front.holes.every(h => u < h.u0 - 0.1 || u > h.u1 + 0.1));
  }
});

test('the raised art doors have landings at the sill with an open way down past the rails', () => {
  for (const [block, name, barred] of [
    [fd, 'upper north', false],
    [fc, 'escape', true],
  ]) {
    const building = readBuilding(block.default),
      door = building.doors.find(d => d.isOuter && d.name === name),
      deck = block.around.decks.find(d => insidePolygon(d.outline, door.x + door.nx, door.z + door.nz)),
      stair = block.around.flights.find(f => deck.open.some(([u, v]) => u === f.to[0] && v === f.to[1])),
      { walls, solids, top, foot } = layFlight(stair);
    assert.equal(!!door.barred, barred);
    assert.ok(deck.open.some(([x, z]) => Math.hypot(x - door.x, z - door.z) <= door.opening.wide / 2));
    for (const side of [-1, 1]) {
      const across = (side * door.opening.wide) / 2;
      assert.ok(insidePolygon(deck.outline, door.x + door.nx + across * door.ax, door.z + door.nz + across * door.az), name);
    }
    assert.equal(door.y, deck.y);
    assert.equal(top, deck.y);
    assert.equal(walls.length, 2);
    assert.equal(solids.length, 2);
    assert.ok((top - foot) / stair.steps <= 0.17);
    const turf = block.around.aprons.find(a => insidePolygon(a.outline, door.x + door.nx, door.z + door.nz));
    assert.equal(turf.y, foot);
    assert.ok(deck.y - deck.thick < turf.y);
    if (block === fd) {
      assert.ok(insidePolygon(turf.outline, 28.25, 28.25));
      for (const wall of walls) assert.ok(wall.outline.every(([, v]) => v <= 30.51));
    }
  }
});

test('the west yard has seven steps before the paving, benches on the flags and a phone on solid wall', () => {
  const { aprons, things, flights } = fa.around,
    at = (x, z) => aprons.findLast(a => insidePolygon(a.outline, x, z)),
    [west, entry] = flights,
    row = name => things.find(t => t.thing === name),
    tree = row('leafTree'),
    phone = row('deskPhone'),
    benches = row('slattedBench'),
    [[x, z, yaw]] = phone.places,
    wall = westOrEast(readBuilding(fa.default), x),
    along = z - wall.from[1];
  assert.equal(west.steps, 7);
  const pathEnd = 43.54;
  assert.ok(Math.abs(pathEnd - west.from[0]) < Math.abs(pathEnd - west.to[0]));
  assert.equal(at(west.from[0] - 0.1, west.from[1]).y, west.y0);
  assert.equal(west.y1, entry.y0);
  for (let u = west.to[0] + 0.05; u < entry.from[0]; u += 0.25) assert.equal(at(u, west.to[1]).y, entry.y0);
  assert.equal(at(...tree.places[0]).surface, 'soil');
  assert.equal(benches.places.length, 2);
  for (const [u, v] of benches.places) {
    for (const du of [-0.23, 0.23])
      for (const dv of [-0.925, 0.925]) {
        const paving = at(u + du, v + dv);
        assert.equal(paving.surface, 'flags');
        assert.equal(paving.y, benches.y);
        assert.ok(v + dv < 33.73);
      }
  }
  assert.ok(phone.wall);
  assert.equal(yaw, -Math.PI / 2);
  assert.ok(wall.holes.every(h => h.storey || h.u0 >= along + phone.wide / 2 || h.u1 <= along - phone.wide / 2));
});

test('the tall FF doors light an open gallery with a clear way to the jury and FF-111', () => {
  const building = readBuilding({ ...ff.default, at: [0, 0], turn: 0, y: 0 }),
    { rooms, doors } = building,
    find = (storey, name) => rooms.find(r => r.storey === storey && r.name === name),
    hall = find(1, 'hall'),
    upper = find(2, 'hall'),
    well = find(2, 'well'),
    main = doors.find(d => d.name === 'main'),
    north = doors.find(d => d.name === 'north'),
    front = main.wall.front.holes.find(h => h.kind === 'door' && h.storey === 1),
    floor = buildingSolids(building).filter(s => s.floor && s.y1 === upper.y),
    bears = (x, z) => floor.some(s => insidePolygon(s.points, x, z)),
    rails = railsOf(building).filter(r => r.room === upper.id && r.before === well.id);
  assert.equal(main.a, hall.id);
  assert.equal(north.a, hall.id);
  assert.equal(main.ways.length, 1);
  assert.equal(north.ways.length, 2);
  assert.ok(front.v1 > upper.y + 3 && front.v0 === hall.y);
  assert.equal(well.cell, hall.cell);
  assert.equal(bears(main.x, 19.15), false);
  assert.equal(bears(main.x, 26.1), false);
  assert.ok(bears(-3.1, 28.55));
  assert.ok(building.style.rail.filled && rails.length > 6);
  assert.ok(building.stairs.some(s => s.room === hall.id && s.above === upper.id && s.rail && !s.rail.filled));
  const fit = r => {
    const inside = buildCell(
      building,
      building.cells.find(c => c.id === r.cell),
    ).floors.get(r.id);
    return fitRoom(building, r, inside, { detail: 2 });
  };
  for (const r of [hall, upper]) {
    const { solids } = fit(r),
      near = doors.filter(d => d.a === r.id || d.b === r.id);
    for (const [name, x, z] of [
      ['film', -7.8, 20.45],
      ['east1', 0.2, 24.7],
    ]) {
      const next = find(r.storey, name),
        door = near.find(d => d.a === next.id || d.b === next.id);
      assert.ok(Math.hypot(door.x - x, door.z - z) < 0.01, name);
      const side = Math.sign(-3 - x);
      for (const ahead of [0.2, 0.6, 1, 1.25])
        for (const across of [-0.35, 0, 0.35])
          assert.ok(!solids.some(s => s.y1 > r.y + 0.1 && s.y0 < r.y + 1.9 && insidePolygon(s.points, x + side * ahead, z + across)), name);
    }
  }
  const classroom = find(2, 'east1');
  assert.equal(classroom.told.doors[0].sign, 'FF-111');
  assert.equal(fit(classroom).seats.filter(s => s.desk && s.thing === 'shellChair').length, 24);
});
