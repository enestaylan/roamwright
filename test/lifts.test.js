import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshBasicMaterial, Vector3 } from 'three';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { DOOR_STUFFS } from '../geometry/premises/hung-ways.js';
import { createLiftCallers } from '../motion/rooms/lift-callers.js';
import { createLiftRun } from '../motion/rooms/lift-run.js';
import { liftedField } from '../motion/solids/lifted-field.js';
import { createPrismField } from '../motion/solids/prism-field.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlayer } from '../motion/visitor/player.js';
import { drawDoor } from '../rendering/premises/drawn-door.js';
import { drawLift } from '../rendering/premises/drawn-lift.js';
import { LIFT_HOUSE } from './walk-in-plan.js';

const TICK = 1 / 60,
  EYE = 1.7;

const runFor = (run, seconds, who) => {
  for (let i = 0; i < seconds * 60; i++) run.step(TICK, who);
};

test('a plan with lifts has a shaft through its storeys and a door to each', () => {
  const { lifts, doors, rooms } = readBuilding(LIFT_HOUSE);
  assert.deepEqual(
    lifts.map(({ stops }) => stops.map(({ name }) => name)),
    [['0', '1', '2'], ['0', '1'], ['-1', '0', '1', '2']], // prettier-ignore
  );
  for (const { stops, name } of lifts) {
    for (const { door, y } of stops) assert.ok(door && door.lift === name && Math.abs(door.y - y) < 1e-6, `${name} at ${y}`);
    assert.equal(
      new Set(rooms.filter(room => room.name === name).map(room => room.cell)).size,
      1,
      'its shaft is one room from foot to head',
    );
  }
  assert.equal(doors.filter(door => door.lift).length, 9);
  const withLift = lift => ({ ...LIFT_HOUSE, lifts: [lift] });
  assert.throws(() => readBuilding(withLift({ area: [2, 0, 4, 2.2], door: 'north' })), /lift 1: its door is to/);
  assert.throws(() => readBuilding(withLift({ area: [2, 0, 4, 2.2], from: '1', to: '1' })), /goes from storey "1" up to "1"/);
  assert.throws(() => readBuilding(withLift({ area: [2, 0, 3, 2.2] })), /1.2 m each way/);
  assert.throws(() => readBuilding(withLift({ area: [2, 0, 4, 2.2], wide: 1.2 })), /needs a shaft/);
  assert.throws(() => readBuilding(withLift({ area: [12.8, 0, 15, 2.2] })), /stands out of the rooms/);
  // told on a storey it would go through none, and nobody would see that it is missing
  const [ground, ...upper] = LIFT_HOUSE.storeys;
  assert.throws(
    () => readBuilding({ ...LIFT_HOUSE, storeys: [{ ...ground, lifts: LIFT_HOUSE.lifts }, ...upper] }),
    /tell `lifts` on the plan/,
  );
});

test('a shaft beside an outer wall keeps clear of it, and no window opens into it', () => {
  const { lifts, rooms, walls } = readBuilding(LIFT_HOUSE),
    shafts = new Set(rooms.filter(({ name }) => lifts.some(lift => lift.name === name)).map(({ id }) => id));
  for (const { outline, cabin, sill, middle, way } of lifts) {
    const back = Math.min(...outline.map(([, z]) => z));
    assert.deepEqual(way, [0, 1]);
    assert.ok(middle[1] + cabin.back - cabin.deep / 2 - back > 0.35, 'its back stands in the outer wall');
    assert.ok(cabin.back + cabin.deep / 2 < sill, 'it stands in the wall of its doors');
  }
  assert.ok(walls.some(({ a, kind }) => shafts.has(a) && kind === 'outer'));
  for (const { a, holes } of walls) if (shafts.has(a)) assert.ok(!holes.some(({ kind }) => kind === 'window'));
});

