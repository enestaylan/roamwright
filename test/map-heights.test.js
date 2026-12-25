import assert from 'node:assert/strict';
import test from 'node:test';
import { createRasterGround, mendHeights, rasterFromDegrees } from '../geometry/maps/map-heights.js';
import { createMapProjection } from '../math/plane/map-projection.js';
import { createNoise } from '../math/numbers/noise.js';

const noise = createNoise(5),
  columns = 12,
  rows = 10,
  spacing = 50,
  // broken hills in the west, a plain at 6 m in the east
  heightOf = (i, j) => (i < 6 ? 40 + 9 * Math.sin(i * 2.1 + j) + 7 * Math.cos(j * 1.7) : 6),
  raster = {
    values: Array.from({ length: columns * rows }, (_, k) => heightOf(k % columns, Math.floor(k / columns))),
    columns,
    rows,
    x0: -100,
    z0: 200,
    spacing,
  };

test('the ground keeps every measured height, is rough between them on broken ground and flat on a plain', () => {
  const ground = createRasterGround(mendHeights(raster).raster, { noise });
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const height = ground.heightAt(raster.x0 + i * spacing, raster.z0 + j * spacing);
      assert.ok(Math.abs(height - heightOf(i, j)) < 1e-3, `point ${i}, ${j}`);
    }
  let moved = 0;
  for (let x = -90; x < 80; x += 7) moved = Math.max(moved, Math.abs(ground.heightAt(x, 420) - ground.plainAt(x, 420)));
  assert.ok(moved > 0.5 && moved < 15, `the relief between the points moves the hills by ${moved.toFixed(2)} m`);
  assert.ok(Math.abs(ground.heightAt(431, 433) - 6) < 0.01, 'the plain stays plain');
  assert.equal(ground.plainAt(-5000, 420), ground.plainAt(-100, 420), 'past the edge it goes on as at the edge');
  assert.notEqual(createRasterGround(mendHeights(raster).raster, { noise, seed: 1 }).heightAt(-41, 420), ground.heightAt(-41, 420));
});

test('gaps are filled from round them and a lone spike is taken out, both told', () => {
  const values = [...raster.values];
  values[4 * columns + 8] = -9999;
  values[4 * columns + 9] = NaN;
  values[5 * columns + 8] = null;
  values[7 * columns + 9] = 812;
  const { raster: mended, faults } = mendHeights({ ...raster, values, missing: -9999 });
  assert.deepEqual(faults.map(fault => [fault.kind, fault.mended]).sort(), [
    ['height-spike', true],
    ['heights-missing', true],
  ]);
  assert.match(faults.find(fault => fault.kind === 'heights-missing').text, /^3 of 120/);
  assert.deepEqual(faults.find(fault => fault.kind === 'height-spike').at, [350, 550]);
  for (const k of [4 * columns + 8, 4 * columns + 9, 5 * columns + 8, 7 * columns + 9]) assert.ok(Math.abs(mended.values[k] - 6) < 0.5);
  assert.equal(values[7 * columns + 9], 812, 'the data given is left as it was');
  assert.deepEqual(mendHeights(raster).faults, [], 'sound data has nothing to tell');
});

test('a grid that cannot be read is refused', () => {
  assert.throws(() => mendHeights({ ...raster, rows: 11 }), /12 by 11 points need 132 heights, not 120/);
  assert.throws(() => mendHeights({ ...raster, values: raster.values.map(() => NaN) }), /no height at all/);
});

test('a grid of degrees becomes a grid of metres with the same slopes', () => {
  const projection = createMapProjection({ longitude: 10, latitude: 60 }),
    step = 1 / 1200;
  // the ground rises a metre a row to the north and two a column to the east
  const metres = rasterFromDegrees(
    {
      values: Array.from({ length: 900 }, (_, k) => 2 * (k % 30) + 30 - Math.floor(k / 30)),
      columns: 30,
      rows: 30,
      west: 10,
      north: 60,
      step,
    },
    projection,
  );
  assert.ok(Math.abs(metres.spacing - 92.8) < 0.5);
  assert.ok(metres.columns < 17, 'a degree of longitude is half as long there');
  const [x, z] = projection.toWorld(10 + 10 * step, 60 - 20 * step),
    height = createRasterGround(metres, { noise }).plainAt(x, z);
  assert.ok(Math.abs(height - 30) < 0.05, `${height}`);
});
