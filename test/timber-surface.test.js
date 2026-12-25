import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSurfaceMaterialFactory, createTimberMaterial } from '../index.js';

test('planked timber has a program of its own, and a half-timbered wall keeps the one it had', () => {
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false }),
    key = options => surfaceMaterial(options).customProgramCacheKey(),
    planked = createTimberMaterial({ surfaceMaterial });
  assert.notEqual(planked.customProgramCacheKey(), key({ kind: 'tri', vc: true }));
  assert.equal(key({ kind: 'wall', vc: true, timber: 0.4 }), key({ kind: 'wall', vc: true }), 'its framing is a number, not a program');
});

test('a plank has its own colour, once, before salt and wear are laid over it', () => {
  const material = createTimberMaterial(),
    { vertexShader, fragmentShader, uniforms } = THREE.ShaderLib.standard,
    shader = { vertexShader, fragmentShader, uniforms: THREE.UniformsUtils.clone(uniforms) };
  material.onBeforeCompile(shader);
  const [before, after, ...more] = shader.fragmentShader.split('#include <color_fragment>');
  assert.equal(more.length, 0);
  assert.ok(!before.includes('salt') && after.includes('salt'));
});
