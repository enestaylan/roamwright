// A rising approach west of the gallery, a level walk beyond the drive and trees rooted in the four court beds.
import assert from 'node:assert/strict';
import test from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import mosque, { around, trees } from '../examples/bilkent/buildings/mosque.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { IN_MOSQUE } from '../examples/bilkent/life/mosque.js';
import { COURT } from '../examples/bilkent/mosque/court.js';
import { gardens } from '../examples/bilkent/mosque/gardens.js';
import { garden, onMap, rise, SITE } from '../examples/bilkent/mosque/site.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { readIndoors } from '../motion/towns/people-indoors.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  floor = (x, z) => land.heightAt(...onMap(x, z)) - SITE.y,
  paving = (x, z) => land.surfaceAt(...onMap(x, z));

test('the long walk climbs to the stops, with the seats and lamps on the bank', () => {
  const faults = [];
  for (let up = 2; up <= 88; up += 2) {
    const at = garden(0, up);
    if (Math.abs(floor(...at) - rise(up)) > 0.07 || paving(...at) !== 'setts') faults.push([up, floor(...at), paving(...at)]);
  }
  for (let up = 18; up <= 84; up += 2) {
    const at = garden(14 + (13 * (up - 12.5)) / 83.5, up);
    if (Math.abs(floor(...at) - rise(up)) > 0.07 || paving(...at) !== 'setts')
      faults.push(['second walk', up, floor(...at), paving(...at)]);
  }
  for (const { line, y = 0 } of gardens.walls)
    for (const point of line) if (Math.abs(floor(...point) - y) > 0.05) faults.push(['seat or screen', point, floor(...point), y]);
  for (const { thing, places, y = 0 } of gardens.things)
    if (thing === 'pathLamp')
      for (const point of places) if (Math.abs(floor(...point) - y) > 0.025) faults.push(['lamp', point, floor(...point), y]);
  assert.deepEqual(faults, []);
});

test('both sides of the planted strip lead over the dark joints to the level octagon', () => {
  for (const z of [-42.5, -39.5]) {
    for (let x = 49; x <= 82; x += 0.25) {
      assert.ok(['flags', 'granite'].includes(paving(x, z)), [x, z, paving(x, z)].join());
      assert.ok(Math.abs(floor(x, z)) < 0.01);
    }
    for (let i = 0; i < 10; i++) assert.equal(paving(50.2 + 2.92 * i, z), 'granite');
  }
  assert.equal(paving(64, -41), 'soil');
  assert.equal(paving(84, -41), 'flags');
});

test('one ash in each court planter and all the garden trees clear of paving', () => {
  const standing = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    stems = standing.trees,
    at = (x, z) => {
      let hits = 0;
      for (let i = 0; i < stems.length; i += 5) if (Math.hypot(x - stems[i], z - stems[i + 2]) < 0.15) hits++;
      return hits;
    },
    beds = around.things.find(row => row.thing === 'planter' && row.of === 'polished').places;
  assert.equal(beds.length, 4);
  for (const [u, v] of beds) assert.equal(at(...onMap(u, v)), 1);
  const faults = [];
  for (const { kind, places } of trees)
    for (const [x, z] of places) {
      if (at(...onMap(x, z)) !== 1 || (kind !== 'ash' && !isSoil(paving(x, z)))) faults.push([kind, x, z, paving(x, z)]);
    }
  assert.deepEqual(faults, []);
});

test('the gate and both tiers of court piers share light grey concrete before the sky lights them', () => {
  const north = Math.min(...mosque.outline.map(([, z]) => z)),
    gate = around.walls.find(wall => wall.openings && wall.line[0][1] < north),
    upper = mosque.fronts.find(front => front.near[1] === COURT.north && front.storeys.includes(1)).wall,
    colour = mosque.style.rail.courtColour,
    channels = [colour >> 16, (colour >> 8) & 255, colour & 255];
  assert.ok(Math.min(...channels) >= 192 && Math.max(...channels) - Math.min(...channels) <= 6);
  for (const face of [gate, upper, ...around.colonnades]) {
    assert.equal(face.surface, 'concrete');
    assert.equal(face.colour, colour);
  }
});

test('every group crosses between the court beds and straight through the splayed main door', () => {
  const house = readBuilding({ ...mosque, at: [0, 0], turn: 0, y: 0 }),
    door = house.doors.find(({ name }) => name === 'main'),
    groups = readIndoors(house, IN_MOSQUE).filter(({ floor }) => floor === 0);
  assert.ok(groups.length);
  for (const { ways } of groups) {
    const approach = ways.filter(({ line }) => line.some(([x, z]) => Math.abs(x) < 7 && z < door.z && z > -47));
    assert.ok(approach.some(({ line }) => line.some(([x, z]) => x === door.x && z === door.z)));
    for (const { line, width } of approach) for (const [x] of line) assert.ok(Math.abs(x - door.x) + width / 2 < door.wide / 2);
  }
});
