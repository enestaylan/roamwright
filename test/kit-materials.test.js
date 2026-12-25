import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createClothMaterial } from '../rendering/materials/cloth-material.js';
import { createFacadeGlassMaterial } from '../rendering/materials/facade-glass-material.js';
import { createStainMaterial } from '../rendering/materials/stain-material.js';

function compile(mat, lib = THREE.ShaderLib.standard) {
  const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  mat.onBeforeCompile(shader);
  return shader;
}

test('createClothMaterial supports default weave+translucency and optional night lamp bounce', () => {
  const tex = new THREE.DataTexture(new Uint8Array([200, 190, 180, 255]), 1, 1);
  const plain = createClothMaterial({ weaveTexture: tex, crumpleTexture: tex, shadowedTranslucency: false });
  const lit = createClothMaterial({ weaveTexture: tex, crumpleTexture: tex, lampWash: true });
  assert.notEqual(plain.customProgramCacheKey(), lit.customProgramCacheKey());

  const plainShader = compile(plain);
  assert.match(plainShader.fragmentShader, /uClothTex/);
  assert.doesNotMatch(plainShader.fragmentShader, /diffuseTextileBounce/);

  const litShader = compile(lit);
  assert.match(litShader.fragmentShader, /diffuseTextileBounce/);
  assert.ok('uLampMap' in litShader.uniforms);
});

test('createFacadeGlassMaterial wires interior-mapped rooms, doorways, and live flames', () => {
  const mat = createFacadeGlassMaterial();
  assert.equal(mat.customProgramCacheKey(), 'kitglass-rooms');
  const sh = compile(mat);
  assert.match(sh.fragmentShader, /vec3 roomBehind\(float fine\)/);
  assert.match(sh.fragmentShader, /vec3 roomBehind\(float fine, vec3 viewNormal\)/);
  assert.match(sh.fragmentShader, /nonPerturbedNormal/);
  assert.match(sh.fragmentShader, /#ifdef FLAT_SHADED[\s\S]*#else[\s\S]*vNormal[\s\S]*#endif/);
  assert.match(sh.fragmentShader, /uLitShare/);
  assert.ok('uSky' in sh.uniforms);
  assert.ok('uNight' in sh.uniforms);
});

test('createStainMaterial sets single-pass transparent DoubleSide and world XZ clod coordinates', () => {
  const mat = createStainMaterial();
  assert.equal(mat.customProgramCacheKey(), 'kitstain');
  assert.equal(mat.forceSinglePass, true);
  assert.equal(mat.depthWrite, false);
  const sh = compile(mat, THREE.ShaderLib.basic);
  assert.match(sh.vertexShader, /vWxz =/);
  assert.match(sh.fragmentShader, /float runoff =/);
});

test('glass and stain materials take the caller’s depth bias', () => {
  const glass = createFacadeGlassMaterial({ polygonOffsetFactor: -3, polygonOffsetUnits: -5 });
  assert.equal(glass.polygonOffset, true);
  assert.equal(glass.polygonOffsetFactor, -3);
  assert.equal(glass.polygonOffsetUnits, -5);
  const stain = createStainMaterial({ polygonOffsetFactor: -4, polygonOffsetUnits: -7 });
  assert.equal(stain.polygonOffset, true);
  assert.equal(stain.polygonOffsetFactor, -4);
  assert.equal(stain.polygonOffsetUnits, -7);
});