test('a lift comes when called, waits, and goes on by itself with somebody in it', () => {
  const run = createLiftRun({ stops: [0, 3.4, 6.8] });
  run.call(2);
  let fastest = 0;
  for (let i = 0; i < 60 * 9; i++) {
    const before = run.y;
    run.step(TICK);
    fastest = Math.max(fastest, (run.y - before) / TICK);
    assert.ok(run.open === 0 || run.goal === null, 'it never goes with its doors open');
  }
  assert.ok(Math.abs(run.y - 6.8) < 1e-9 && run.at === 2 && fastest < 1.21, `${run.y} ${fastest}`);
  runFor(run, 12);
  assert.equal(run.open, 0, 'and shuts them again');
  assert.equal(run.y, 6.8, 'and stays');
  run.call(2);
  runFor(run, 1);
  run.call(0, { isAboard: true });
  runFor(run, 14, { aboard: true });
  assert.equal(run.at, 0);
  assert.throws(() => run.call(7), RangeError);
  // held open by whoever stands in them
  run.call(0);
  runFor(run, 20, { inWay: true });
  assert.equal(run.open, 1);
});

test('it is called by one who comes to it or waits, not by one who goes by, and told a storey by a look', () => {
  const stops = [0, 3.4],
    make = () => {
      const run = createLiftRun({ stops }),
        buttons = [0, 1].map(i => ({ at: [0.7, 1.1 + i * 0.05, 0.3], out: [-1, 0, 0] }));
      return { run, callers: createLiftCallers({ run, stops, wide: 1.4, deep: 1.4, front: 0.84, door: 0.9, buttons }) };
    },
    after = (person, seconds = 1, gaze) => {
      const { run, callers } = make();
      let last;
      for (let i = 0; i < seconds * 60; i++) last = callers.step(TICK, [person], gaze);
      return { run, last };
    };
  assert.ok(after({ off: 0, out: 2.4, up: 3.4, comes: 1.2 }).run.calls.has(1), 'one who comes');
  assert.ok(after({ off: 0.2, out: 2, up: 3.4, comes: 0 }).run.calls.has(1), 'one who waits');
  assert.equal(after({ off: 0, out: 2.4, up: 3.4, comes: -1.2 }).run.calls.size, 0, 'one who goes away');
  assert.equal(after({ off: 2, out: 2, up: 3.4, comes: 0 }).run.calls.size, 0, 'one who stands beside');
  assert.equal(after({ off: 0, out: 2.4, up: 1.8, comes: 1.2 }).run.calls.size, 0, 'one on no floor of its');
  assert.equal(after({ off: 0, out: 0, up: 0, comes: 0 }).last.aboard.length, 1);
  assert.equal(after({ off: 0, out: 0.8, up: 0, comes: 0 }).last.inWay, true);
  const looks = to => {
      const from = [-0.2, 1.65, 0],
        way = new Vector3(...to.map((value, axis) => value - from[axis])).normalize();
      return { from, way: way.toArray() };
    },
    rider = { off: -0.2, out: 0, up: 0, comes: 0 };
  assert.ok(after(rider, 1, looks([0.7, 1.15, 0.3])).run.calls.has(1), 'the button looked at');
  assert.equal(after(rider, 0.3, looks([0.7, 1.15, 0.3])).run.calls.size, 0, 'not by a glance');
  assert.equal(after(rider, 1, looks([0.7, 1.4, 0.3])).run.calls.size, 0, 'nor beside it');
});

test('a lifted field bears at its height now', () => {
  let up = 0;
  const field = liftedField(createPrismField([{ points: [[0, 0], [0, 2], [2, 2], [2, 0]], y0: -0.1, y1: 0, floor: true }]), { up: () => up, low: 0, high: 7 }); // prettier-ignore
  assert.equal(field.ground(1, 1, 0.5), 0);
  up = 3.2;
  assert.equal(field.ground(1, 1, 5), 3.2);
  assert.ok(field.bounds.y + field.bounds.r > 7);
});

