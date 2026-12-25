import assert from 'node:assert/strict';
import test from 'node:test';
import { createLand } from '../geometry/land/land.js';
import { bakeHorizonAngles } from '../geometry/land/horizon-angles.js';
import { bakeSheetNormals, bakeSheetRows, createLandSheet } from '../geometry/land/land-sheet.js';

const channels = { colors: [Uint8Array, 3], cover: [Uint8Array, 4], depth: [Uint8Array, 4] };
const farChannels = { colors: [Uint8Array, 3], cover: [Uint8Array, 4], depth: null };
const frame = { x0: -20, z0: -20, spacing: 2.5, stride: 17, cells: 8, channels };
const farFrame = { x0: -60, z0: -20, spacing: 5, stride: 9, cells: 4, channels: farChannels };

// A small land: a slope with a ridge, coloured by height, sandy on its low ground.
const shape = (x, z) => 0.3 * x + 4 * Math.sin(z * 0.2) + 0.02 * x * z;
function point(sheet, k, x, z) {
  const h = (sheet.heights[k] = shape(x, z));
  for (let c = 0; c < 3; c++) sheet.colors[k * 3 + c] = 90 + ((Math.round(h * 7) + c * 31) & 127);
  sheet.cover[k * 4] = h < 0 ? 200 : 20;
  if (sheet.depth) sheet.depth[k * 4] = h < -3 ? 255 : 0;
}

test('a land lays out its sheet and the sheets beyond it, with every channel it names', () => {
  const land = createLand({ point }),
    { sheet } = land,
    [far] = land.layOut({ frame, beyond: [farFrame] });
  assert.equal(sheet.stride, 17);
  assert.equal(sheet.rows, 17);
  assert.equal(sheet.size, 40);
  assert.equal(sheet.heights.length, 289);
  assert.equal(sheet.depth.length, 289 * 4);
  assert.equal(far.depth, null, 'a channel a sheet beyond leaves out is null');
  assert.deepEqual(land.sheets(), [sheet, far]);
  const again = createLand({ point });
  again.layOut({ frame, normals: false });
  assert.equal(again.sheet.normals, null, 'a worker lays a sheet out without normals');
  assert.equal(again.sheet.horizon, null);
  again.layOut({ frame, horizonAngles: false });
  assert.ok(again.sheet.normals && again.sheet.horizon === null, 'a ground drawn without horizon shadows has normals only');
});

test('the main sheet stays one object through every layout and release', () => {
  const land = createLand({ point }),
    { sheet } = land;
  land.layOut({ frame });
  land.forget();
  assert.equal(sheet.heights, null);
  assert.deepEqual(land.sheets(), [sheet], 'the sheets beyond are let go');
  land.layOut({ frame: { ...frame, x0: 0 } });
  assert.equal(land.sheet, sheet);
  assert.equal(sheet.x0, 0);
  assert.equal(sheet.heights.length, 289);
});

test('rows bake the same whatever order they are asked in, the land prepared once before the first', () => {
  let prepared = 0;
  const land = createLand({ point, prepare: () => prepared++ }),
    whole = createLandSheet({ ...frame });
  land.layOut({ frame });
  land.bakeRows(land.sheet, 9, 17);
  land.bakeRows(land.sheet, 0, 9);
  assert.equal(prepared, 1);
  bakeSheetRows(whole, 0, 17, point);
  assert.deepEqual(land.sheet.heights, whole.heights);
  assert.deepEqual(land.sheet.colors, whole.colors);
  land.layOut({ frame });
  land.bakeRows(land.sheet, 0, 1);
  assert.equal(prepared, 2, 'a new layout is prepared again');
});

test('arrays are handed over in one fixed order: heights, normals, horizon, then the channels as named', () => {
  const land = createLand({ point }),
    [far] = land.layOut({ frame, beyond: [farFrame] }),
    { sheet } = land;
  assert.deepEqual(land.rowArrays(sheet), [sheet.heights, sheet.colors, sheet.cover, sheet.depth]);
  assert.deepEqual(land.rowArrays(far), [far.heights, far.colors, far.cover]);
  assert.deepEqual(land.bakeArrays(), [
    sheet.heights,
    sheet.normals,
    sheet.horizon,
    sheet.colors,
    sheet.cover,
    sheet.depth,
    far.heights,
    far.normals,
    far.horizon,
    far.colors,
    far.cover,
  ]);
  land.releaseNormals();
  assert.equal(sheet.normals, null);
  assert.equal(land.bakeArrays().length, 9, 'an array let go is left out');
});

