// What a map's sheets draw of a world's own data: the houses of a town, a land's relief, and the loop of a map laid over a title.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sheetMark } from '../rendering/maps/map-world-sheet.js';
import { townPlots } from '../rendering/maps/map-plots.js';
import { runFramesWhile } from '../runtime/frames/frame-loop.js';
import { reliefOfLand } from '../runtime/maps/map-relief.js';

test('a town’s plots are its buildings, not its stalls and posts', () => {
  const house = { x: 4, z: 8, sx: 9, sy: 6, sz: 7, ry: 0.5, col: [1, 0.5, 0] },
    tower = { x: 40, z: 8, sx: 5, sy: 20, sz: 5, col: [0, 0, 0] };
  const plots = townPlots({ items: { box: [house, { ...house, sy: 1 }, { ...house, sz: 0.4 }], cyl: [tower], cone: [house] } });
  assert.deepEqual(plots, [
    { x: 4, z: 8, w: 9, d: 7, r: 0.5, c: false, f: 'rgb(202,114,36)' },
    { x: 40, z: 8, w: 5, d: 5, r: 0, c: true, f: 'rgb(52,44,36)' },
  ]);
});

test('a land’s relief is drawn on the sheet of the world where the land lies', () => {
  const on = { toAtlas: (x, z) => [500 + x / 100, 300 + z / 100], unit: 100 },
    upland = {
      crest: [
        [0, 0],
        [400, 200],
      ],
      wide: 100,
      h: 120,
    };
  const [range, forest, water] = reliefOfLand(
    { uplands: [upland], forests: [{ x: 100, z: 0, rx: 50, rz: 20 }], lakes: [{ x: 0, z: 0, rx: 10, rz: 10 }] },
    on,
  );
  assert.deepEqual(range, {
    k: 'range',
    pts: [
      [500, 300],
      [504, 302],
    ],
    w: 0.6,
    size: 4,
  });
  assert.deepEqual(forest, { k: 'forest', at: [501, 300], r: [0.5, 0.2] });
  assert.equal(water.k, 'water');
});

test('a mark keeps what a tap on it tells', () => {
  const mill = { x: 3, y: 4, name: 'Mill' };
  assert.deepEqual(sheetMark(mill, { glyph: 'town', reach: 9 }), { x: 3, y: 4, glyph: 'town', reach: 9, at: mill });
});

test('a loop of its own ends with the first no, and tells no step of a long pause', () => {
  const asked = [],
    told = [];
  const host = { performance: { now: () => 1000 }, requestAnimationFrame: frame => asked.push(frame) };
  runFramesWhile(
    () => told.length < 2,
    dt => told.push(dt),
    { host },
  );
  for (const now of [1016, 9000, 9016]) asked.shift()?.(now);
  assert.deepEqual(told, [0.016, 0.1]);
  assert.equal(asked.length, 0);
});