// The house with its three lifts, on a slope and turned, with a visitor: as `createWalkInBuilding` has them, without its rooms.
function house() {
  const plan = { ...LIFT_HOUSE, at: [30, -12], y: 2.5, turn: 0.7 },
    building = readBuilding(plan),
    { at, y, turn } = building,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toPlan = ([x, z]) => [(x - at[0]) * cos - (z - at[1]) * sin, (x - at[0]) * sin + (z - at[1]) * cos],
    toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    spaces = createSpaces({ id: 'land', bound: 200, ground: () => -9, ceiling: () => 60, waterLevel: -90 }),
    materials = Object.fromEntries(DOOR_STUFFS.map(stuff => [stuff, new MeshBasicMaterial()])),
    actor = createPlayer(spaces, { eye: EYE, radius: 0.3 }),
    lifts = building.lifts.map(lift => drawLift({ lift, materials, base: y, toWorld }));
  for (const field of [createPrismField(buildingSolids(building)), ...lifts.flatMap(({ fields }) => fields)]) {
    spaces.addOverhead(field);
    spaces.solids.add(field);
  }
  const doors = building.doors.filter(door => door.lift).map(door => drawDoor({ door, building, materials }));
  for (const each of doors) lifts[building.lifts.findIndex(({ name }) => name === each.door.lift)].dress(each);
  const step = (gaze = null) => {
    actor.update(TICK);
    const { player } = actor,
      [x, z] = toPlan([player.x, player.z]),
      person = { x, y: player.y - EYE - y, z, vx: player.vx * cos - player.vz * sin, vz: player.vx * sin + player.vz * cos, radius: 0.3 };
    for (const lift of lifts) {
      const { rose, aboard } = lift.step(TICK, [person], gaze?.(lift));
      if (aboard.length) player.y += rose;
    }
    for (const each of doors) each.step(TICK, []);
  };
  const stand = (x, z, up, yaw = 0) => {
    const [wx, wz] = toWorld([x, z]);
    actor.place(wx, wz, yaw + turn);
    actor.player.y = up + y + EYE;
  };
  const here = () => {
    const [x, z] = toPlan([actor.player.x, actor.player.z]);
    return { x, z, y: actor.player.y - EYE - y };
  };
  const walk = (x, z, seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      const [wx, wz] = toWorld([x, z]),
        { player } = actor;
      player.yaw = Math.atan2(player.x - wx, player.z - wz);
      actor.input.forward = Math.hypot(player.x - wx, player.z - wz) > 0.15 ? 1 : 0;
      step();
    }
    actor.input.forward = 0;
  };
  return { building, lifts, doors, actor, step, stand, here, walk };
}

test('one rides: in at the doors, up with the cabin, and out on the storey over it', () => {
  const { lifts, doors, step, stand, here, walk } = house();
  stand(3, 6, 0);
  walk(3, 1.1, 7);
  assert.ok(here().z < 1.6, `it lets them in: ${JSON.stringify(here())}`);
  let highest = 0;
  for (let i = 0; i < 60 * 12 && !(lifts[0].run.at === 1 && lifts[0].run.open === 1); i++) {
    step();
    const off = here().y - lifts[0].run.y;
    highest = Math.max(highest, Math.abs(off));
  }
  assert.ok(highest < 0.06, `their feet stay on its floor: ${highest}`);
  assert.ok(Math.abs(here().y - 3.4) < 0.05, `and it bore them up: ${here().y}`);
  const open = doors.filter(({ motions }) => motions.some(({ angle }) => angle > 0.5));
  assert.deepEqual(open.map(({ door }) => [door.lift, Math.round(door.y * 10) / 10]), [['lift1', 3.4]], 'the doors of that storey alone stand open'); // prettier-ignore
  walk(3, 6, 5);
  assert.ok(here().z > 5 && Math.abs(here().y - 3.4) < 0.05, `out on the storey: ${JSON.stringify(here())}`);
});

test('nobody walks into a shaft, on any storey', () => {
  const { building, lifts, stand, here, walk } = house();
  for (const [i, lift] of building.lifts.entries())
    for (const { y } of lift.stops) {
      if (Math.abs(lifts[i].run.y - y) < 0.1) continue;
      stand(lift.middle[0], lift.middle[1] + lift.sill + 0.7, y);
      walk(lift.middle[0], lift.middle[1], 0.8);
      assert.ok(here().z > lift.middle[1] + lift.sill && Math.abs(here().y - y) < 0.05, `${lift.name} at ${y}: ${JSON.stringify(here())}`);
    }
});

