import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createLitRimStone } from '../rendering/materials/lit-rim-stone.js';

const patched = material => {
  const { vertexShader, fragmentShader } = ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader.fragmentShader;
};

test('its rim and its heart are light added to what the place gives it', () => {
  const drawn = patched(createLitRimStone({ rim: [1, 0.5, 0.25], heart: [0, 0.1, 0], narrow: 3 }));
  assert.match(drawn, /vec3\(1\.0000, 0\.5000, 0\.2500\) \* aslant \+ vec3\(0\.0000, 0\.1000, 0\.0000\) \* facing/);
  assert.match(drawn, /pow\(1\.0 - min\(facing, 1\.0\), 3\.000\)/);
  assert.ok(!drawn.includes('mix(diffuseColor.a, 1.0, aslant)'), 'solid unless told');
});

test('two of one look share a program, and another look has its own', () => {
  const key = options => createLitRimStone(options).customProgramCacheKey();
  assert.equal(key(), key({ color: 0xff0000 }), 'the colour is no part of the program');
  assert.notEqual(key(), key({ narrow: 5 }));
  assert.notEqual(key(), key({ opacity: 0.4 }));
});

test('a clear one lets through what lies in it, but for its rims', () => {
  const clear = createLitRimStone({ opacity: 0.4 });
  assert.deepEqual([clear.transparent, clear.depthWrite, clear.opacity], [true, false, 0.4]);
  assert.match(patched(clear), /diffuseColor\.a = mix\(diffuseColor\.a, 1\.0, aslant\)/);
});
