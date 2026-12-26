// The piled-up ice of a glacier's back (geometry/land/pressure-ridges.js), the colours of far fields (geometry/land/field-patchwork.js) and deep water seen
// from its bed (rendering/effects/water-overhead.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshBasicMaterial } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { fieldPatchwork } from '../geometry/land/field-patchwork.js';
import { layPressureRidges } from '../geometry/land/pressure-ridges.js';
import { createWaterOverhead } from '../rendering/effects/water-overhead.js';

test('the plates of a glacier leave a lane free, and the first ridge lies where it is told', () => {
  const ice = new GB(),
    keeps = (x, z, wide) => Math.abs(x) >= 5 + wide,
    ridges = [
      ...layPressureRidges(ice, { ground: () => 2, ridges: { count: 3 }, first: [0, -30], edge: { at: () => 4, reach: 60 }, keeps }),
    ];
  assert.equal(ridges.length, 5, 'three ridges and the two halves of the edge');
  assert.ok(ridges.flat().length > 20);
  for (const { x, r } of ridges.flat()) assert.ok(Math.abs(x) >= 5 + r / 0.4 - 1e-9, `a plate ${r / 0.4} m wide at ${x}`);
  assert.ok(ridges[0].every(({ z }) => Math.abs(z + 30) < 40));
  const { position } = ice.build().attributes;
  assert.ok(position.count > 1000 && position.array.every(Number.isFinite));
});

test('every plot of far fields has one colour but for its furrows, between green and ripe', () => {
  const tint = fieldPatchwork({ fbm: (x, z) => Math.abs((x * 0.37 + z * 0.61) % 1), plot: [40, 70], furrows: [0, 1] });
  assert.deepEqual(tint(3, 5), tint(37, 66));
  assert.notDeepEqual(tint(3, 5), tint(45, 5));
  for (let x = -300; x < 300; x += 23) {
    const [r, g, b] = tint(x, x * 1.7);
    assert.ok(r >= 65 && r <= 197 && g >= 99 && g <= 153 && b >= 48 && b <= 87);
  }
});

test('the surface overhead ends in the bed on every side, and its silt goes to and fro', () => {
  const parent = new Group(),
    water = createWaterOverhead({ parent, material: new MeshBasicMaterial(), fbm: () => 0.5, level: 10, size: [100, 200], sinks: 15 }),
    { array } = water.group.children[0].geometry.attributes.position;
  for (let i = 0; i < array.length; i += 3) {
    if (Math.abs(array[i]) > 49.9 || Math.abs(array[i + 2]) > 99.9) assert.ok(array[i + 1] < -4.9);
    if (Math.abs(array[i]) < 40 && Math.abs(array[i + 2]) < 80) assert.ok(Math.abs(array[i + 1] - 10) < 1e-6);
  }
  water.update(17);
  assert.ok(Math.abs(water.group.children[1].position.z - 6) < 0.01);
  assert.equal(createWaterOverhead({ parent, material: new MeshBasicMaterial(), fbm: () => 0, silt: null }).group.children.length, 1);
});
