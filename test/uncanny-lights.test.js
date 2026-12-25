// A tear in the air, a light over the horizon, a floor that breaks and spiders' silk: what each frame does to them.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createAirRent } from '../rendering/effects/air-rent.js';
import { createBreakingFloor } from '../rendering/props/breaking-floor.js';
import { createLightCurtain } from '../rendering/sky/light-curtain.js';
import { createSilkFall, createWebOver } from '../rendering/props/spider-silk.js';

test('a tear in the air stands on its foot and is not drawn while it is shut', () => {
  const { group, update } = createAirRent({ high: 3, foot: 0.1, rim: 0xff0000 }),
    [tear] = group.children;
  assert.ok(Math.abs(new THREE.Box3().setFromObject(group).min.y - 0.1) < 1e-6);
  assert.deepEqual(tear.material.uniforms.uRim.value.toArray(), [1, 0, 0]);
  update(1, 0);
  assert.equal(tear.visible, false);
  update(1.5, 0.4);
  assert.deepEqual([tear.visible, tear.material.uniforms.uOpen.value, tear.material.uniforms.uTime.value], [true, 0.4, 1.5]);
});

test('a light over the horizon stands to the north, as wide as told', () => {
  const { group, update } = createLightCurtain({ far: 100, high: 40, foot: -5, wide: 1 }),
    { min, max } = new THREE.Box3().setFromObject(group);
  assert.ok(max.z < -80 && Math.abs(min.y + 5) < 1e-6 && Math.abs(max.y - 35) < 1e-6);
  assert.ok(Math.abs(max.x - 100 * Math.sin(0.5)) < 0.5);
  update(4);
  assert.equal(group.children[0].material.uniforms.uTime.value, 4);
});

test('a floor holds, then falls from its fissure outwards and lies at the end of its drop', () => {
  const { group, update } = createBreakingFloor({
      x: [-2, 2],
      z: [-1, 1],
      along: 2,
      drop: 3,
      material: new THREE.MeshBasicMaterial(),
      random: mulberry32(8),
      fissure: () => 0,
      piece: (builder, wide, deep) => builder.box(0, -0.2, 0, wide, 0.2, deep, [1, 1, 1]),
    }),
    down = () => group.children.map(({ position }) => position.y);
  assert.equal(group.children.length, 12);
  update(0);
  assert.ok(down().every(y => Math.abs(y) < 1e-9));
  update(1.05);
  const near = group.children.filter(({ position }) => Math.abs(position.x) < 0.5),
    far = group.children.filter(({ position }) => Math.abs(position.x) > 1.5);
  assert.ok(Math.max(...near.map(p => p.position.y)) < Math.min(...far.map(p => p.position.y)));
  update(9);
  assert.ok(down().every(y => Math.abs(y + 3.05) < 1e-6));
});

test('silk comes down to its own lengths, and a web spreads over what it covers', () => {
  const material = new THREE.MeshBasicMaterial(),
    silk = createSilkFall({ count: 20, tall: 10, low: [1, 2], material, random: mulberry32(1) }),
    lowest = () => {
      silk.mesh.geometry.computeBoundingBox();
      return silk.mesh.geometry.boundingBox.min.y;
    };
  silk.update(0);
  assert.equal(lowest(), 10);
  silk.update(20);
  assert.ok(lowest() >= 1 && lowest() < 1.5);

  const over = (u, v) => [u, 0.5 - 0.4 * Math.abs(v), v * 0.4],
    web = createWebOver({ over, count: 50, material, skin: material, random: mulberry32(2) }),
    { min, max } = new THREE.Box3().setFromObject(web.mesh);
  assert.ok(max.y <= 0.51 && min.y >= 0.09 && max.x < 1.1);
  web.update(0);
  assert.equal(web.mesh.geometry.drawRange.count, 0);
  web.update(1);
  assert.equal(web.mesh.geometry.drawRange.count, web.mesh.geometry.index.count);
});
