import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { crossing, libraryA, libraryB } from '../examples/bilkent/library.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { EYE, goTo, visit } from './visit-building.js';

const [a, b] = [libraryA, libraryB].map(block => plans.find(plan => plan.name === block.name));

for (const plan of [a, b])
  test(plan.name + ' has an approach at street level and a separate first-floor crossing', () => {
    const bridge = { ...crossing, y: crossing.y + a.y - plan.y },
      { building, actor, land } = visit(plan, { ...plan.around, bridges: [bridge] });
    const ways = doorsOut(plan, { houses: plans });
    assert.equal(ways.length, plan === a ? 2 : 1);
    assert.ok(ways.every(door => Math.abs(door.y - plan.y) < 0.001));
    assert.equal(building.lifts.length, 1);
    assert.equal(building.lifts[0].stops.length, plan.storeys.length);
    if (plan === b) {
      assert.equal(building.rooms.filter(room => /^group\d+$/.test(room.name)).length, 13);
      assert.equal(building.rooms.filter(room => /^video\d+$/.test(room.name)).length, 4);
    }
    for (const name of ['main', 'bridge']) {
      const door = building.doors.find(d => d.name === name);
      assert.ok(door && !door.barred, name);
      assert.ok(hangDoor(door, building).moving.length, name);
      const { x, z, y, nx, nz } = door,
        before = name === 'bridge' ? [0.9, 2.1] : [x + nx * 2, z + nz * 2],
        behind = plan === a ? [-7.6, 2.1] : name === 'bridge' ? [11.65, 2.1] : [11.65, 17.8];
      assert.ok(Math.abs(y - (name === 'bridge' ? bridge.y : 0)) < 0.001);
      land.y = 0;
      actor.place(...before, 0);
      actor.player.y = EYE + y;
      for (const goal of [behind, before]) {
        assert.ok(goTo(actor, goal), name + ' stopped at ' + [actor.player.x, actor.player.y, actor.player.z]);
        assert.ok(Math.abs(actor.player.y - EYE - y) < 0.08, name + ' floor');
      }
    }
  });

test('the side ramp from the walk under the bridge and the eight south steps join the same landing', () => {
  const land = layCountry(campusGround(plans)),
    flights = groundAround(b, b.around).flights;
  assert.equal(flights.length, 2);
  const faults = [];
  for (const {
    from: [x, z],
    to: [u, v],
    y0,
    y1,
    isRamp,
    steps,
  } of flights) {
    assert.equal(y1, b.y);
    if (isRamp) assert.equal(y0, a.y);
    else assert.equal(steps, 8);
    const length = Math.hypot(u - x, v - z),
      dx = (u - x) / length,
      dz = (v - z) / length;
    for (const side of [-0.58, 0.58]) {
      const at = (d, y) => {
        const actual = land.heightAt(x + dx * d - dz * side, z + dz * d + dx * side);
        if (Math.abs(actual - y) > 0.06) faults.push({ isRamp, side, d, y, actual });
      };
      at(-0.24, y0);
      if (isRamp) for (const t of [0.1, 0.5, 0.9]) at(length * t, y0 + (y1 - y0) * t);
      else for (let i = 1; i <= steps; i++) at((length * (i - 0.5)) / steps, y0 + ((y1 - y0) * i) / steps);
      at(length + 0.24, y1);
    }
  }
  assert.deepEqual(faults, []);
});
