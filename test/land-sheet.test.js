import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bakeSheetNormals,
  bakeSheetRows,
  createLandSheet,
  landSheetArrays,
  readWaterDepth,
  sheetNormal,
  sheetSlope,
  WATER_DEPTH,
  writeWaterDepth,
} from '../geometry/land/land-sheet.js';

const channels = { colors: [Uint8Array, 3], cover: [Uint8Array, 4], depth: null };

test('a sheet has its frame, its heights, its normals and the channels its land names', () => {
  const sheet = createLandSheet({ x0: -40, z0: 10, spacing: 2, stride: 9, rows: 5, cells: 4, channels });
  assert.equal(sheet.size, 16);
  assert.equal(sheet.heights.length, 45);
  assert.equal(sheet.normals.length, 135);
  assert.equal(sheet.horizon.length, 360);
  assert.ok(sheet.colors instanceof Uint8Array && sheet.colors.length === 135);
  assert.equal(sheet.cover.length, 180);
  assert.equal(sheet.depth, null, 'a channel a sheet leaves out is null');
  const rowsOnly = landSheetArrays(45, channels, false);
  assert.equal(rowsOnly.normals, null);
  assert.equal(rowsOnly.horizon, null);
  assert.equal(createLandSheet({ x0: 0, z0: 0, spacing: 1.5, stride: 5, cells: 4, size: 6.25 }).size, 6.25);
});

test('rows are baked a point at a time along X, whichever rows are asked for first', () => {
  const sheet = createLandSheet({ x0: 100, z0: -6, spacing: 3, stride: 4, rows: 3, cells: 1 }),
    asked = [],
    point = (s, k, x, z) => {
      asked.push([k, x, z]);
      s.heights[k] = x + 1000 * z;
    };
  bakeSheetRows(sheet, 1, 3, point);
  bakeSheetRows(sheet, 0, 1, point);
  assert.deepEqual(asked[0], [4, 100, -3]);
  assert.deepEqual(asked.at(-1), [3, 109, -6]);
  assert.equal(asked.length, 12);
  assert.equal(sheet.heights[6], 106 - 3000);
});

test('normals follow the heights, and a sheet that lets them go works them out again the same', () => {
  const sheet = createLandSheet({ x0: 0, z0: 0, spacing: 2, stride: 6, rows: 6, cells: 1 });
  bakeSheetRows(sheet, 0, 6, (s, k, x, z) => (s.heights[k] = 0.5 * x - 0.25 * z));
  const seen = [];
  bakeSheetNormals(sheet, (k, dx, dz) => seen.push([k, dx, dz]));
  assert.equal(seen.length, 36);
  // the ground rises along X and falls along Z: the normal leans back along X and forward along Z
  const k = 14,
    length = Math.hypot(0.5, 1, 0.25);
  assert.ok(Math.abs(sheet.normals[k * 3] + 0.5 / length) < 1e-6);
  assert.ok(Math.abs(sheet.normals[k * 3 + 1] - 1 / length) < 1e-6);
  assert.ok(Math.abs(sheet.normals[k * 3 + 2] - 0.25 / length) < 1e-6);
  assert.deepEqual(seen[k], [k, -0.5, 0.25]);
  const baked = sheet.normals.slice(),
    out = [0, 0, 0];
  sheet.normals = null;
  for (let p = 0; p < 36; p++) {
    assert.equal(sheet.normalAt(p, out), out);
    for (let c = 0; c < 3; c++) assert.equal(Math.fround(out[c]), baked[p * 3 + c]);
    assert.deepEqual(sheetNormal(sheet, p, [0, 0, 0]), out);
  }
});

test('where a sheet keeps its crests sharp the steeper side of a point is its slope', () => {
  // a ridge along Z: a gentle rise from the west, a short steep fall to the east
  const profile = [0, 1, 2, 3, 0, 0],
    make = crest => {
      const sheet = createLandSheet({ x0: 0, z0: 0, spacing: 1, stride: 6, rows: 3, cells: 1, channels: { sand: [Uint8Array, 1] }, crest });
      bakeSheetRows(sheet, 0, 3, (s, k) => (s.heights[k] = profile[k % 6]));
      return sheet;
    },
    smooth = sheetSlope(make(), 3, 1, [0, 0]),
    sharp = sheetSlope(
      make(() => 1),
      3,
      1,
      [0, 0],
    ),
    half = sheetSlope(
      make(() => 0.5),
      3,
      1,
      [0, 0],
    );
  assert.deepEqual(smooth, [1, 0], 'the mean of the two sides');
  assert.deepEqual(sharp, [3, 0], 'the slip face');
  assert.deepEqual(half, [2, 0]);
  // a sheet's own channel says how sharp: the crest reads it at the point asked about
  const own = make((sheet, k) => sheet.sand[k] / 255);
  own.sand[6 + 3] = 255;
  assert.deepEqual(sheetSlope(own, 3, 1, [0, 0]), [3, 0]);
  assert.deepEqual(sheetSlope(own, 3, 0, [0, 0]), [1, 0]);
});

test("at a sheet's edge the slope is taken over the one cell there is", () => {
  const sheet = createLandSheet({ x0: 0, z0: 0, spacing: 4, stride: 3, rows: 3, cells: 1 });
  bakeSheetRows(sheet, 0, 3, (s, k, x) => (s.heights[k] = x));
  for (const i of [0, 1, 2]) assert.deepEqual(sheetSlope(sheet, i, 0, [0, 0]), [-1, 0]);
});

test("the water's depth is kept as bytes and read back to a tenth of a metre", () => {
  const depth = new Uint8Array(12);
  writeWaterDepth(depth, 0, 0, -3.3, 0.5, false);
  writeWaterDepth(depth, 1, 12, 14, 0, true);
  writeWaterDepth(depth, 2, 0, -40, 1, false);
  assert.ok(Math.abs(readWaterDepth(depth, 0) - 3.3) < 0.05);
  assert.deepEqual([...depth.slice(1, 4)], [235, 107, 255], "the sea's: open shore, half sheltered");
  assert.equal(readWaterDepth(depth, 1), -WATER_DEPTH.below, 'ground that stands clear reads as far under as the code goes');
  assert.deepEqual([...depth.slice(5, 8)], [235, 215, 0], "a lake's water is sheltered and not the sea's");
  assert.ok(
    Math.abs(readWaterDepth(depth, 2) - (WATER_DEPTH.span - WATER_DEPTH.below)) < 1e-9,
    'deep water reads as the deepest the code holds',
  );
  writeWaterDepth(depth, 0, 0.6, -2, 0, 0.25);
  assert.deepEqual([...depth.slice(2, 4)], [53, 191], "a river a quarter its own: a quarter sheltered, three quarters the sea's");
});
