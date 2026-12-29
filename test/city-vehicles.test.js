import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carrierBox } from '../geometry/vehicles/bicycle.js';
import { cabBench, pedalFrame } from '../geometry/vehicles/pedal-cab.js';
import { upperDeck } from '../geometry/vehicles/upper-deck.js';
import { buildVehicle } from '../geometry/vehicles/vehicle-build.js';
import { defineCityVehicles, drivenKinds, vehicleKind } from '../geometry/vehicles/vehicle-kinds.js';
import { VEHICLE_FACE, VEHICLE_LEVELS, VEHICLE_PLATE, VehicleMesh } from '../geometry/vehicles/vehicle-mesh.js';
import { createKindList } from '../runtime/kinds/kinds.js';

const levels = VEHICLE_LEVELS.map((_, level) => level),
  ASKED = ['tallTaxi', 'tourBus', 'doubleDecker', 'pedalCab'],
  room = level => ({ mesh: new VehicleMesh(), glass: new VehicleMesh(), level });

test('the vehicles only some cities have drive where a world asks for them, and nowhere else', () => {
  const list = createKindList(),
    before = drivenKinds(list).map(({ name }) => name);
  for (const name of ASKED) assert.ok(!before.includes(name), `${name} drives unasked`);
  defineCityVehicles({ taxi: { often: 9, paint: [[0xf2a900, 1, 0]] }, tallTaxi: { often: 4 }, hatch: { often: 0 } }, list);
  const after = drivenKinds(list),
    often = name => after.find(row => row.name === name)?.often;
  assert.equal(often('taxi'), 9);
  assert.equal(often('tallTaxi'), 4);
  assert.equal(often('hatch'), 0);
  assert.deepEqual(vehicleKind('taxi', list).paint, [[0xf2a900, 1, 0]]);
  assert.ok(!drivenKinds().some(({ name }) => name === 'tallTaxi'), 'another world has it too');
  assert.throws(() => defineCityVehicles({ taxy: {} }, list), /taxi/);
});

test('they are whole at every distance and stand on the road', () => {
  for (const name of ASKED)
    for (const level of levels) {
      const { position, normal } = buildVehicle(vehicleKind(name), level);
      assert.ok(position.every(Number.isFinite) && normal.every(Number.isFinite), `${name} ${level}`);
      let low = Infinity;
      for (let i = 1; i < position.length; i += 3) low = Math.min(low, position[i]);
      assert.ok(Math.abs(low) < 0.04, `${name} ${level} stands ${low} m over the road`);
    }
});

test('an upper deck seats people in rows from the front, and a roof over it takes more to build', () => {
  const plan = { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]] },
    faces = told => {
      const into = room(0);
      upperDeck(into, told);
      return into.mesh.parts().index.length + into.glass.parts().index.length;
    };
  const { seats } = upperDeck(room(0), plan);
  assert.equal(seats.length % 4, 0);
  assert.ok(seats.length >= 32);
  assert.ok(faces({ ...plan, cover: [0, 9] }) > faces({ ...plan, cover: [0.3, 3.4] }));
  assert.ok(faces({ ...plan, cover: [0.3, 3.4] }) > faces(plan));
});

test('few riders are spread over a bus of two decks, its driver first', () => {
  const { shape } = buildVehicle(vehicleKind('doubleDecker'), 0),
    first = shape.seats.slice(0, 13),
    upper = first.filter(([, hip]) => hip > 2.4).length;
  assert.ok(upper >= 3 && upper <= 10, `${upper} of 13 are upstairs`);
  assert.ok(shape.seats[0][1] < 2, 'its driver is not at the wheel');
  const along = first.map(([, , z]) => z);
  assert.ok(Math.max(...along) - Math.min(...along) > 5, 'they all sit in one place');
});

test('a pedal cab has a bench for two behind its driver, with a hood or without', () => {
  const bare = room(0),
    hooded = room(0);
  assert.equal(cabBench(bare, { hood: 0 }).seats.length, 2);
  cabBench(hooded, { hood: 0.9 });
  assert.ok(hooded.mesh.parts().index.length > bare.mesh.parts().index.length);
  assert.throws(() => pedalFrame(room(0), {}), /chassis/);
  assert.equal(buildVehicle(vehicleKind('pedalCab'), 0).shape.seats.length, 3);
});

test('by night the lamps of a bus light the seats under its roof, and none on a deck under the sky', () => {
  const openSeats = cover => {
    const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 };
    upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]], ...(cover && { cover }) });
    assert.equal(into.mesh.open, false, 'what is laid after the deck is inside again');
    const { face, mark } = into.mesh.parts(),
      cloth = [...face.keys()].filter(i => face[i] === VEHICLE_FACE.cloth);
    return cloth.filter(i => mark[i * 3 + 1] === 1).length / cloth.length;
  };
  assert.equal(openSeats(null), 1);
  assert.equal(openSeats([0, 9]), 0);
  const some = openSeats([0.3, 3.4]);
  assert.ok(some > 0.5 && some < 1, `${some} of its seats are under the sky`);
});

test('a city gives its bicycles a box on the rack, and only its own', () => {
  const list = createKindList();
  defineCityVehicles({ bicycle: { adds: { box: { part: carrierBox, on: 'chassis.inside' } } } }, list);
  const corners = kind => buildVehicle(kind, 0).position.length;
  assert.ok(corners(vehicleKind('bicycle', list)) > corners(vehicleKind('bicycle')));
});

test('a cab carries the plates of a car for hire, any other its own', () => {
  const plateOf = name => {
    const { face, mark } = buildVehicle(vehicleKind(name), 0);
    return new Set([...face].flatMap((n, i) => (Math.round(n) === VEHICLE_FACE.plate ? [mark[i * 3]] : [])));
  };
  assert.deepEqual([...plateOf('taxi')], [VEHICLE_PLATE.hired]);
  assert.deepEqual([...plateOf('saloon')], [VEHICLE_PLATE.own]);
});

test('road spray follows the first and last axles on every painted panel, even at a door seam', () => {
  for (const name of ['taxi', 'tallTaxi', 'lorry']) {
    const { face, mark, shape } = buildVehicle(name),
      [front, rear] = [shape.axles[0], shape.axles.at(-1)].map(axle => Math.fround(shape.length / 2 - axle));
    let painted = 0;
    for (let i = 0; i < face.length; i++) {
      if (face[i] !== VEHICLE_FACE.paint && face[i] !== VEHICLE_FACE.second && face[i] !== VEHICLE_FACE.gloss) continue;
      assert.equal(mark[i * 3 + 1], front, name);
      assert.equal(mark[i * 3 + 2], rear, name);
      painted++;
    }
    assert.ok(painted > 0, name);
  }
});
