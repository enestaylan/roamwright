import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLANTINGS, hangingRows, plantBed } from '../geometry/plants/planted-bed.js';
import { PLANT_NAMES } from '../geometry/plants/plant-models.js';
import { insidePolygon } from '../math/plane/polygon.js';

const BED = [[0, 0], [14, 0], [14, 9], [7, 5], [0, 9]]; // prettier-ignore

test('every planting grows inside its bed, of plants there are, and off what stands there', () => {
  const tree = { x: 3, z: 3, radius: 1 };
  for (const [name, layers] of Object.entries(PLANTINGS)) {
    const beds = plantBed(BED, { layers, keepOff: [tree], heightAt: x => x / 10, seed: 4 });
    assert.equal(beds.length, layers.length);
    for (const { names, rows } of beds) {
      assert.ok(rows.length > 3, `${name}: ${names} ${rows.length}`);
      assert.ok(names.every(plant => PLANT_NAMES.includes(plant)));
      for (const [x, y, z] of rows) {
        assert.ok(insidePolygon(BED, x, z) && Math.hypot(x - tree.x, z - tree.z) >= 1);
        assert.ok(Math.abs(y - x / 10) < 1e-9);
      }
    }
    assert.deepEqual(beds, plantBed(BED, { layers, keepOff: [tree], heightAt: x => x / 10, seed: 4 }));
  }
});

test('a layer keeps to its belt, a row to its edge, and a share is about that share', () => {
  const grown = layer => plantBed([[0, 0], [30, 0], [30, 30], [0, 30]], { layers: [{ names: ['reed'], every: 0.5, ...layer }] })[0].rows, // prettier-ignore
    edge = ([x, , z]) => Math.min(x, z, 30 - x, 30 - z);
  assert.ok(grown({ from: 1, to: 2 }).every(row => edge(row) >= 1 && edge(row) <= 2));
  assert.ok(grown({ from: 0.5, row: true }).every(row => Math.abs(edge(row) - 0.5) < 1e-6));
  const all = grown({}).length;
  for (const share of [0.3, 0.7])
    assert.ok(Math.abs(grown({ share }).length / all - share) < 0.12, `${share}: ${grown({ share }).length / all}`);
});

test('what hangs over a wall falls on the right of its edge, at its height, as thick as asked for', () => {
  const edge = [[0, 2, 0], [10, 3, 0], [10, 3, 8]], // prettier-ignore
    rows = hangingRows(edge, { every: 0.5, share: 1, size: [0.4, 0.9] });
  assert.equal(rows.length, 36);
  for (const [x, y, z, size, yaw] of rows) {
    assert.ok(Math.abs(y - (z ? 3 : 2 + x / 10)) < 1e-9 && size >= 0.4 && size <= 0.9);
    // eastward it looks south, southward it looks west
    assert.ok(Math.abs(Math.sin(yaw) - (z ? -1 : 0)) < 1e-9 && Math.abs(Math.cos(yaw) - (z ? 0 : 1)) < 1e-9);
  }
  const some = hangingRows(edge, { every: 0.5, share: 0.5 }).length;
  assert.ok(some > 8 && some < 28, `${some}`);
  assert.throws(() => hangingRows(edge, { every: 0 }), RangeError);
});
