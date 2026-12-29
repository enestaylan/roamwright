import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildVehicle } from '../geometry/vehicles/vehicle-build.js';
import { canopy, handlebars, lamp, panel, seat, tray } from '../geometry/vehicles/vehicle-fixtures.js';
import { drivenKinds, vehicleKind } from '../geometry/vehicles/vehicle-kinds.js';
import { cycleFrame, spokedWheel } from '../geometry/vehicles/bicycle.js';
import { cargoBox } from '../geometry/vehicles/vehicle-bodywork.js';
import { lampInsides, lineSign, mirrors, plates, trimmings } from '../geometry/vehicles/vehicle-fittings.js';
import { busRoom, carSeats, doorCards } from '../geometry/vehicles/vehicle-inside.js';
import { VEHICLE_FACE, VEHICLE_LEVELS, VehicleMesh } from '../geometry/vehicles/vehicle-mesh.js';
import { plainBody } from '../geometry/vehicles/vehicle-plain-body.js';
import { chassis, roadWheel } from '../geometry/vehicles/vehicle-running.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { createSignals } from '../motion/towns/signal-phases.js';
import { streetLanes } from '../motion/towns/street-lanes.js';
import { createStreetTraffic } from '../motion/towns/street-traffic.js';
import { standingCars } from '../rendering/vehicles/street-traffic-view.js';
import '../examples/modern-town/kinds.js';

const PAINT = [[0xffffff, 1, 0]],
  levels = VEHICLE_LEVELS.map((_, level) => level);

function boundsOf({ position }) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3], value);
    high[i % 3] = Math.max(high[i % 3], value);
  });
  return { low, high, size: high.map((value, k) => value - low[k]) };
}
const sound = vehicle => vehicle.position.every(Number.isFinite) && vehicle.normal.every(Number.isFinite);

test('a carrier made of parts stands on three wheels, the one in front steers, and it is as long as it is driven', () => {
  const kind = vehicleKind('carrier');
  let last = Infinity;
  for (const level of levels) {
    const vehicle = buildVehicle(kind, level),
      { low, size } = boundsOf(vehicle);
    assert.ok(sound(vehicle), `${level} has a corner nowhere`);
    assert.ok(Math.abs(low[1]) < 0.03, `${level} stands ${low[1]} m over the road`);
    assert.ok(Math.abs(size[2] - kind.street.length) < 0.12, `${level} is ${size[2]} m long`);
    assert.ok(size[0] < kind.street.width + 0.6 && size[1] < 1.95, `${level}: ${size}`);
    assert.ok(vehicle.index.length < last, `${level} has as many triangles as nearer by`);
    last = vehicle.index.length;
    // what touches the road: one wheel in the middle ahead, one on each side behind
    const feet = new Set();
    for (let i = 0; i < vehicle.position.length; i += 3) {
      const [x, y, z] = vehicle.position.slice(i, i + 3);
      if (y < 0.03) feet.add(`${z > 0 ? 'ahead' : 'behind'} ${Math.abs(x) < 0.2 ? 'middle' : x > 0 ? 'left' : 'right'}`);
    }
    assert.deepEqual([...feet].sort(), ['ahead middle', 'behind left', 'behind right'], `level ${level}`);
  }
  const { shape } = buildVehicle(kind, 0);
  assert.equal(shape.axles.length, 2);
  assert.equal(shape.seats.length, 1);
});

test('a kind of the world’s own drives and parks among the others with nothing told of it', () => {
  assert.ok(drivenKinds().some(({ name }) => name === 'carrier'));
  const { plan } = planQuarter({ seed: 7 }),
    traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 90, seed: 3 }),
    parked = standingCars(plan, { heightAt: () => 0, seed: 7 });
  for (let i = 0; i < 100; i++) traffic.update(0.1, i * 0.1);
  assert.ok(
    traffic.vehicles.some(({ kind }) => kind.name === 'carrier'),
    'none drives',
  );
  assert.ok(
    parked.some(({ name }) => name === 'carrier'),
    'none is parked',
  );
});

test('a part that has its place by itself is had alone, and one that needs another says which', () => {
  const into = level => ({ mesh: new VehicleMesh(), glass: new VehicleMesh(), level });
  for (const part of [spokedWheel, cargoBox, chassis, roadWheel, plainBody, carSeats, busRoom, panel, tray, canopy, lamp, seat, handlebars])
    for (const level of levels) part(into(level), {});
  for (const part of [mirrors, plates, lineSign, lampInsides, trimmings, doorCards, cycleFrame])
    assert.throws(() => part(into(0), {}), /stands? on|line the/);
});