test('normals, slopes and horizon angles follow the finished heights', () => {
  const slopes = [],
    land = createLand({
      point,
      slope: (sheet, k, dx, dz) => slopes.push([sheet.stride, k, dx, dz]),
      horizon: sheet => ({ coarse: sheet.stride > 10 ? 2 : 1 }),
    }),
    [far] = land.layOut({ frame, beyond: [farFrame] }),
    { sheet } = land;
  land.bakeRows(sheet, 0, sheet.rows);
  land.bakeRows(far, 0, far.rows);
  land.bakeNormals();
  assert.equal(slopes.length, 289 + 81, 'every point of every sheet');
  const plain = createLandSheet({ ...frame });
  bakeSheetRows(plain, 0, 17, point);
  bakeSheetNormals(plain);
  assert.deepEqual(sheet.normals, plain.normals);
  land.bakeHorizon(sheet);
  assert.deepEqual(sheet.horizon, bakeHorizonAngles(plain.heights, 17, 17, 2.5, { coarse: 2 }));
  const before = sheet.normals.slice(),
    out = [0, 0, 0];
  land.releaseNormals();
  sheet.normalAt(40, out);
  assert.ok(Math.abs(out[1] - before[40 * 3 + 1]) < 1e-6, 'a normal let go is worked out again the same');
});

test('normal and slope rows bake in bands, in any order, with their original point indices', () => {
  const slopes = [],
    wholeSlopes = [],
    bands = createLand({ point, slope: (sheet, k, dx, dz) => slopes.push([k, dx, dz]) }),
    whole = createLand({ point, slope: (sheet, k, dx, dz) => (wholeSlopes[k] = [dx, dz]) });
  bands.layOut({ frame });
  whole.layOut({ frame });
  bands.bakeRows(bands.sheet, 0, bands.sheet.rows);
  whole.bakeRows(whole.sheet, 0, whole.sheet.rows);
  bands.bakeNormalRows(bands.sheet, 9, 17);
  bands.bakeNormalRows(bands.sheet, 0, 9);
  whole.bakeNormals();
  assert.deepEqual(bands.sheet.normals, whole.sheet.normals);
  assert.equal(slopes.length, 289);
  assert.equal(slopes[0][0], 9 * 17);
  assert.equal(slopes.at(-1)[0], 8 * 17 + 16);
  for (const [k, dx, dz] of slopes) assert.deepEqual([dx, dz], wholeSlopes[k]);
});

test('a land can bake normals alone with its own gradient, and read it again after release', () => {
  const colourCalls = [],
    normalCalls = [],
    gradient = (sheet, i, j, out) => {
      out[0] = i === 0 ? -1 : 0;
      out[1] = 0;
      return out;
    },
    normalize = (dx, dz, out) => {
      normalCalls.push([dx, dz]);
      const inv = 1 / Math.sqrt(dx * dx + dz * dz + 1);
      out[0] = dx * inv;
      out[1] = inv;
      out[2] = dz * inv;
      return out;
    },
    land = createLand({ point, gradient, normalize, slope: (sheet, k) => colourCalls.push(k) }),
    { sheet } = land;
  land.layOut({ frame });
  land.bakeRows(sheet, 0, sheet.rows);
  land.bakeNormalRows(sheet, 0, 1, false);
  assert.equal(colourCalls.length, 0, 'normals alone do not bake slope-dependent channels');
  assert.ok(Math.abs(sheet.normals[0] + Math.SQRT1_2) < 1e-7, 'the normal array keeps the custom gradient at float precision');
  assert.ok(Math.abs(sheet.normals[1] - Math.SQRT1_2) < 1e-7);
  land.releaseNormals();
  const out = [0, 0, 0];
  sheet.normalAt(0, out);
  assert.ok(Math.abs(out[0] + Math.SQRT1_2) < 1e-12);
  assert.ok(Math.abs(out[1] - Math.SQRT1_2) < 1e-12);
  assert.equal(normalCalls.length, 18, 'the custom arithmetic is kept for a whole row and for normalAt');
});

test('a land reads its heights between points as its finest mesh draws them', () => {
  const land = createLand({ point }),
    { sheet } = land;
  land.layOut({ frame: { ...frame, crest: (s, k) => s.cover[k * 4] / 255 } });
  land.bakeRows(sheet, 0, sheet.rows);
  assert.equal(land.heightAt(sheet.x0, sheet.z0), sheet.heights[0]);
  assert.equal(land.pointAt(sheet.x0 + 2.6, sheet.z0 + 4.9), 2 * 17 + 1);
  assert.ok(Math.abs(land.heightAt(0, 0) - shape(0, 0)) < 0.5);
  assert.equal(sheet.crestAt(0), sheet.cover[0] / 255, 'a frame that keeps crests sharp says so on the sheet');
});
