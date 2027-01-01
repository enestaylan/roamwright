import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import market, { around } from '../examples/bilkent/buildings/meteksan.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { roadSheet } from '../examples/bilkent/outskirts.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { createSight } from './seen-ground.js';
import { EYE, goTo, visit } from './visit-building.js';

const doors = [-0.9, 7, 21.6];

test('the market has a continuous pavement along both displays, past the café and up to its doors', () => {
  const land = layCountry(campusGround(plans)),
    c = Math.cos(market.turn),
    s = Math.sin(market.turn),
    world = (x, z) => [market.at[0] + x * c + z * s, market.at[1] + z * c - x * s],
    height = (x, z) => land.heightAt(...world(x, z)),
    check = (y, last, x, z) => assert.ok(Math.abs(y - last) < 0.1, `drop at ${x}, ${z}: ${last} to ${y}`);
  // At the bend, a corner of the yard can cover the kerb even if the whole walking line is level.
  const { isOnRoad } = roadSheet();
  for (const { outline } of around.aprons)
    for (const [i, [x, z]] of outline.entries()) {
      const [a, b] = outline.at(i - 1),
        n = Math.ceil(Math.hypot(a - x, b - z) / 0.25);
      for (let j = 0; j < n; j++) {
        const point = world(x + ((a - x) * j) / n, z + ((b - z) * j) / n);
        assert.ok(!isOnRoad(...point), `yard crosses kerb at ${point}`);
      }
    }
  const grate = world(-3.53, -20.89);
  assert.equal(land.surfaceAt(...grate), 'drain');
  assert.ok(Math.abs(land.heightAt(...grate) - market.y) < 0.01);
  for (const z of doors) {
    let last = market.y;
    for (let x = 0.25; x <= 5.25; x += 0.25) {
      const y = height(x, z);
      check(y, last, x, z);
      last = y;
    }
  }
  for (const x of [1.55, 2.97, 4.15]) {
    let last = height(x, -16);
    for (let z = -15.75; z <= 26.5; z += 0.25) {
      const y = height(x, z);
      check(y, last, x, z);
      if (x === 1.55 || (x === 2.97 && z >= -10)) assert.ok(Math.abs(y - market.y) < 0.01, `landing at ${x}, ${z}`);
      last = y;
    }
  }
  for (const x of [-10, -8.45, -7, -6.4]) {
    let last = market.y;
    for (let z = -19.25; z >= -23; z -= 0.25) {
      const y = height(x, z);
      if (z >= -21.25) assert.ok(Math.abs(y - market.y) < 0.01, `yard at ${x}, ${z}`);
      check(y, last, x, z);
      last = y;
    }
    check(height(x, -23.19), last, x, -23.19);
    // The railed path starts with a step immediately beyond the landing.
    const rise = height(x, -23.25) - height(x, -23.19);
    assert.ok(rise >= 0 && rise <= 0.18, `first step at ${x}: ${rise}`);
  }
  for (let x = -14; x <= 1.5; x += 0.25) check(height(x, -20), market.y, x, -20);
  for (let z = -20; z <= -16; z += 0.25) check(height(1, z), market.y, 1, z);
});

test('market doors align with the footpaths and the furnished walk from the exit to the café stays clear', () => {
  const { actor, building } = visit(market, around),
    outer = building.doors.filter(d => d.isOuter),
    street = outer.filter(d => d.nx > 0.99),
    front = street[0].wall.front;
  assert.equal(outer.length, 4);
  assert.equal(street.length, 3);
  const yard = outer.find(d => d.name === 'yard');
  assert.equal(yard.leaves, 2);
  assert.ok(yard.opening.wide >= 5 && yard.look.bracing && yard.look.fill === 'panel');
  assert.ok(building.fronts.some(f => f.from[0] === 0 && f.to[0] === -2.65 && f.holes.some(h => h.kind === 'window')));
  assert.equal(front.holes.filter(h => h.kind === 'window' && h.u0 > 30).length, 3);
  for (const [i, door] of street.entries()) {
    const way = door.ways[0];
    assert.ok(Math.abs(door.z + door.az * way.off - doors[i]) < 0.01);
    assert.ok(way.wide >= 1.6);
  }
  for (const fly of [false, true]) {
    const walk = points => {
      const [start, ...rest] = points;
      actor.place(...start, 0);
      actor.player.y = EYE;
      for (const point of rest) assert.ok(goTo(actor, point, { fly, seconds: 10 }), `to ${point} at ${actor.player.x}, ${actor.player.z}`);
    };
    // Both ways through the glazed pair between the stockroom and the shop.
    walk([
      [-13.4, -10.6],
      [-13.4, -8.2],
      [-13.4, -10.6],
    ]);
    // Round both ends of the pavement, outside the porch posts and the parasol bases.
    walk([
      [1.55, -18.5],
      [1.55, -15.5],
      [4.15, -9],
      [4.15, 7],
      [4.15, 22],
      [4.15, 28.7],
    ]);
    for (const z of doors)
      walk([
        [4, z],
        [-1.1, z],
        [4, z],
      ]);
    walk([
      [-1.1, 7],
      [1.55, 7],
      [1.55, 21.6],
      [-1, 21.6],
    ]);
    walk([
      [1, -16],
      [1, -20],
      [-14, -20],
      [-14, -18],
    ]);
    for (const x of [-9.8, -7.1])
      walk([
        [x, -20.2],
        [x, -18],
        [x, -20.2],
      ]);
    walk([
      [-6.4, -20.2],
      [-6.4, -18],
      [-6.4, -20.2],
    ]);
  }
});

test('the four market departments can be read only from the shopping side of their walls', () => {
  const building = readBuilding(market),
    hall = building.rooms.find(room => room.name === 'hall'),
    names = hall.told.things.filter(row => row.thing === 'wallName'),
    sight = createSight(),
    outside = buildOutside(building);
  sight.add(outside.faces, 'outside');
  for (const cell of building.cells) sight.add(buildCell(building, cell).faces, cell.name);
  assert.equal(names.length, 4);
  for (const { text, y, high, places } of names)
    for (const [x, z, yaw] of places) {
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw);
      for (const fraction of [-0.4, 0, 0.4]) {
        const u = high * text.length * 0.8 * fraction,
          edge = x + u * dz,
          end = z - u * dx,
          at = d => [edge + d * dx, y + high / 2, end + d * dz];
        assert.ok(sight.look(at(-0.8), [dx, 0, dz], 0.8), `${text} visible from behind`);
        assert.ok(!sight.look(at(1), [-dx, 0, -dz], 0.965), `${text} buried in its wall`);
      }
    }
});