test("a box can bear its firm's paint, on its skin and never through it", () => {
  const box = { long: 5, wide: 2.4, low: 1, high: 3.2 },
    paintOf = (livery, level) => {
      const mesh = new VehicleMesh();
      cargoBox({ mesh, glass: new VehicleMesh(), level }, { ...box, livery });
      return Array.from(mesh.face, (face, i) => (face === VEHICLE_FACE.paint ? mesh.position.slice(i * 3, i * 3 + 3) : null)).filter(
        Boolean,
      );
    };
  for (const level of levels) {
    const [bare, painted] = [paintOf(false, level), paintOf(true, level)];
    if (level === 4) assert.equal(painted.length, bare.length, 'none from afar');
    else assert.ok(painted.length > bare.length + 40);
    for (const [x, y, z] of painted.slice(bare.length)) {
      assert.ok(y > box.low && y < box.high);
      assert.ok(Math.abs(Math.abs(x) - box.wide / 2) < 0.02 || Math.abs(z + box.long) < 0.02, `${x} ${y} ${z}`);
    }
  }
});

test('a plain body takes any measures: a cab, a minibus and a craft without wheels', () => {
  const bodies = {
    cab: { long: 1.3, wide: 1.1, low: 0.3, high: 1.65, windows: 1 },
    minibus: { long: 6.4, wide: 2.05, low: 0.32, high: 2.55, windows: 5, doors: 2, axles: [1, 4.9], radius: 0.35 },
    van: { long: 4.6, wide: 1.8, high: 2, windows: 1, loads: true, axles: [0.8, 3.7] },
    craft: { long: 4, wide: 1.8, low: 0.35, high: 1.6, nose: 1.1, soft: 0.9, windows: 1, mirrors: false },
  };
  for (const [name, body] of Object.entries(bodies))
    for (const level of levels) {
      const { axles = [] } = body,
        recipe = { body: { part: plainBody, ...body } };
      if (axles.length) recipe.wheels = { part: roadWheel, on: 'body.wheels' };
      const vehicle = buildVehicle({ title: name, recipe, paint: PAINT }, level),
        { low, size } = boundsOf(vehicle);
      assert.ok(sound(vehicle), `${name} ${level}`);
      assert.ok(Math.abs(size[2] - body.long) < 0.12 && size[0] < body.wide + 0.5, `${name} ${level}: ${size}`);
      if (axles.length) assert.ok(Math.abs(low[1]) < 0.03, `${name} ${level} stands ${low[1]} m over the road`);
      else assert.ok(low[1] > body.low - 0.12, `${name} ${level} reaches down to ${low[1]}`);
    }
});

test('each plain fixture keeps within its measures, and stands where its joint and its shifts put it', () => {
  const fixtures = [
    [panel, { wide: 1, high: 0.5, long: 0.1 }, [1, 0.5, 0.1]],
    [tray, { wide: 1.2, long: 1.6, high: 0.4 }, [1.2, 0.4, 1.6]],
    [canopy, { wide: 1.2, long: 1.5, high: 1.4, bow: 0.1 }, [1.2, 1.5, 1.5]],
    [lamp, { size: 0.2, pair: 1 }, [1.22, 0.22, 0.13]],
    [seat, { wide: 1, high: 0.4, back: 0.5, people: 2 }, [1, 0.95, 0.75]],
    [handlebars, { wide: 0.7, high: 0.5 }, [0.72, 0.54, 0.24]],
  ];
  for (const [part, params, most] of fixtures)
    for (const level of levels) {
      const at = extra => ({
          title: part.name,
          paint: PAINT,
          recipe: { chassis: { part: chassis, long: 3, axles: [] }, it: { part, on: 'chassis.inside', ...params, ...extra } },
        }),
        here = buildVehicle(at({}), level);
      if (!here.position.length) continue; // too small to be seen from so far
      assert.ok(sound(here));
      const { size, low } = boundsOf(here);
      size.forEach((value, k) => assert.ok(value < most[k] + 0.08, `${params.wide} ${level}: ${size} over ${most}`));
      const moved = boundsOf(buildVehicle(at({ aside: 0.3, up: 0.7, ahead: -0.4 }), level)).low;
      [0.3, 0.7, -0.4].forEach((by, k) => assert.ok(Math.abs(moved[k] - low[k] - by) < 1e-5));
    }
});
