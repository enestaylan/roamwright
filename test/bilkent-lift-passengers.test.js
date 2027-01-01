import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshBasicMaterial } from 'three';
import * as engineering from '../examples/bilkent/buildings/ee.js';
import * as rectorate from '../examples/bilkent/buildings/rectorate-ea.js';
import { INDOORS_HERE } from '../examples/bilkent/life/indoors.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { createHousePeople } from '../motion/towns/house-people.js';
import { houseMovers } from '../motion/towns/house-movers.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';
import { drawLift } from '../rendering/premises/drawn-lift.js';
import { visit } from './visit-building.js';

for (const [key, { default: plan, around }] of [
  ['ee', engineering],
  ['rectorate-ea', rectorate],
]) {
  test(`${key} passenger boards, rides, walks on and comes back through the open doors`, async () => {
    const rows = INDOORS_HERE[key].filter(row => row.ride),
      [{ ride }] = rows,
      { field, building } = visit(plan, around),
      shaft = building.lifts.find(lift => lift.name === ride.lift),
      materials = Object.fromEntries(DOOR_STUFFS.map(stuff => [stuff, new MeshBasicMaterial()])),
      car = drawLift({ lift: shaft, materials, base: 0, toWorld: point => point }),
      [people] = createHousePeople([{ name: key, plan, rows, most: 2, middle: [0, 0], reach: 50 }]);
    // Register as the world does. It replaces each list entry with a dressed figure.
    registerCrowd([], people.figures, { tones: [0x586887], x: 0, z: 0, range: 50 });
    await people.ready;
    const [single] = houseMovers({ plan, rows, hour: 11 });
    single.update(1 / 60, 11);
    assert.equal(single.bodies[0].ride.lift, ride.lift);
    assert.equal(people.figures.length, 2);
    const [figure] = people.figures,
      [cx, cz] = shaft.middle,
      [nx, nz] = shaft.way,
      [x0, z0] = plan.at,
      c = Math.cos(plan.turn ?? 0),
      s = Math.sin(plan.turn ?? 0),
      dt = 1 / 30;
    let rides = 0,
      exits = 0,
      wasIn = false,
      moving = false,
      arrived = false,
      walkedOn = false,
      called = false,
      served = false;
    for (let i = 0; i < 110 / dt; i++) {
      people.update(dt, 11);
      const [body] = people.bodies;
      body.ride.step(dt, shaft, car.run);
      const x = (body.x - x0) * c - (body.z - z0) * s,
        z = (body.z - z0) * c + (body.x - x0) * s,
        person = { x, z, y: body.y - plan.y, vx: body.vx * c - body.vz * s, vz: body.vz * c + body.vx * s, radius: body.radius },
        out = (x - cx) * nx + (z - cz) * nz - shaft.sill;
      if (Math.abs(out) < 0.23) assert.ok(car.run.open > 0.8, 'crossing shut doors');
      if (out > 0.45) assert.ok(field.clear(x, z, person.y + 0.01, body.radius), `blocked at ${x},${person.y},${z}`);
      const { rose, aboard } = car.step(dt, [person], null);
      if (aboard.length) body.y += rose;
      assert.equal(figure.ground, body.y);
      assert.equal(figure.ax, body.x);
      assert.equal(figure.az, body.z);
      if (aboard.length && rose) {
        assert.ok(Math.abs(body.y - plan.y - car.run.y) < 1e-6);
        if (!moving) rides++;
        if (key === 'ee' && !called) {
          car.run.call(2); // another visitor at the intermediate landing
          called = true;
        }
        moving = true;
      }
      if (called && car.run.at === 2 && car.run.open > 0.9 && aboard.length) served = true;
      if (wasIn && !aboard.length) {
        exits++;
        moving = false;
      }
      wasIn = !!aboard.length;
      const [floor, px, pz] = exits === 1 ? ride.to : ride.from;
      if (exits && Math.hypot(x - px, z - pz) < 0.01 && Math.abs(person.y - building.storeys[floor].y) < 1e-5) {
        if (exits === 2) {
          arrived = true;
          break;
        }
        walkedOn = true;
        assert.ok(figure.travel > 4);
      }
    }
    assert.deepEqual([rides, exits, walkedOn, arrived], [2, 2, true, true]);
    if (key === 'ee') assert.ok(served);
    car.dispose();
    for (const material of Object.values(materials)) material.dispose();
  });
}
