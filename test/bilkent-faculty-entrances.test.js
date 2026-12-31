import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import plan, { around } from '../examples/bilkent/buildings/a-h-ma.js';
import tower, { around as adjoining } from '../examples/bilkent/buildings/t.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { GB } from '../geometry/builder/builder.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { EYE, goTo, visit } from './visit-building.js';

test('the faculty approaches and the return to T meet their treads at both ends', () => {
  const ground = campusGround(plans),
    land = layCountry(ground),
    faults = [],
    near = (x, z, y) => {
      const actual = land.heightAt(x, z);
      if (!(Math.abs(y - actual) < 0.06)) faults.push({ x, z, y, actual });
    },
    approaches = groundAround(plan, around).flights,
    fronts = approaches.filter(f => !f.isRamp),
    west = fronts.find(f => f.steps === 16);
  assert.equal(fronts.length, 5);
  assert.equal(approaches.length, 7);
  assert.ok(fronts.every(flight => flight.rail && flight.cheeks));
  assert.equal(west.width, 10);
  assert.deepEqual(west.rail.at, [0.5]);
  const corner = groundAround(tower, adjoining).flights.find(f => f.steps === 16);
  for (const {
    from: [x, z],
    to: [a, b],
    y0,
    y1,
    steps,
    isRamp,
    meets,
  } of [...approaches, corner]) {
    const length = Math.hypot(a - x, b - z),
      dx = (a - x) / length,
      dz = (b - z) / length;
    assert.equal(
      ground.flights.filter(f => Math.hypot(x - f.from[0], z - f.from[1]) < 0.25 || Math.hypot(x - f.to[0], z - f.to[1]) < 0.25).length,
      1,
    );
    for (const side of [-0.75, 0.75]) {
      const sample = (d, y) => near(x + dx * d - dz * side, z + dz * d + dx * side, y);
      if (!meets) sample(-0.22, y0);
      if (isRamp) for (const u of [0.1, 0.5, 0.9]) sample(length * u, y0 + (y1 - y0) * u);
      else
        // (the lowest steps of one that meets a sloping street run out in its paving)
        for (let step = meets ? 5 : 1; step <= steps; step++) sample(((step - 0.5) * length) / steps, y0 + ((y1 - y0) * step) / steps);
      sample(length + 0.22, y1);
    }
  }
  for (const [x, z] of [
    [10.3, 119.3],
    [8.8, 120.5],
    [11.8, 120.2],
  ])
    near(x, z, west.y0);
  assert.deepEqual(faults, []);
});

test('the landings have room to walk under each porch and back through its moving leaves', () => {
  const { building, actor, land } = visit(plan, around);
  for (const [name, out] of [
    ['court', 3.4],
    ['lane main', 3.6],
    ['south-west', 2.3],
    ['east main', 2],
  ]) {
    const door = building.doors.find(entry => entry.name === name);
    assert.ok(door && !door.barred, name);
    assert.ok(hangDoor(door, building).moving.length, name);
    const { x, z, y, nx, nz } = door,
      before = [x + nx * out, z + nz * out];
    land.y = y;
    actor.place(...before, 0);
    actor.player.y = EYE + y;
    for (const next of [[x - nx, z - nz], before]) {
      assert.ok(goTo(actor, next), `${name} stopped at ${actor.player.x}, ${actor.player.z}`);
      assert.ok(Math.abs(actor.player.y - EYE - y) < 0.1);
    }
  }
});

test('the lettering stays on the faces of the bilingual plates, accents included', () => {
  const plates = around.things.filter(row => row.thing === 'roomSign');
  assert.equal(plates.length, 5);
  for (const { thing, plate, name, under } of plates) {
    assert.ok(name.text && under.text);
    const into = new GB();
    buildThing(into, thing, { plate, name, under });
    const { position } = into.parts(false);
    const reach = [0, 0];
    let ink = 0;
    for (let i = 0; i < position.length; i += 3) {
      if (position[i + 2] <= (plate.off ?? 0) + plate.thick + 0.001) continue;
      assert.ok(Math.abs(position[i]) < plate.wide / 2 && Math.abs(position[i + 1]) < plate.high / 2, name.text);
      ink++;
      const band = position[i + 1] > 0 ? 1 : 0;
      reach[band] = Math.max(reach[band], Math.abs(position[i]));
    }
    assert.ok(ink > 100, name.text);
    // A line sized for a room number still fits the plate but vanishes over a faculty door.
    assert.ok(
      reach.every(edge => edge > plate.wide * 0.2),
      name.text,
    );
  }
});
