import assert from 'node:assert/strict';
import test from 'node:test';
import { cityRingArrays, cityRingGeometry, createCityRing } from '../geometry/towns/city-ring.js';

test('cityRingArrays builds deterministic single-buffer blocks respecting inner cutout, bay mask and walls', () => {
  const options = {
    centerX: 1000,
    centerZ: -500,
    seed: 42,
    heightAt: (x, z) => (z - -500 > 450 ? -2 : 4 + 0.005 * (x - 1000)),
    innerRadius: 220,
    outerRadius: 680,
    waterLevel: 0.5,
    mask: (dx, dz) => (dz > 440 ? 0 : 1),
    avenues: [
      { bearing: 0, width: 22 },
      { bearing: Math.PI / 2, width: 22 },
    ],
    roofStyle: 'mixed',
    wall: { radius: 660, height: 12, segments: 32 },
  };
  const a = cityRingArrays(options);
  const b = cityRingArrays(options);
  assert.ok(a.triangles > 4000 && a.triangles < 80000, `bounded triangle budget (${a.triangles})`);
  assert.deepEqual(a.position, b.position);
  assert.deepEqual(a.index, b.index);

  // Every emitted vertex stays outside the inner cutout and clear of deep water.
  for (let i = 0; i < a.position.length; i += 3) {
    const dx = a.position[i] - options.centerX;
    const dz = a.position[i + 2] - options.centerZ;
    assert.ok(Math.hypot(dx, dz) > 195, `vertex stayed clear of inner square (${dx.toFixed(1)}, ${dz.toFixed(1)})`);
    assert.ok(dz < 480, `vertex stayed north of bay shoreline (dz=${dz.toFixed(1)})`);
  }
});

test('cityRingGeometry and createCityRing wrap arrays into a static mesh and return null when fully masked', () => {
  const empty = createCityRing({ mask: () => 0 });
  assert.equal(empty, null);

  const geo = cityRingGeometry({ seed: 7, innerRadius: 120, outerRadius: 280, blockSpacing: 40 });
  assert.ok(geo.attributes.position.count > 0);
  assert.ok(geo.attributes.normal.count === geo.attributes.position.count);
  assert.ok(geo.attributes.color.count === geo.attributes.position.count);
  geo.dispose();

  const mesh = createCityRing({ seed: 7, innerRadius: 120, outerRadius: 280, blockSpacing: 40 });
  assert.ok(mesh && mesh.isMesh);
  assert.equal(mesh.matrixAutoUpdate, false);
  assert.equal(mesh.castShadow, false);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
