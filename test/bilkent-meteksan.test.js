import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import market, { around } from '../examples/bilkent/buildings/meteksan.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { EYE, goTo, visit } from './visit-building.js';

const doors = [-0.9, 7, 21.6];

test('the market has a continuous pavement along both displays, past the café and up to its doors', () => {
  const land = layCountry(campusGround(plans)),
    c = Math.cos(market.turn),
    s = Math.sin(market.turn),
    height = (x, z) => land.heightAt(market.at[0] + x * c + z * s, market.at[1] + z * c - x * s),
    check = (y, last, x, z) => assert.ok(Math.abs(y - last) < 0.1, `drop at ${x}, ${z}: ${last} to ${y}`);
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
  assert.ok(Math.abs(height(-6.4, -19.5) - market.y) < 0.01);
});

test('market doors align with the footpaths and the furnished walk from the exit to the café stays clear', () => {
  const { actor, building } = visit(market, around),
    outer = building.doors.filter(d => d.isOuter),
    street = outer.filter(d => d.nx > 0.99),
    front = street[0].wall.front;
  assert.equal(outer.length, 4);
  assert.equal(street.length, 3);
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
      [-6.4, -20.2],
      [-6.4, -18],
      [-6.4, -20.2],
    ]);
  }
});
