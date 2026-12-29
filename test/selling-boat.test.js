import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group } from 'three';
import { SELLING_BOATS, sellingBoat, sellingFolk, sellingGlows, sellingQueue } from '../geometry/vehicles/selling-boat.js';
import { waitingLine } from '../geometry/towns/who-waits.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { createMooredBoats } from '../rendering/vehicles/moored-boats.js';

const QUAY = [[0, 0], [60, 0]]; // prettier-ignore

test('a boat that sells lies beside the quay with her counter, her light and her buyers towards the land', () => {
  for (const [name, form] of Object.entries(SELLING_BOATS)) {
    const boat = sellingBoat(name, { on: QUAY, at: 20, name: 'FISH' }),
      folk = [
        ...sellingFolk(boat),
        ...waitingLine(sellingQueue(boat), { count: 7, wander: 0.45, pairs: 0.3, thins: 0.5, seed: boat.seed }),
      ];
    assert.equal(boat.x, 20, name);
    assert.ok(boat.z > boat.form.beam / 2, 'clear of the quay');
    const [aboard, ashore] = [folk.filter(({ y }) => y), folk.filter(({ y }) => !y)];
    assert.ok(
      aboard.length === 2 && aboard.every(({ x, z }) => Math.abs(x - 20) < form.length / 2 || (Math.abs(x - 20) < 5 && z > boat.z)),
    );
    assert.ok(ashore.length >= 11 && ashore.length <= 13 && ashore.every(({ z }) => z < -0.2 && z > -7), 'nobody in the water');
    assert.ok(
      ashore.every((one, i) => ashore.slice(i + 1).every(({ x, z }) => Math.hypot(x - one.x, z - one.z) > 0.35)),
      'nobody stands in another',
    );
    assert.ok(new Set(ashore.map(({ z }) => Math.round(z))).size >= 4, 'no single row');
    const glows = sellingGlows(boat);
    assert.equal(glows.length, form.isLit === false ? 0 : 3);
    assert.ok(glows.every(({ z }) => z < boat.z - boat.form.beam / 2));
  }
  assert.throws(() => sellingBoat('ice', { on: QUAY, at: 2 }), /fryer/);
});

test('she smokes where she fries, and each kind is a boat of its own', () => {
  const boats = Object.keys(SELLING_BOATS).map((kind, i) => sellingBoat(kind, { on: QUAY, at: 10 + i * 14 })),
    moored = createMooredBoats({ group: new Group(), uniforms: cityUniforms(), boats }),
    counts = moored.meshes.map(({ geometry }) => geometry.index.count);
  assert.equal(moored.smoke.length, 1);
  assert.equal(new Set(counts).size, 3);
});
