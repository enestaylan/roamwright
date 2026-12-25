import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RENDER_LAYERS } from '../rendering/gpu/context.js';
import { depthFirstMesh, depthFirstOf } from '../rendering/materials/depth-first.js';
import { createStreetTreeMaterial, createStreetTrees } from '../rendering/towns/street-trees.js';
import { cityUniforms } from '../rendering/towns/city-material.js';

const compiled = material => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader;
};

test('the depth drawn first keeps the cuts of the material and leaves its light out', () => {
  const base = createStreetTreeMaterial(cityUniforms()),
    first = depthFirstOf(base),
    colour = compiled(base),
    depth = compiled(first);
  assert.equal(depthFirstOf(base), first);
  assert.equal(first.colorWrite, false);
  assert.notEqual(first.customProgramCacheKey(), base.customProgramCacheKey());
  // both work out where a corner lies in the same words, and are held to the same place
  assert.equal(depth.vertexShader, colour.vertexShader);
  assert.match(colour.vertexShader, /invariant gl_Position/);
  const ends = depth.fragmentShader.indexOf('return;\n#include <roughnessmap_fragment>');
  assert.ok(ends > 0 && depth.fragmentShader.lastIndexOf('discard', ends) > 0);
  assert.equal(depth.fragmentShader.slice(ends).includes('discard'), false);
});

test('the mesh of the depth lies where the other does, casts nothing and is in no mirror', () => {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(), createStreetTreeMaterial(cityUniforms()), 3),
    first = depthFirstMesh(mesh);
  assert.equal(first.geometry, mesh.geometry);
  assert.equal(first.instanceMatrix, mesh.instanceMatrix);
  assert.equal(first.count, 3);
  assert.equal(first.castShadow, false);
  assert.ok(first.renderOrder < mesh.renderOrder);
  assert.equal(first.layers.mask, 1 << RENDER_LAYERS.unmirrored);
});

test('of the trees in a street only those near the eye have their depth drawn first, and all of those also in colour', () => {
  const group = new THREE.Group(),
    trees = createStreetTrees({ trees: [0, 60, 200].map(x => ({ x, y: 0, z: 0, pick: 0.5 })), group, uniforms: cityUniforms() }),
    shown = () => {
      const seen = group.children.filter(({ visible, layers }) => visible && layers.mask === 1 << RENDER_LAYERS.unmirrored);
      return [true, false].map(first => seen.filter(({ renderOrder }) => renderOrder < 0 === first).map(({ geometry }) => geometry));
    };
  trees.update(new THREE.Vector3(0, 1.7, 0));
  const [depth, colour] = shown();
  assert.equal(depth.length, 1);
  assert.equal(colour.length, 4, 'two in full, and two squares of plain ones');
  assert.ok(colour.includes(depth[0]));
  trees.update(new THREE.Vector3(1000, 1.7, 0));
  assert.deepEqual(shown()[0], []);
});

test('a mirror shows a street tree plainer than the eye does, near by and far off', () => {
  const group = new THREE.Group(),
    trees = createStreetTrees({ trees: [{ x: 0, y: 0, z: 0, pick: 0.5 }], group, uniforms: cityUniforms() }),
    facesOn = layer =>
      group.children
        .filter(({ visible, layers, renderOrder }) => visible && renderOrder >= 0 && layers.mask === 1 << layer)
        .reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count / 3, 0);
  for (const away of [5, 300]) {
    trees.update(new THREE.Vector3(away, 1.7, 0));
    const mirrored = facesOn(RENDER_LAYERS.mirrorOnly),
      seen = facesOn(RENDER_LAYERS.unmirrored);
    assert.ok(mirrored > 100 && mirrored < seen / 2, `${away} m off: ${mirrored} of ${seen}`);
  }
});
