import assert from 'node:assert/strict';
import test from 'node:test';
import plan, { around, TERRACE_TABLES } from '../examples/bilkent/buildings/marmara.js';
import { dining, diningFittings } from '../examples/bilkent/marmara-dining.js';
import { ROOM_USES } from '../geometry/rooms/room-uses.js';
import { terracePeople } from '../examples/bilkent/green/life.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { stepPrisms } from '../geometry/premises/entrance-steps.js';
import { HANDS } from '../motion/people/pastime-places.js';
import { STANDER_SIZE } from '../motion/crowds/crowd-stander.js';
import { EYE, goTo, visit } from './visit-building.js';

test('two people can eat across each Marmara table without either tray crossing the middle or overhanging', () => {
  const { stays, blocks, ways } = terracePeople(),
    [, , reach] = HANDS.dine.table.thing.place,
    { min, spread } = STANDER_SIZE;
  assert.equal(stays.length, TERRACE_TABLES.length);
  assert.ok(!around.things.some(row => row.thing === 'mealTray'));
  for (const [i, { spots, at, by }] of stays.entries()) {
    const [top, chairs] = TERRACE_TABLES[i],
      [x, z] = top.places[0],
      diners = spots.filter(spot => (spot.at ?? at).dine);
    assert.ok(around.things.includes(top) && around.things.includes(chairs));
    assert.deepEqual([blocks[i].x, blocks[i].z], [x + plan.at[0], z + plan.at[1]]);
    assert.ok(ways.some(({ line }) => line.some(([u, v]) => u === by[0][0] && v === by[0][1])));
    assert.equal(diners.length, 2);
    for (const seat of diners) {
      const dx = seat.x - blocks[i].x,
        dz = seat.z - blocks[i].z,
        sin = Math.sin(seat.yaw),
        cos = Math.cos(seat.yaw);
      // The meal in pastime-things is 40 by 28 cm. Tea and napkins occupy the outer strips.
      for (const scale of [min, min + spread])
        for (const across of [-0.2, 0.2])
          for (const ahead of [reach - 0.14, reach + 0.14]) {
            const u = dx + scale * (across * cos + ahead * sin),
              v = dz + scale * (ahead * cos - across * sin);
            assert.ok(Math.abs(u) < Math.min(0.34, top.wide / 2) && Math.abs(v) < top.deep / 2 && v * dz > 0, `table ${i}: ${u}, ${v}`);
          }
    }
  }
});

test('Marmara keeps the refectory settings and moves only the tray returns to the glazing', () => {
  const [table, ...others] = ROOM_USES.refectory,
    [steel, ...fittings] = dining.use;
  assert.equal(steel.thing, 'tubeTable');
  assert.deepEqual(steel.bears, table.bears);
  assert.deepEqual(
    fittings,
    others.filter(row => row.thing !== 'trayTrolley'),
  );
  assert.equal(diningFittings.filter(row => row.thing === 'trayTrolley').flatMap(row => row.places).length, 4);
});

test('Marmara south entrance reaches both furnished dining rooms on foot and leads back outside', () => {
  const { actor, building, field } = visit(plan, around),
    { player } = actor,
    door = building.doors.find(d => d.name === 'main'),
    { off } = door.ways[1],
    approach = side => [door.x + door.ax * off + door.nx * side, door.z + door.az * off + door.nz * side],
    outside = approach(1.4),
    inside = approach(-1.4),
    hall = [inside, [3, -0.95], [6.15, -0.75]],
    stairs = [
      [6.15, 1.65],
      [6.15, 6.03],
      [7.32, 6.03],
      [7.32, 1.4],
    ];
  function reach(point, fly = false) {
    assert.ok(goTo(actor, point, { fly }), `toward ${point} stopped at ${player.x}, ${player.y}, ${player.z}`);
  }
  actor.place(...outside, 0);
  player.y = EYE;
  for (const point of hall) reach(point);
  reach([9.1, 0]);
  reach([6.15, 0]);
  // The place beside the entrance at campus (122, −137) lies on the last treads of the first flight.
  const x = 122 - plan.at[0],
    z = -137 - plan.at[1],
    tread = field.ground(x, z, 2.1);
  assert.ok(tread > 1.5 && tread <= 2 && field.clear(x, z, tread, 0.3), `lower flight blocked at ${x}, ${tread}, ${z}`);
  reach(stairs[0]);
  reach(stairs[1]);
  assert.ok(Math.abs(player.y - EYE - 2) < 0.1);
  reach(stairs[2]);
  reach(stairs[3]);
  reach([9.1, 1.4]);
  assert.ok(Math.abs(player.y - EYE - 4) < 0.1);
  for (const point of stairs.reverse()) reach(point);
  for (const point of hall.reverse()) reach(point);
  reach(outside);
  assert.ok(Math.abs(player.y - EYE) < 0.1);
  reach(inside, true);
  reach(outside, true);
});

