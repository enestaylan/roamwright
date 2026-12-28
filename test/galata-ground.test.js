import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { mendMapData } from '../geometry/maps/map-check.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { createMapGround } from '../geometry/maps/map-ground.js';
import { layMapStreets } from '../geometry/maps/map-streets.js';
import { createNoise } from '../math/numbers/noise.js';

// The example is written as a page writes it, with the package's name before each path.
registerHooks({
  resolve(specifier, context, next) {
    const path = specifier.startsWith('roamwright/')
      ? new URL(`../${specifier.slice('roamwright/'.length)}`, import.meta.url).href
      : specifier;
    return next(path, context);
  },
});
const { createGalataGround } = await import('../examples/galata-ground/ground.js'),
  { CREDITS, LANDMARKS } = await import('../examples/galata-ground/map.js');

test('a line of a data file is read point by point, and a broken one is refused', () => {
  assert.deepEqual(readMapLine(' 1,2 -3.5,4\n5,6 '), [
    [1, 2],
    [-3.5, 4],
    [5, 6],
  ]);
  for (const text of ['1,2 3', '1,2,3', '1,x', '']) assert.throws(() => readMapLine(text), RangeError);
});

test('single heights draw the ground to them, and no farther than they reach', () => {
  const heights = { values: Array(36).fill(20), columns: 6, rows: 6, x0: -100, z0: -100, spacing: 40 },
    ground = spots => createMapGround({ data: mendMapData({ heights, spots }).data, noise: createNoise(0), shape: { relief: 0 } }),
    plain = ground([]),
    spotted = ground([
      { x: 0, z: 0, height: 26, reach: 20 },
      { x: 9, z: 0, height: 23, reach: 20 },
      { x: 50, z: 50, height: NaN },
    ]);
  assert.ok(Math.abs(spotted.heightAt(0, 0) - 26) < 0.4);
  assert.ok(Math.abs(spotted.heightAt(9, 0) - 23) < 0.4);
  assert.equal(spotted.heightAt(-40, 0), plain.heightAt(-40, 0));
  assert.equal(spotted.heightAt(50, 50), 20);
});

test('a street keeps the slope it climbs to its very ends, and does not level the ground ahead of it', () => {
  const slope = x => x / 10,
    street = {
      line: [
        [0, 0],
        [60, 0],
      ],
      width: 6,
    },
    { streets, levelAt } = layMapStreets([street], slope),
    out = {};
  for (const [i, level] of streets[0].levels.entries()) assert.ok(Math.abs(level - slope(...streets[0].fine[i])) < 1e-3);
  levelAt(60, 2, 3, out);
  assert.equal(out.share, 1);
  levelAt(65.9, 0, 3, out);
  assert.ok(out.share < 0.05);
});

test('Galata stands on its hill, over its water, with the old city across it', () => {
  const land = createGalataGround();
  assert.deepEqual(land.faults, []);
  const near = (x, z, height, by) =>
    assert.ok(Math.abs(land.heightAt(x, z) - height) < by, `${x},${z}: ${land.heightAt(x, z)}, not ${height}`);
  near(0, -22, 42.7, 0.5); // the square north of the tower
  near(0, 14, 40.3, 0.5); // the lane at its foot
  near(56, 11, 35.4, 0.8); // the eastern street
  assert.ok(land.shoreAt(0, 500) < 0 && land.heightAt(0, 500) < -2, 'the Golden Horn is water');
  assert.ok(land.shoreAt(1900, 400) < 0, 'and so is the Bosphorus');
  for (const { name, x, z } of LANDMARKS) assert.ok(land.shoreAt(x, z) > 0, `${name} stands on land`);
  assert.ok(land.heightAt(-869, 1043) > 35, 'the third hill of the old city');
  assert.match(CREDITS[0].text, /© OpenStreetMap contributors/);
  const fewer = createGalataGround({ keeps: ({ kind }) => kind === 'steps' });
  assert.ok(fewer.streets.length < land.streets.length / 4);
});
