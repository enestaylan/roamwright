// What trees are drawn with: every piece finds its place in Three's own shader, and the wind of the world is the one the leaves and their shade move in.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createWind } from '../motion/weather/wind.js';
import { createTreeMaterial } from '../rendering/plants/tree-material.js';

const compiled = material => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};

test('leaves are lit from behind, one light at a time, and lean in the wind they are given late', () => {
  const wind = createWind();
  let blows = null;
  const { material, update } = createTreeMaterial({ wind: () => blows });
  blows = wind;
  const { uniforms, vertexShader, fragmentShader } = compiled(material);
  assert.equal(uniforms.uWind, wind.uniforms.uWind);
  update(12);
  assert.equal(uniforms.uTime.value, 12);
  assert.ok(vertexShader.includes('transformed += treeSway('));
  const [declared, lit, thin, among] = [
    'void leafLight(',
    '#undef RE_Direct',
    'float facing',
    'reflectedLight.indirectDiffuse += material',
  ].map(part => fragmentShader.indexOf(part));
  assert.ok(declared > 0 && thin > declared && lit > thin && among > lit);
});

test('two looks are two programs, the same look is one', () => {
  const keyOf = options => createTreeMaterial(options).material.customProgramCacheKey();
  assert.equal(keyOf(), keyOf({ wind: createWind() }));
  assert.notEqual(keyOf(), keyOf({ light: { among: 0.2 } }));
});