test('both west courts have four clear doorways and the north steps lead into dining', () => {
  const { floors, rails } = stepPrisms(around.flights[0]),
    { actor, building, land } = visit(plan, around, [...floors, ...rails]),
    { player } = actor;
  assert.ok(buildOutside(building).faces.faces > 0);
  for (const name of ['north', 'main']) {
    const door = building.doors.find(d => d.name === name);
    assert.equal(door.ways.length, 4);
    assert.ok(door.nx < -0.99);
    for (const { off } of door.ways) {
      const z = door.z + door.az * off,
        inside = [door.x + 1.3, z],
        outside = [door.x - 1.25, z];
      actor.place(...outside, 0);
      player.y = EYE;
      for (const fly of [false, true])
        for (const point of [inside, outside])
          assert.ok(goTo(actor, point, { fly }), `${name} pair at ${z} blocked at ${player.x}, ${player.z}`);
    }
  }
  const passage = building.doors.find(d => building.rooms[d.teller].name === 'northHall' && !d.isOuter),
    route = [[0.75, -43.78], [5.1, -43.78], [6.4, passage.z], [9.1, passage.z]]; // prettier-ignore
  land.y = -0.8;
  actor.place(-2.25, -43.78, 0);
  player.y = EYE - 0.8;
  for (const point of route) {
    assert.ok(goTo(actor, point), `toward ${point} stopped at ${player.x}, ${player.y}, ${player.z}`);
    assert.ok(Math.abs(player.y - EYE) < 0.1);
  }
});

test('the clean-tray landing keeps a route between the kitchen stair, serving line and upper tables', () => {
  const { actor, field } = visit(plan, around),
    route = [
      [4.35, -32.55],
      [4.35, -36.95],
      [2.65, -36.95],
      [2.65, -32.55],
      [6.7, -32.55],
      [6.7, -31.05],
      [6.7, -34.75],
      [8.75, -34.75],
    ];
  actor.place(...route[0], 0);
  actor.player.y = EYE;
  for (const point of route.slice(1)) assert.ok(goTo(actor, point), `blocked on the way to ${point}`);
  assert.ok(Math.abs(actor.player.y - EYE - 4) < 0.1);
  for (const point of route.reverse().slice(1)) assert.ok(goTo(actor, point), `blocked returning to ${point}`);
  assert.ok(Math.abs(actor.player.y - EYE) < 0.1);
  // The trolley operators in the lower hall stand in front of the two ends of the bank.
  for (const z of [4.15, 6.01]) assert.ok(field.clear(19.95, z, 0, 0.3), `no space at the tray return at ${z}`);
});

test('the window stair and both kitchen stairs connect all their landings in both directions', () => {
  const { actor } = visit(plan, around),
    { player } = actor;
  function thereAndBack(name, route) {
    const [[x, z, floor]] = route;
    actor.place(x, z, 0);
    player.y = EYE + floor;
    for (const [x, z, y] of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
      assert.ok(goTo(actor, [x, z]), `${name} to ${x}, ${z} blocked at ${player.x}, ${player.y - EYE}, ${player.z}`);
      assert.ok(Math.abs(player.y - EYE - y) < 0.1, `${name} at ${x}, ${z} reached ${player.y - EYE} instead of ${y}`);
    }
  }
  thereAndBack('east window', [
    [19.85, -22.4, 0],
    [19.85, -28, 2],
    [18.15, -28, 2],
    [18.15, -22.4, 4],
  ]);
  thereAndBack('kitchen', [
    [4.35, -32.55, -3.6],
    [4.35, -36.95, -1.8],
    [2.65, -36.95, -1.8],
    [2.65, -32.55, 0],
    [4.35, -32.55, 0],
    [4.35, -36.95, 2],
    [2.65, -36.95, 2],
    [2.65, -32.55, 4],
  ]);
});
