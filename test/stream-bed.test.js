import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createWaterMaterials } from '../rendering/water/water-material.js';

test('a stream takes its depth over its own shoals, not over the ribbon’s corners alone, before anything is told by it', () => {
  const { waterMat, streamMat } = createWaterMaterials({
      depthRect: new THREE.Vector4(0, 0, 1, 1),
      level: 0,
      seaParameters: '',
      wakes: { WAKE_GLSL: '', WAKE_PARS: '', wakeUniforms: {} },
    }),
    drawn = streamMat.fragmentShader,
    shoals = drawn.indexOf('dep = streamBed(');
  assert.equal(streamMat.uniforms.uHasDepth.value, 0, 'a ribbon has only its corners’ depths');
  assert.equal(waterMat.uniforms.uHasDepth.value, 1);
  assert.ok(
    shoals > 0 && /if \(uHasDepth < 0\.5 && flow > 0\.01\) dep = streamBed\(/.test(drawn),
    'and still or mapped water is left alone',
  );
  for (const told of ['float waterline =', 'float opticalPath =', 'float shallow =', 'float riverEdge ='])
    assert.ok(drawn.indexOf(told) > shoals, `${told} comes of the bed’s own depth`);
  assert.match(drawn, /float riverEdge = \(flow > 0\.01 \? streamRim\(/, 'and its own rim is not ruled where no bank holds it');
});
