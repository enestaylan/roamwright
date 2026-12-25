import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SCALED_HIDE, restHide, scaledHide } from '../index.js';

const compile = material => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader, null);
  return shader;
};

test('scales are laid over a material and keep what was laid on it before', () => {
  const material = new THREE.MeshStandardMaterial(),
    plain = material.customProgramCacheKey();
  material.onBeforeCompile = shader => (shader.fragmentShader += '\n// before');
  const hide = scaledHide(material, { scale: 0.2, ribs: 0.05 }),
    shader = compile(hide);
  assert.equal(hide, material);
  assert.match(shader.fragmentShader, /\/\/ before$/);
  assert.match(shader.fragmentShader, /#define HIDE_SCALE 0\.20000/);
  assert.match(shader.fragmentShader, /hideRise \+= HIDE_RIBS/);
  assert.match(shader.vertexShader, /vHideAt = hideAt/);
  assert.notEqual(hide.customProgramCacheKey(), plain);
  assert.doesNotMatch(compile(scaledHide(new THREE.MeshStandardMaterial())).fragmentShader, /hideRise \+= HIDE_RIBS/);
  assert.equal(SCALED_HIDE.ribs, 0);
});

test('a posed hide is told where it lies at rest', () => {
  const rest = new THREE.BoxGeometry(1, 2, 3),
    posed = rest.clone().translate(5, 0, 0);
  restHide(posed, rest);
  assert.deepEqual([...posed.attributes.hideAt.array], [...rest.attributes.position.array]);
  assert.notDeepEqual([...posed.attributes.hideAt.array], [...posed.attributes.position.array]);
  // a wing's skin has no scales: which way it faces is kept, and it is told by its length
  restHide(posed, rest, i => i === 0);
  const long = i => new THREE.Vector3().fromBufferAttribute(posed.attributes.hideOut, i).length();
  assert.ok(long(0) < 0.2 && long(1) > 0.99);
  assert.throws(() => restHide(posed, new THREE.PlaneGeometry()));
});

test('a point without a normal is lent the mean of the corners it shares faces with', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, 1, 5, 5, 5, 5, 5, 5, 5, 5, 5], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  restHide(geometry);
  const { normal, hideOut } = geometry.attributes;
  assert.ok(Math.abs(normal.getX(0) - Math.SQRT1_2) < 1e-6 && Math.abs(normal.getY(0) - Math.SQRT1_2) < 1e-6);
  for (const told of [normal, hideOut])
    for (let i = 0; i < told.count; i++) assert.ok(Math.abs(Math.hypot(told.getX(i), told.getY(i), told.getZ(i)) - 1) < 1e-6);
});
