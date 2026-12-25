import assert from 'node:assert/strict';
import test from 'node:test';
import { createStrataField } from '../geometry/land/strata-field.js';
import { createStrataTiles } from '../geometry/land/strata-tiles.js';

test('rock heights, colour and geomorph targets survive a worker hand-off', () => {
  const cells = 8,
    spacing = 4,
    size = cells * spacing;
  const count = (cells + 1) ** 2,
    heights = new Float32Array(count);
  const normals = new Float32Array(count * 3),
    colours = new Uint8Array(count * 3).fill(128);
  for (let k = 0; k < count; k++) {
    heights[k] = (k % (cells + 1)) * spacing * 2;
    normals.set([-2 / Math.sqrt(5), 1 / Math.sqrt(5), 0], k * 3);
  }
  const source = createStrataField({ seed: 904, cells, spacing });
  source.planCliffShape({ heights, colours, normals, exposure: () => 2 });
  const receiver = createStrataField({ seed: 904, cells, spacing });
  assert.equal(receiver.cliffMask(0, 0), 0);
  receiver.takeCliffShape(source.cliffShapePlan(), { heights, colours });
  const a = createStrataTiles({ size, ...source }),
    b = createStrataTiles({ size, ...receiver });
  a.planRegion();
  b.takeRegion(a.regionPlan());
  b.takeRegion(a.regionPlan());
  assert.equal(b.tiles.length, a.tiles.length);
  for (let lv = 0; lv < 3; lv++) {
    const key = a.boxKey(a.tiles[0], lv),
      built = a.boxNow(lv, key);
    assert.deepEqual(b.boxNow(lv, key), built);
    assert.ok(built.attributes.position[0].every(Number.isFinite));
    assert.ok(built.index.length > 0);
    assert.ok(built.attributes.normal[0].every(Number.isFinite));
  }
});

test('fine beds do not turn into alternating vertex colours on a sheer face', () => {
  const cells = 8,
    stride = cells + 1;
  const heights = new Float32Array(stride ** 2),
    normals = new Float32Array(stride ** 2 * 3);
  for (let k = 0; k < heights.length; k++) {
    heights[k] = (k % stride) * 24;
    // The surrounding terrain smoothed this local wall into a modest incline.
    normals.set([-0.6, 0.8, 0], k * 3);
  }
  const field = createStrataField({ cells, spacing: 1, seed: 17 });
  field.planCliffShape({ heights, normals, colours: new Uint8Array(normals.length), exposure: () => 2 });
  for (let x = -2; x <= 2; x += 0.5) {
    const point = field.cliffPoint(x, 0, 0, { p: [0, 0, 0] });
    assert.equal(point.bed, 0.5);
    assert.equal(point.hard, 0.6);
  }
});

test('the beds dip and fold as the caller asks', () => {
  const cells = 8,
    stride = cells + 1;
  const heights = new Float32Array(stride ** 2).fill(40),
    normals = new Float32Array(stride ** 2 * 3);
  for (let k = 0; k < heights.length; k++) normals.set([0, 1, 0], k * 3);
  const bedHeight = options => {
    const field = createStrataField({ cells, spacing: 4, seed: 5, ...options });
    field.planCliffShape({ heights, normals, colours: new Uint8Array(normals.length), exposure: () => 0 });
    return x => field.cliffPoint(x, 0, 0, { p: [0, 0, 0] }).yy;
  };
  const level = bedHeight({ fold: { height: 0, width: 100 } }),
    dipping = bedHeight({ dip: [0.1, 0], fold: { height: 0, width: 100 } }),
    folded = bedHeight({});
  assert.equal(level(-8), level(8), 'no dip and no fold: one bed height everywhere');
  assert.ok(Math.abs(dipping(8) - dipping(-8) - 1.6) < 1e-9, 'a dip of 0.1 rises 1.6 m over 16 m');
  assert.notEqual(folded(-8), folded(8), 'the default fold bends the beds');
});

test('however deep a gully cuts, a cliff never dips under the ground it stands on', () => {
  const cells = 64,
    spacing = 4,
    stride = cells + 1,
    half = (cells * spacing) / 2,
    heights = new Float32Array(stride ** 2),
    normals = new Float32Array(stride ** 2 * 3),
    slope = 1.2,
    length = Math.hypot(1, slope);
  for (let k = 0; k < heights.length; k++) {
    heights[k] = (k % stride) * spacing * slope;
    normals.set([-slope / length, 1 / length, 0], k * 3);
  }
  const field = createStrataField({ cells, spacing, seed: 9, bedRange: [-20, 400], gullies: { spacing: 37, depth: 14 } });
  field.planCliffShape({ heights, normals, colours: new Uint8Array(normals.length), exposure: () => 2 });
  const out = [];
  for (let x = -100; x <= 100; x += 7)
    for (let z = -100; z <= 100; z += 7) {
      const { p } = field.cliffPoint(x, z, 2, { p: [0, 0, 0] });
      out.push(p[1] - (p[0] + half) * slope); // over the ground at the place the rock has been pushed out to
    }
  assert.ok(Math.min(...out) > 0);
  assert.ok(Math.max(...out) - Math.min(...out) > 4, 'yet its walls, benches and gullies are metres deep');
});
