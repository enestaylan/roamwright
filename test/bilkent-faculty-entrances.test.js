import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDINGS, plans } from '../examples/bilkent/buildings.js';
import plan, { around } from '../examples/bilkent/buildings/a-h-ma.js';
import tower, { around as adjoining } from '../examples/bilkent/buildings/t.js';
import { FACULTY_WALL, HOUSES } from '../examples/bilkent/data/houses.js';
import { STEPS } from '../examples/bilkent/data/map.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { ownOf } from '../examples/bilkent/levels.js';
import { GB } from '../geometry/builder/builder.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { EYE, goTo, visit } from './visit-building.js';

test('each faculty keeps its main wall colour from the map to the detailed front', () => {
  for (const letter of Object.keys(FACULTY_WALL)) {
    const { file, colour } = HOUSES.find(house => house.letter === letter);
    assert.equal(BUILDINGS[file].default.front.wall.colour, colour, letter);
  }
});

// The points of a line, so many metres apart at most.
const bentAt = (points, apart) =>
  points.slice(1).flatMap(([x, z], i) => {
    const [a, b] = points[i],
      parts = Math.ceil(Math.hypot(x - a, z - b) / apart);
    return Array.from({ length: parts }, (_, k) => [a + ((x - a) * (k + 1)) / parts, b + ((z - b) * (k + 1)) / parts]);
  });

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
  assert.equal(fronts.length, 4);
  assert.equal(approaches.length, 5);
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

test('steps a house brings with it go up or down as the map tells those steps', () => {
  const { flights } = campusGround(plans),
    told = STEPS.filter(({ climbs }) => climbs),
    known = told.flatMap(row => {
      const line = readMapLine(row.line),
        flight = ownOf(line, flights);
      return flight ? [{ ...row, points: line, flight }] : [];
    }),
    wrong = known.filter(({ climbs, points: [[x, z]], flight: { from, to, y0, y1 } }) => {
      const isUp = Math.hypot(x - from[0], z - from[1]) < Math.hypot(x - to[0], z - to[1]) === y1 > y0;
      return isUp !== climbs > 0;
    });
  assert.ok(known.length >= told.length / 2, `${known.length} of ${told.length} are looked at`);
  assert.deepEqual(wrong.map(({ line }) => line), []); // prettier-ignore
});

test('one comes to MA down its steps from the avenue, or without a step from where the pavement has fallen to its floor', () => {
  const land = layCountry(campusGround(plans)),
    [cos, sin] = [Math.cos(plan.turn), Math.sin(plan.turn)],
    heightAt = (x, z) => land.heightAt(plan.at[0] + x * cos + z * sin, plan.at[1] - x * sin + z * cos) - plan.y,
    door = readBuilding(plan).doors.find(({ name }) => name === 'east main'),
    way = bentAt([[94, 30.1], [88.1, 30.4], [88.1, 41], [85, 43.1]], 1); // prettier-ignore
  assert.equal(door.y, 0, 'on the lowest floor');
  assert.ok(Math.abs(heightAt(85, 43.1)) < 0.05 && Math.abs(heightAt(80, 48)) < 0.05, 'the forecourt lies level with it');
  assert.ok(heightAt(93, 44.9) > 0.9, 'the pavement of the avenue lies over it');
  for (const [i, [x, z]] of way.slice(1).entries()) {
    const rise = Math.abs(heightAt(x, z) - heightAt(...way[i])) / Math.hypot(x - way[i][0], z - way[i][1]);
    assert.ok(rise < 0.08, `a slope of ${rise.toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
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
