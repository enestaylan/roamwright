import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { headMaterials } from '../rendering/people/person.js';
import { lampsBeside } from '../rendering/light/lamps-beside.js';
import { paintPersonTexturesBy } from '../rendering/materials/person-textures.js';

paintPersonTexturesBy(() => new Promise(() => {})); // nobody looks at the skin here

// What a material makes of the standard shader once it is built.
function built(material) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.physical,
    shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader, null);
  return shader;
}
const lamps = [{ x: 2, y: 3.5, z: -1 }, { x: -1, y: 3, z: 0, colour: 0xffffff, light: 5, reach: 7 }]; // prettier-ignore

test('what stands beside lamps is lit from where they are, over what its own material does', () => {
  const material = new THREE.MeshStandardMaterial(),
    uNight = { value: 0 };
  material.onBeforeCompile = shader =>
    (shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n// its own'));
  lampsBeside(lamps, { uNight }).under(material);
  const { fragmentShader, uniforms } = built(material);
  assert.match(fragmentShader, /\/\/ its own/);
  assert.equal(fragmentShader.split('uniform float uNight').length, 2, 'the night is told of once');
  assert.match(fragmentShader, /i < 2;[\s\S]*RE_Direct\(directLight[\s\S]*#include <lights_fragment_end>/);
  assert.equal(uniforms.uNight, uNight);
  assert.deepEqual(uniforms.uBesideAt.value.map(at => at.toArray()), [[2, 3.5, -1, 12], [-1, 3, 0, 7]]); // prettier-ignore
  assert.deepEqual(uniforms.uBesideLight.value[1].toArray(), [5, 5, 5]);
});

test('all lit surfaces under an object take it once, the skin of a known person among them, and the light of a town with it', () => {
  const { flesh, hair } = headMaterials(),
    flat = new THREE.MeshBasicMaterial(),
    mesh = material => new THREE.Mesh(new THREE.BufferGeometry(), material),
    group = new THREE.Group().add(mesh(flesh), mesh([hair, flat]), mesh(flesh)),
    town = { uNight: { value: 1 }, uLampMap: { value: null }, uLampRect: { value: null }, uLampColour: { value: null } },
    plain = flat.onBeforeCompile;
  lampsBeside(lamps, town).shineOn(group);
  assert.equal(flat.onBeforeCompile, plain, 'what no light falls on is left alone');
  for (const material of [flesh, hair]) {
    const { fragmentShader } = built(material);
    assert.equal(fragmentShader.split('uBesideAt[i].w').length, 2, 'once');
    assert.match(fragmentShader, /texture2D\(uLampMap/);
    assert.match(material.customProgramCacheKey(), /:under-lamps:beside-2-lamps$/);
  }
});
