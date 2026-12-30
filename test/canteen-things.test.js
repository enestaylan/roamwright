/** What lies about where many are cooked for, and the floors and rails about it: that each stands as told at any size, and is cheap from afar. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { ROOM } from '../geometry/builder/city-surface.js';
import { GB } from '../geometry/builder/builder.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { laidFloor, stripedFloor } from '../geometry/premises/floor-stripes.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { airDuct, drinksTap, hoodWasher, steamOven, tiltKettle } from '../geometry/props/canteen-machine-parts.js';
import { barredCage, foldedSign, lidBin, mopBucket } from '../geometry/props/cleaning-parts.js';
import { bottleRows, dishPile, glassRack, hookRail } from '../geometry/props/cookware-parts.js';
import { CLEANING, COOKWARE, DIVIDERS } from '../geometry/props/cookware-kinds.js';
import { lowWall } from '../geometry/props/room-divider-parts.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { polygonArea } from '../math/plane/polygon.js';

const placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at),
  sizeOf = (part, told) => {
    const into = new GB(),
      joints = part(into, told),
      { position } = into.parts(false),
      [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; // prettier-ignore
    position.forEach((value, i) => {
      assert.ok(Number.isFinite(value));
      low[i % 3] = Math.min(low[i % 3], value);
      high[i % 3] = Math.max(high[i % 3], value);
    });
    return { low, high, joints, triangles: into.drawn / 3 };
  };

test('every kind of a canteen stands on its floor or hangs, within the room it takes, and is light from afar', () => {
  for (const [name, { hangs }] of Object.entries({ ...COOKWARE, ...CLEANING, ...DIVIDERS })) {
    const count = detail => {
      const into = new GB();
      buildThing(into, name, { detail });
      return into.drawn / 3;
    };
    assert.ok(count(2) < 900 && count(2) <= count(0) / 2, `${name}: ${count(0)} and ${count(2)}`);
    const { low, high } = sizeOf((into, told) => buildThing(into, name, told), {}),
      room = roomOf({ ...COOKWARE, ...CLEANING, ...DIVIDERS }[name]);
    if (!hangs) assert.ok(Math.abs(low[1]) < 0.01, `${name} stands ${low[1]} off its floor`);
    assert.ok(high[0] - low[0] < room.wide * 1.15 + 0.08, `${name} is ${high[0] - low[0]} wide in ${room.wide}`);
  }
});

test('machines have the size they are told, and their places lie in them', () => {
  const oven = sizeOf(steamOven, { wide: 1.2, high: 2, trays: 9 });
  assert.equal(oven.joints.trays.length, 9);
  assert.ok(oven.joints.trays.every(each => placeOf(each).y > 0.6 && placeOf(each).y < 2));
  const washer = sizeOf(hoodWasher, { bench: 0 });
  assert.equal(washer.joints.benches.length, 0);
  assert.ok(washer.high[0] < 0.45, 'no bench, and it is as broad as itself');
  assert.equal(sizeOf(drinksTap, { tanks: 5 }).joints.cups.length, 5);
  assert.ok(placeOf(tiltKettle(new GB(), { full: 1 }).inside).y > placeOf(tiltKettle(new GB(), { full: 0.2 }).inside).y);
  const duct = sizeOf(airDuct, { long: 9, round: true, wide: 0.4, drop: 0.2 });
  assert.ok(Math.abs(duct.high[0] - 4.5) < 0.02 && duct.high[1] < 0.001 && duct.low[1] < -0.59, 'it hangs under its joint');
});

test('piles, racks, rails and bins are what they are told', () => {
  assert.ok(sizeOf(dishPile, { count: 30 }).high[1] > sizeOf(dishPile, { count: 6 }).high[1]);
  assert.ok(sizeOf(glassRack, { racks: 4 }).high[1] > 0.35);
  assert.equal(hookRail(new GB(), { wide: 1, every: 0.25 }).hooks.length >= 3, true);
  const fits = { wide: 0.5, deep: 0.3, high: 0.2 },
    bottles = sizeOf(bottleRows, { fits, gone: 0 });
  assert.ok(bottles.high[1] <= 0.2 && bottles.high[0] <= 0.25 && bottles.high[2] <= 0.16, 'they keep to their shelf');
  const shut = sizeOf(lidBin, { high: 0.8 });
  assert.ok(Math.abs(shut.high[1] - 0.8) < 0.06);
  assert.ok(sizeOf(lidBin, { high: 0.8, opened: 1.5 }).high[1] > 1.1, 'its lid stands up');
  assert.ok(Math.abs(sizeOf(foldedSign, { high: 0.9 }).high[1] - 0.9 * Math.cos(0.24)) < 0.02);
  assert.ok(sizeOf(mopBucket, { mop: 0 }).high[1] < 0.5);
});

test('a cage of bars keeps to its size with its gate shut, and the gate swings out before it', () => {
  const [wide, deep, high] = [2.9, 1.1, 1.45],
    shut = sizeOf(barredCage, { wide, deep, high }),
    ajar = sizeOf(barredCage, { wide, deep, high, gate: 0.8, ajar: 1.2 });
  for (const [i, half] of [
    [0, wide / 2],
    [2, deep / 2],
  ])
    assert.ok(Math.abs(shut.high[i] - half) < 0.01 && Math.abs(shut.low[i] + half) < 0.01);
  assert.ok(Math.abs(shut.high[1] - high) < 0.01 && Math.abs(shut.low[1]) < 0.01, 'it stands on the ground');
  assert.ok(ajar.high[2] > deep / 2 + 0.6 && ajar.high[0] < wide / 2 + 0.01);
  assert.ok(sizeOf(barredCage, { wide, deep, high, gate: 0 }).high[0] > 1.4, 'it may have no gate');
});

test('a cast wall has a continuous bevel across the top but a full foot', () => {
  const into = new GB();
  lowWall(into, { wide: 8, high: 0.6, deep: 0.2, kick: 0, coping: 0, ease: 0.025 });
  const { position } = into.parts(false);
  let crown = 0,
    foot = 0;
  for (let i = 0; i < position.length; i += 3) {
    const x = Math.abs(position[i]),
      y = position[i + 1],
      z = Math.abs(position[i + 2]);
    if (y > 0.599) {
      assert.ok(x > 3.97 && x < 3.98);
      crown = Math.max(crown, z);
    }
    if (y < 0.001) foot = Math.max(foot, z);
  }
  assert.ok(Math.abs(crown - 0.075) < 0.001 && Math.abs(foot - 0.1) < 0.001);
});

test('a low wall holds earth or a screen where it is told to', () => {
  const planted = lowWall(new GB(), { wide: 3, deep: 0.5, trough: 0.3 });
  assert.ok(Math.abs(planted.soil.wide - 2.9) < 0.01);
  assert.equal(lowWall(new GB(), {}).soil, undefined);
  const into = { cloth: new GB(), wood: new GB(), polished: new GB(), clear: new GB() };
  lowWall(into, { screen: 0.6 });
  assert.ok(into.clear.drawn && into.polished.drawn && into.wood.drawn);
});

test('the bands of a floor cover all of it once, and run on from room to room', () => {
  const area = list => list.reduce((sum, part) => sum + Math.abs(polygonArea(part)), 0),
    room = [[-3, -2], [-3, 2.5], [4, 2.5], [4, -2]]; // prettier-ignore
  for (const along of ['x', 'z']) {
    const { own, other } = stripedFloor([room], { wide: [0.9, 0.3], along });
    assert.ok(Math.abs(area(own) + area(other) - 31.5) < 1e-6);
    assert.ok(Math.abs(area(other) / 31.5 - 0.25) < 0.05, `${along}: ${area(other) / 31.5}`);
  }
  const beside = [[4, -2], [4, 2.5], [6, 2.5], [6, -2]], // prettier-ignore
    edges = list => new Set(list.flatMap(part => part.map(([, z]) => z.toFixed(4))));
  assert.deepEqual(edges(stripedFloor([room]).other), edges(stripedFloor([beside]).other));
});

test('what is let into a floor takes its place: a slanting band, a shape, the later over the earlier, and none of it lies twice', () => {
  const area = list => list.reduce((sum, part) => sum + Math.abs(polygonArea(part)), 0),
    room = [[0, 0], [0, 9], [9, 9], [9, 0]], // prettier-ignore
    BRASS = { surface: 'metal', colour: 0xb8923e },
    inlays = [
      { line: [[-2, -2], [11, 11]], wide: 0.5, surface: 'granite', wear: 0 }, // prettier-ignore
      { outline: [[4, 4], [4, 5], [5, 5], [5, 4]], ...BRASS }, // prettier-ignore
    ],
    laid = laidFloor([room], { surface: 'flags', wear: 0.4, stripes: { colour: 0x333333, wide: [2, 1] }, inlays });
  assert.deepEqual(laid.map(({ stuff }) => stuff.surface), ['flags', 'flags', 'granite', 'metal']); // prettier-ignore
  assert.ok(Math.abs(laid.reduce((sum, { parts }) => sum + area(parts), 0) - 81) < 1e-6, 'all of it once');
  assert.ok(Math.abs(area(laid[3].parts) - 1) < 1e-6, 'the last lies whole');
  assert.ok(
    Math.abs(area(laid[2].parts) - (0.5 * 9 * Math.SQRT2 - 0.125 - (0.5 * Math.SQRT2 - 0.125))) < 1e-6,
    'the band, cut off at the walls and under the last',
  );
  assert.deepEqual(laid[2].stuff, { surface: 'granite', wear: 0 }, 'with its own words over those of the floor');
  assert.equal(laidFloor([room], { surface: 'wood' }).length, 1);
  assert.throws(() => laidFloor([room], { inlays: [{ wide: 1 }] }), /outline/);
});

test('a rail of glass has panes, and its painted windows are those of the rooms behind them', () => {
  const plan = {
      name: 'Two floors',
      outline: [[0, 0], [0, 12], [16, 12], [16, 0]], // prettier-ignore
      style: { rail: { glass: true }, floor: { stripes: { colour: 0x555555 } } },
      storeys: [
        {
          height: 3.6,
          rooms: { name: 'hall', use: 'refectory', doors: [{ at: [8, 12], wide: 1.6 }] },
          stairs: [{ area: [2, 2, 5, 7], up: '-z', turns: 1, wide: 1.2 }],
        },
        { height: 3.2, rooms: { name: 'desk', use: 'office' } },
      ],
    },
    building = readBuilding(plan),
    upper = building.cells.find(({ rooms }) => rooms[0].name === 'desk'),
    plain = readBuilding({ ...plan, style: {} }),
    panesOf = (from, cell) => buildCell(from, from.cells[cell.id]).panes.faces;
  assert.ok(panesOf(building, upper) > 3);
  // what a rail does not say is the usual one's: it stands, and as high
  const { panes, faces } = buildCell(building, building.cells[upper.id]),
    heights = Array.from({ length: panes.faces * 4 }, (_, i) => panes.position[i * 3 + 1]);
  assert.ok(Math.abs(Math.max(...heights.filter(y => y < 4.7)) - 4.53) < 0.02, `${Math.max(...heights)}`);
  for (const { position, faces: count } of [panes, faces]) assert.ok(position.subarray(0, count * 12).every(Number.isFinite));
  assert.equal(panesOf(plain, upper), 0);
  const { painted } = buildOutside(building),
    shown = Array.from({ length: painted.faces }, (_, i) => [painted.kind[i * 16], painted.position[i * 12 + 1]]);
  assert.ok(shown.some(([kind, foot]) => foot > 3.6 && kind === ROOM.office));
  assert.ok(shown.some(([kind]) => kind === ROOM.hall));
  assert.ok(!shown.some(([kind, foot]) => foot < 3 && kind === ROOM.office), 'where they eat is no office');
});

test('paving before a door has the edge it is told, and none if not', () => {
  const outline = [[0, 0], [0, 6], [6, 6], [6, 0]], // prettier-ignore
    paved = { outline: [[1, 6], [1, 9], [5, 9], [5, 6]] }, // prettier-ignore
    edgeOf = more => groundAround({ outline }, { aprons: [{ ...paved, ...more }] }).areas[0].edge;
  assert.equal(edgeOf({}), undefined);
  assert.deepEqual(edgeOf({ edge: { width: 0.2 } }), { width: 0.2 });
});
