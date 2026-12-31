// A closed house from one row: on its own outline and the land under it, shut, with a front of its own where a stretch of its wall says so.
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { floorOnSlope, houseBody } from '../geometry/premises/house-body.js';
import { readBuilding } from '../geometry/premises/building-plan.js';

const windows = { every: 3, width: 1.2, sill: 0.9, head: 2.3 },
  looks = {
    flats: { windows, crown: { kind: 'parapet', high: 0.4 } },
    grid: { windows: { ...windows, every: 40 }, only: [0] },
    deep: { windows: { ...windows, every: 6 }, isBelow: true },
  },
  points = [[100, 20], [100, 32], [130, 32], [130, 20]], // prettier-ignore
  groundAt = (x, z) => (z - 20) * 0.25,
  row = { points, name: 'Block', storeys: [3, 3, 3], colour: 0xffffff, look: 'flats' };

test('it stands where the map has it, its floor by the land under it, with a door it was given or one in its longest wall', () => {
  const plan = houseBody(row, { looks, groundAt }),
    building = readBuilding(plan);
  assert.deepEqual(plan.at, [100, 20]);
  assert.equal(plan.y, floorOnSlope(points, groundAt));
  assert.ok(plan.y > 0 && plan.y < 3);
  const [door] = building.doors.filter(({ isOuter }) => isOuter);
  assert.ok(door.barred);
  assert.ok(Math.abs(door.x - 15) < 0.01, 'in the middle of a long wall');
  const told = readBuilding(houseBody({ ...row, y: 7, doors: [[100, 26]] }, { looks, groundAt }));
  assert.equal(told.y, 7);
  assert.ok(Math.abs(told.doors[0].x) < 0.5 && Math.abs(told.doors[0].z - 6) < 0.01);
});

test('a stretch of its wall has a front of its own, on the storeys it is told', () => {
  const holesOf = look => {
    const { fronts } = readBuilding(
        houseBody({ ...row, cellars: 1, fronts: [{ from: [100, 32], to: [130, 32], look }] }, { looks, groundAt }),
      ),
      front = fronts.find(({ from, to }) => from[1] === 12 && to[1] === 12);
    return front.holes.filter(({ kind }) => kind === 'window').map(({ storey }) => storey);
  };
  assert.equal(new Set(holesOf('grid')).size, 1, 'one storey alone');
  assert.ok(new Set(holesOf('deep')).size >= 3, 'down into the cellar');
  assert.throws(() => houseBody({ ...row, fronts: [{ from: [1, 1], to: [130, 32], look: 'grid' }] }, { looks, groundAt }), /no corner/);
});

test('a wall can be of another stuff from one storey up', () => {
  const [stone, plaster] = [0x998877, 0xffffff],
    faced = { windows, wall: { surface: 'stone', colour: stone }, upper: { from: 2, wall: { surface: 'render', colour: plaster } } },
    { fronts } = readBuilding(
      houseBody(
        { ...row, cellars: 1, storeys: [3, 3, 3, 3], fronts: [{ from: [100, 32], to: [130, 32], look: 'faced' }] },
        { looks: { ...looks, faced }, groundAt },
      ),
    ),
    front = fronts.find(({ from, to }) => from[1] === 12 && to[1] === 12);
  // under it the foot in the ground and a cellar
  assert.deepEqual(front.own.map(({ wall }) => wall.colour), [stone, stone, stone, stone, plaster]); // prettier-ignore
  assert.equal(
    new Set(front.holes.filter(({ kind }) => kind === 'window').map(({ storey }) => storey)).size,
    4,
    'its windows go on up from the cellar',
  );
});

test('the glazed frame of a shut entrance fits its opening and leaves the door barred', () => {
  const entrance = { wide: 3.2, high: 2.55, panes: [4, 1], bar: 0.1, frame: 0x432715 },
    plan = houseBody(row, { looks: { flats: { ...looks.flats, entrance } }, groundAt }),
    building = readBuilding(plan),
    [door] = building.doors,
    framed = buildOutside(building);
  assert.equal(door.barred, true);
  assert.deepEqual(door.opening, { wide: entrance.wide, high: entrance.high });
  const plain = buildOutside(readBuilding({ ...plan, front: { ...plan.front, entrance: null } }));
  assert.equal(framed.painted.faces, plain.painted.faces);
  assert.ok(framed.faces.faces > plain.faces.faces);
});

test('a long house on a slope has a door on each floor that the land comes to', () => {
  const plan = houseBody({ ...row, y: 7, cellars: 1, doors: [[105, 32], [125, 32, 1], [115, 20, -1]] }, { looks, groundAt }), // prettier-ignore
    doors = readBuilding(plan).doors.filter(({ isOuter }) => isOuter);
  assert.deepEqual(doors.map(({ x, y }) => [Math.round(x), y]).sort((a, b) => a[0] - b[0]), [[5, 0], [15, -3], [25, 3]]); // prettier-ignore
});

test('rain pipes and panels to the sun hang where the walls of a house tell them, and its roof is told in the world as they are', () => {
  const roof = { kind: 'pitched', slope: 0.4, eave: 0.6, parts: [points], chimneys: [[115, 26]] }, // prettier-ignore
    fronts = [{ from: [100, 32], to: [130, 32], look: 'grid', pipes: [4], panels: [{ along: 2, up: 0.3, count: 5 }] }],
    plan = houseBody({ ...row, y: 3, roof, fronts, pipe: { colour: 0x123456 } }, { looks, groundAt }),
    [pipe, panels] = plan.fittings;
  assert.deepEqual([pipe.kind, pipe.x, pipe.z, pipe.colour], ['rainPipe', 104, 32, 0x123456]);
  assert.ok(Math.abs(pipe.y + pipe.high - (3 + 9 - 0.24)) < 0.1, 'from the ground up to the eave');
  assert.ok(pipe.y >= groundAt(104, 32) && Math.abs(pipe.reach - 0.55) < 1e-9);
  assert.deepEqual([panels.kind, panels.x, panels.y, panels.z, panels.slope], ['slopePanels', 100, 12, 32, 0.4]);
  const { roof: read } = readBuilding(plan);
  assert.deepEqual(read.chimneys, [[15, 6]]);
  assert.ok(read.parts.flat().every(([x, z]) => x >= 0 && x <= 30 && z >= 0 && z <= 12));
  assert.equal(houseBody(row, { looks, groundAt }).fittings, undefined);
});
