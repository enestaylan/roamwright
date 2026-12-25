import assert from 'node:assert/strict';
import test from 'node:test';
import { CAMP_REACH, createCampGrid } from '../motion/crowds/crowd-camp.js';
import { createWalkGrid } from '../motion/solids/walk-grid.js';

test('a walk grid finds a way round what blocks it, down the middle of the lane, and pulls it straight', () => {
  // a wall of two rectangles across the middle with a three-metre gap, and a disc standing in the open
  const grid = createWalkGrid({
    x: 0,
    z: 0,
    cells: 80,
    cellSize: 0.5,
    rectangles: [
      { x: -11.5, z: 0, turn: 0, halfWide: 10, halfLong: 0.6 },
      { x: 11.5, z: 0, turn: 0, halfWide: 10, halfLong: 0.6 },
    ],
    discs: [{ x: 6, z: -8, radius: 1.5 }],
  });
  assert.equal(grid.reach, 20);
  assert.equal(grid.cellOf(100, 0), -1);
  assert.equal(grid.free[grid.cellOf(-11.5, 0)], 0);
  assert.equal(grid.free[grid.cellOf(0, 0)], 1, 'the gap is free');
  assert.equal(grid.free[grid.cellOf(6, -8)], 0);
  const from = grid.nearFree(8, -12),
    to = grid.nearFree(-8, 12);
  assert.ok(from >= 0 && to >= 0);
  const field = grid.field([to]);
  assert.equal(field[to], 0);
  assert.ok(Number.isFinite(field[from]));
  const way = grid.down(from, field);
  assert.ok(way && way[0] === from && way[way.length - 1] === to);
  assert.ok(
    way.every(cell => grid.free[cell]),
    'every cell of the way is free',
  );
  assert.ok(
    way.some(cell => Math.abs(grid.cz(cell)) < 0.5 && Math.abs(grid.cx(cell)) < 1.5),
    'it goes through the gap',
  );
  const points = grid.pull(way);
  assert.ok(points.length >= 2 && points.length < way.length);
  assert.deepEqual(points[0], { x: grid.cx(from), z: grid.cz(from) });
});

test('a walk grid says where there is no way, and takes a caller`s own test of what is blocked', () => {
  const walled = createWalkGrid({ x: 0, z: 0, cells: 40, cellSize: 0.5, blocked: (x, z) => Math.abs(z) < 3 });
  const north = walled.nearFree(0, -7),
    south = walled.nearFree(0, 7),
    field = walled.field([south]);
  assert.equal(field[north], Infinity);
  assert.equal(walled.down(north, field), null);
  assert.equal(walled.nearFree(0, 0), -1, 'no free cell with room within reach of a point inside the wall');
});

test('a camp grid blocks its tents, its fires, the ground past its radius and a caller`s wall, and finds the gap in the wall', () => {
  // forty tents on a spiral round the camp's middle with a cookfire beside every fourth, and a wall across the south with a gap
  const camp = { x: 120, z: -340, r: 52, tents: [], fires: [] };
  for (let i = 0; i < 40; i++) {
    const a = i * 2.39996,
      d = 6 + i * 1.1;
    camp.tents.push({
      x: camp.x + Math.cos(a) * d,
      z: camp.z + Math.sin(a) * d,
      ry: a * 0.7,
      hw: 1.4 + (i % 3) * 0.3,
      hl: 2.2 + (i % 4) * 0.25,
    });
    if (i % 4 === 0) camp.fires.push({ x: camp.x + Math.cos(a + 0.6) * (d + 3), z: camp.z + Math.sin(a + 0.6) * (d + 3) });
  }
  const wall = { z: camp.z + 30, gap: camp.x + 4 };
  const grid = createCampGrid(camp, (w, x, z, radius) => Math.abs(z - w.z) < 0.8 + radius && Math.abs(x - w.gap) > 2.5, wall);
  assert.equal(grid.reach, CAMP_REACH);
  assert.equal(grid.free[grid.cellOf(camp.x, camp.z)], 1, 'the middle of the camp is free');
  for (const stood of [...camp.tents, ...camp.fires])
    assert.equal(
      grid.free[grid.cellOf(stood.x, stood.z)],
      0,
      `the cell under a thing that stands there (${stood.x}, ${stood.z}) is blocked`,
    );
  assert.equal(grid.free[grid.cellOf(camp.x + camp.r + 5, camp.z)], 0, 'the ground past the camp`s radius is blocked');
  assert.equal(grid.cellOf(camp.x + 500, camp.z), -1, 'and past the grid there is no cell');
  assert.equal(grid.free[grid.cellOf(wall.gap + 20, wall.z)], 0, 'the wall blocks');
  assert.equal(grid.free[grid.cellOf(wall.gap, wall.z)], 1, 'but not in its gap');
  assert.equal(grid.nearFree(camp.x + 400, camp.z), -1, 'no free cell with room near a point far off the grid');
  const from = grid.nearFree(camp.x + 20, camp.z - 18),
    to = grid.nearFree(camp.x - 25, camp.z + 40);
  assert.ok(from >= 0 && to >= 0 && grid.cz(from) < wall.z && grid.cz(to) > wall.z, 'one stands north of the wall and one south');
  const field = grid.field([to]),
    way = grid.down(from, field);
  assert.ok(way && way.length > 20, 'a way runs from one to the other');
  assert.ok(
    way.every(cell => grid.free[cell]),
    'every cell of the way is free',
  );
  assert.ok(
    way.some(cell => Math.abs(grid.cz(cell) - wall.z) < 1 && Math.abs(grid.cx(cell) - wall.gap) < 2.5),
    'and it goes through the gap',
  );
  const points = grid.pull(way);
  assert.ok(points.length >= 2 && points.length < way.length, 'the way pulled straight is shorter');
});
