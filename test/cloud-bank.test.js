import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CLOUD_BANK_DEFAULTS, cloudBankPuffs } from '../geometry/land/cloud-bank.js';
import { CLOUD_BANK_COLORS, createCloudBank } from '../rendering/sky/cloud-bank.js';

const SHAPE = { x: 1000, z: -500, radius: 300, base: 120, depth: 100, count: 60, size: 110, seed: 7 };

test('a cloud bank keeps its billows over its place, its underside near level and above its base', () => {
  const puffs = cloudBankPuffs(SHAPE);
  assert.equal(puffs.length, SHAPE.count * 4);
  for (let i = 0; i < puffs.length; i += 4) {
    const [x, y, z, r] = puffs.subarray(i, i + 4);
    assert.ok(r > 0 && r <= SHAPE.size, 'a billow is no wider than a middle one may be');
    assert.ok(Math.hypot(x - SHAPE.x, z - SHAPE.z) + r * 0.5 <= SHAPE.radius + 1e-3, 'within the bank, rims included');
    assert.ok(y - r >= SHAPE.base - 1e-3, 'no billow hangs below the base');
    assert.ok(y - r <= SHAPE.base + SHAPE.depth * 0.12 + 1e-3, "every billow's underside is near the base");
    assert.ok(y + r <= SHAPE.base + SHAPE.depth + SHAPE.size * 0.7, 'the heap stays within its depth and a billow');
  }
});

test("a cloud bank's billows are heaped over its middle and listed from the highest down", () => {
  const puffs = cloudBankPuffs({ ...SHAPE, count: 400 });
  let middle = 0,
    middleTop = 0,
    rim = 0,
    rimTop = 0;
  for (let i = 0; i < puffs.length; i += 4) {
    if (i) assert.ok(puffs[i + 1] <= puffs[i - 3], 'highest first');
    const out = Math.hypot(puffs[i] - SHAPE.x, puffs[i + 2] - SHAPE.z) / SHAPE.radius,
      top = puffs[i + 1] + puffs[i + 3];
    if (out < 0.4) (middle++, (middleTop += top));
    else if (out > 0.8) (rim++, (rimTop += top));
  }
  assert.ok(middleTop / middle > rimTop / rim + 20, 'the middle stands higher than the rim');
});

test('a cloud bank is repeatable from its seed and has generic defaults', () => {
  assert.deepEqual(cloudBankPuffs(SHAPE), cloudBankPuffs(SHAPE));
  assert.notDeepEqual(cloudBankPuffs(SHAPE), cloudBankPuffs({ ...SHAPE, seed: 8 }));
  assert.equal(cloudBankPuffs().length, CLOUD_BANK_DEFAULTS.count * 4);
});

test('a cloud bank is one instanced draw, lit by the day and dropped by its strength', () => {
  const parent = new THREE.Group(),
    bank = createCloudBank({ parent, ...SHAPE, ambientRatio: () => 0.2 });
  assert.equal(parent.children[0], bank.mesh);
  assert.equal(bank.geometry.instanceCount, SHAPE.count);
  assert.equal(bank.mesh.frustumCulled, false);
  assert.ok(bank.material.transparent && !bank.material.depthWrite);
  bank.update(10, 1);
  const noon = bank.material.uniforms.uLight.value.clone();
  assert.ok(Math.abs(noon.r - CLOUD_BANK_COLORS.sun[0]) < 1e-6, 'at noon it takes the sun whole');
  bank.update(10, 0);
  assert.ok(bank.material.uniforms.uLight.value.g < noon.g, 'darker at night');
  assert.ok(bank.material.uniforms.uLight.value.g >= 0.2 * 0.5, 'never under the overcast floor it is given');
  bank.setStrength(0);
  assert.equal(bank.mesh.visible, false);
  bank.setStrength(1);
  assert.equal(bank.mesh.visible, true);
  assert.match(bank.material.vertexShader, /viewMatrix\[0\]\[0\]/, 'turned to the eye');
  bank.dispose();
  assert.equal(parent.children.length, 0);
});
