import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import ee from '../examples/bilkent/buildings/ee.js';
import { EASTERN_NAME } from '../examples/bilkent/ee-east.js';
import { balconyBays, balconyPlaces } from '../geometry/premises/front-balconies.js';
import { signsOf } from '../geometry/premises/room-dressing.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { infillsOf } from '../geometry/premises/front-lights.js';

const east = readBuilding(ee).fronts.find(({ words }) => words.balconies);

test('the east front of EE has four rows of balconies in three bays, a leaf and a fixed pane behind each', () => {
  const places = balconyPlaces(east.words.balconies, { length: east.length, levels: east.levels, lowest: east.lowest });
  assert.equal(places.length, 36);
  assert.equal(balconyBays(places).length, 3);
  for (const { u0, u1, storey } of places) {
    const glass = east.holes.filter(hole => hole.isOnto && hole.storey === storey && hole.u0 > u0 && hole.u1 < u1);
    assert.ok(glass.length > 0, `no door at ${u0} of storey ${storey}`);
    const first = glass[0];
    assert.ok((first.whole ?? [first.u0, first.u1])[0] >= u0 + 0.1);
  }
});

test('its two strips are glass and panels without a break from the ground to the roof', () => {
  const infills = infillsOf(east.holes, east.levels);
  for (const at of [13.1, 26.9]) {
    const parts = [...east.holes.filter(({ kind }) => kind === 'window'), ...infills]
      .filter(({ u0, u1 }) => u0 < at && u1 > at)
      .sort((a, b) => a.v0 - b.v0);
    assert.equal(parts[0].v0, east.levels[0]);
    for (const [i, part] of parts.entries()) if (i) assert.ok(Math.abs(part.v0 - parts[i - 1].v1) < 1e-6, `a break at ${part.v0}`);
    assert.ok(parts.at(-1).v1 > 11.8);
  }
});

test('its name stands between the windows over the door and the glass round it', () => {
  const beside = east.holes.filter(({ u0, u1 }) => u0 < 24 && u1 > 16),
    foot = Math.min(...beside.filter(({ storey }) => storey === 1).map(({ v0 }) => v0)),
    head = Math.max(...beside.filter(({ storey }) => storey === 0).map(({ v1 }) => v1));
  for (const { y, high } of EASTERN_NAME.slice(0, 2)) assert.ok(y - high / 2 > head - 0.02 && y + high / 2 < foot, `${y}`);
});

test('the entrance of the west lies three whole storeys over the door of the east, and all six are as high', () => {
  const building = readBuilding(ee);
  assert.deepEqual(new Set(building.storeys.map(({ height }) => height)), new Set([4.2]));
  const floorOf = room => building.storeys.find(({ rooms }) => rooms.some(({ name }) => name === room)).y;
  assert.ok(Math.abs(floorOf('entrance') - floorOf('eastHall') - 12.6) < 1e-6);
});

test('its doors are numbered by the floor they lie on, counted from the east door', () => {
  const building = readBuilding(ee),
    signs = signsOf(building);
  for (const { rooms, index } of building.storeys)
    for (const { id } of rooms) {
      const sign = signs.get(id);
      if (sign && /\d/.test(sign)) assert.match(sign, index ? new RegExp(`^(EE-)?${index}\\d\\d$`) : /^(EE-)?\d\d$/);
    }
});

test('the east entrance rises from the parking aisles by five broad steps, a level turn and seven narrower steps', () => {
  const ground = campusGround(laidPlans),
    steps = ground.flights.filter(({ from: [x, z] }) => x > 175 && x < 193 && z > -335 && z < -320).sort((a, b) => b.from[0] - a.from[0]);
  assert.deepEqual(
    steps.map(f => f.steps),
    [5, 7],
  );
  const [lower, upper] = steps,
    { heightAt, surfaceAt } = layCountry(ground);
  assert.ok(lower.width > 2 * upper.width);
  assert.equal(lower.y1, upper.y0);
  for (const x of [182, 185, 188]) assert.ok(Math.abs(heightAt(x, -331) - upper.y0) < 0.03);
  for (const z of [-333, -331, -325, -321]) {
    assert.ok(Math.abs(heightAt(190.5, z) - lower.y0) < 0.03);
    assert.equal(surfaceAt(195, z), 'flags');
    for (let x = 191; x <= 199; x += 0.5) assert.ok(Math.abs(heightAt(x, z) - heightAt(x - 0.5, z)) < 0.075, `hump at ${x} ${z}`);
  }
  // Measure the rise over the last metre from either parking aisle, including the 13 cm kerb.
  for (const x of [193, 196])
    for (const [road, paving] of [
      [-335, -334],
      [-318.5, -319.5],
    ]) {
      assert.equal(surfaceAt(x, road), 'asphalt');
      assert.equal(surfaceAt(x, paving), 'flags');
      const rise = heightAt(x, paving) - heightAt(x, road);
      assert.ok(rise >= 0 && rise < 0.26, `lip of ${rise} at ${x} ${road}`);
    }
});

test('the three court lifts start at street level and name the floors separately from the room numbers', () => {
  const building = readBuilding(ee);
  assert.equal(building.lifts.length, 3);
  for (const { stops } of building.lifts) {
    assert.equal(
      stops.findIndex(({ y }) => y === 0),
      3,
    );
    assert.deepEqual(
      stops.map(({ name }) => name),
      ['0', '1', '2', '3', '4', '5'],
    );
  }
  const signs = signsOf(building);
  for (const { rooms, index } of building.storeys) {
    const labels = rooms.map(room => signs.get(room.id)).filter(Boolean);
    assert.ok(labels.some(label => label.startsWith(index ? 'EE-' + index : 'EE-0')));
  }
});

test('the north teaching rooms have swivel chairs behind long desks above the electronics benches', () => {
  const building = readBuilding(ee);
  for (const storey of [0, 4])
    for (const name of ['northA', 'northB']) {
      const room = building.rooms.find(r => r.name === name && r.storey === storey),
        cell = building.cells.find(c => c.rooms.includes(room)),
        within = buildCell(building, cell).floors.get(room.id),
        { seats, fits } = fitRoom(building, room, within, { detail: 2, isMarked: true }),
        names = fits.flatMap(({ marks }) => marks.map(({ name }) => name));
      if (storey === 0) {
        for (const item of ['oscilloscope', 'powerSupply', 'tryingBoard', 'solderStation']) assert.ok(names.includes(item), item);
      } else {
        const chairs = seats.filter(({ thing }) => thing === 'swivelChair').length;
        assert.ok(chairs >= 45, `${name} has ${chairs} chairs`);
        assert.ok(chairs >= 4 * names.filter(item => item === 'tubeTable').length);
        for (const item of ['whiteboard', 'hungProjector']) assert.ok(names.includes(item), item);
      }
    }
});