test('what a cabin is built of is whole: its light, its plate and its doors', () => {
  const { lifts, doors } = house();
  for (const { group, callers } of lifts) {
    let corners = 0;
    group.traverse(({ geometry }) => {
      if (!geometry) return;
      const { position, aInteriorLamp } = geometry.attributes;
      corners += position.count;
      assert.ok(position.array.every(Number.isFinite));
      if (aInteriorLamp)
        assert.ok(
          aInteriorLamp.array.some(value => value > 0.05),
          'its lamp lights it',
        );
    });
    assert.ok(corners > 400 && corners < 30000, `${corners} corners`);
    assert.equal(callers.gazed, null);
  }
  for (const { plate } of doors) assert.equal(plate.buttons.length, 1);
});

test('a glass lift keeps clear of the court and opens on the same line below it', () => {
  const court = {
    cut: 'x',
    at: [5, 10],
    parts: [
      { name: 'hall', doors: [{ at: [0, 5] }] },
      { cut: 'z', at: [2, 8], parts: [{ name: 'north' }, { name: 'court', sky: true }, { name: 'south' }] },
      { name: 'east' },
    ],
  };
  const plan = {
    name: 'Gallery',
    outline: LIFT_HOUSE.outline,
    storeys: [
      { height: 3.5, rooms: { name: 'store' } },
      { height: 3.5, rooms: court },
    ],
    lifts: [{ area: [5, 4, 7, 6], door: '-x', blind: false, cabin: { walls: 'glass' } }],
    fronts: [
      { near: [7, 5], thick: 0.28, glazed: { across: 1, up: 4 } },
      { near: [6, 4], thick: 0.2, windows: null },
      { near: [6, 6], thick: 0.3, windows: null },
    ],
  };
  const {
    lifts: [lift],
    walls,
    rooms,
  } = readBuilding(plan);
  const { cabin, middle, stops } = lift;
  assert.ok(Math.abs(middle[0] - cabin.back + cabin.deep / 2 - (7 - 0.28 - 0.05)) < 1e-6);
  assert.ok(Math.abs(middle[1] - cabin.wide / 2 - (4 + 0.2 + 0.05)) < 1e-6);
  assert.ok(Math.abs(middle[1] + cabin.wide / 2 - (6 - 0.3 - 0.05)) < 1e-6);
  for (const { door } of stops) {
    assert.ok(Math.abs(door.z - middle[1]) < 1e-6);
    assert.equal(door.x, 5);
  }
  const windows = walls.filter(w => rooms[w.a].name === lift.name).flatMap(w => w.holes.filter(h => h.kind === 'window'));
  assert.equal(windows.length, 1);
  assert.deepEqual(windows[0].panes, [1, 4]);
});

test('a lift can open onto a roof terrace, but not into the next shaft', () => {
  const plan = {
    name: 'Terrace',
    outline: LIFT_HOUSE.outline,
    storeys: [
      { height: 3.5, rooms: { name: 'hall', doors: [{ at: [0, 5] }] } },
      { height: 3.5, rooms: { cut: 'x', at: [7], parts: [{ name: 'upper' }, { name: 'roof', sky: true }] } },
    ],
    lifts: [{ area: [5, 4, 7, 6], door: '+x' }],
    fronts: [{ near: [7, 5], thick: 0.4 }],
  };
  const {
    lifts: [lift],
  } = readBuilding(plan);
  const { middle, cabin, stops } = lift;
  assert.ok(Math.abs(middle[0] + cabin.back + cabin.deep / 2 - (7 - 0.4 - 0.065)) < 1e-6);
  assert.equal(stops[1].door.to, 'roof');
  assert.throws(() => readBuilding({ ...plan, lifts: [...plan.lifts, { area: [7, 4, 9, 6] }] }), /opens to no room/);
});
