import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import {
  clearInstancesInDiscs,
  createPressedDiscs,
  pressedDiscsPars,
  pressedStandingGLSL,
  sightlineDiscs,
} from 'roamwright/rendering/plants/pressed-cover.js';

test('a set of discs counts no more than it holds and lets the cover stand again', () => {
  const pressed = createPressedDiscs(4);
  assert.equal(pressed.discs.length, 4);
  assert.equal(pressed.uniforms.uPressedCount.value, 0);
  assert.equal(pressed.count(9), pressed.discs);
  assert.equal(pressed.uniforms.uPressedCount.value, 4);
  pressed.count(0);
  assert.equal(pressed.uniforms.uPressedCount.value, 0);
});

test('the shader text declares the set and reads no more discs than are counted', () => {
  const pressed = createPressedDiscs(6);
  assert.equal(
    pressedDiscsPars(pressed),
    'uniform vec4 uPressed[6]; uniform int uPressedCount; uniform sampler2D uTrodden; uniform vec4 uTroddenAt;',
  );
  const glsl = pressedStandingGLSL(pressed, 'root.xz', 'up', 1.2, 1.7);
  assert.match(glsl, /float up = 1\.0;/);
  assert.match(glsl, /k < 6/);
  assert.match(glsl, /if \(k >= uPressedCount\) break;/);
  assert.match(glsl, /uPressed\[k\]\.z \* 1\.200, uPressed\[k\]\.z \* 1\.700, length\(root\.xz - uPressed\[k\]\.xy\)/);
});

test('an instanced material keeps its own patch, gains the discs and a cache key of its own', () => {
  const pressed = createPressedDiscs(8),
    material = new MeshStandardMaterial();
  let ownRan = 0;
  material.onBeforeCompile = shader => {
    ownRan++;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'void main() { /* own */');
  };
  material.customProgramCacheKey = () => 'own';
  assert.equal(clearInstancesInDiscs(material, pressed), material);
  const shader = { uniforms: {}, vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}', fragmentShader: '' };
  material.onBeforeCompile(shader, null);
  assert.equal(ownRan, 1);
  assert.match(shader.vertexShader, /\/\* own \*\//);
  assert.match(shader.vertexShader, /uniform vec4 uPressed\[8\]/);
  assert.match(
    shader.vertexShader,
    /#ifdef USE_INSTANCING[\s\S]*instanceMatrix\[3\]\.xz[\s\S]*transformed \*= stands;[\s\S]*#endif\s*#include <project_vertex>/,
  );
  assert.equal(shader.uniforms.uPressed, pressed.uniforms.uPressed);
  assert.notEqual(material.customProgramCacheKey(), 'own');
  assert.match(material.customProgramCacheKey(), /^own:cleared-in-discs/);
});

test('a camera watching people presses the eye, its line, and the nearest of them', () => {
  const pressed = createPressedDiscs(8),
    eye = { x: 0, z: 0 },
    people = [
      { x: 20, z: 0 },
      { x: 10, z: 1, spread: 1.6 },
      { x: 60, z: 0 },
    ];
  const n = sightlineDiscs(pressed, eye, { x: 10, z: 0 }, people);
  assert.equal(n, 1 + 3 + 3);
  assert.equal(pressed.uniforms.uPressedCount.value, n);
  assert.deepEqual(pressed.discs[0].toArray(), [0, 0, 2.4, 1]); // at the eye
  assert.deepEqual(pressed.discs[1].toArray(), [2.5, 0, 1.7, 1]); // three on a ten-metre line, evenly
  assert.deepEqual(pressed.discs[3].toArray(), [7.5, 0, 1.7, 1]);
  assert.deepEqual(pressed.discs[4].toArray(), [10, 1, 1.3 * 1.6, 1]); // the nearest of them first, a rider's wider
  assert.deepEqual(pressed.discs[5].toArray(), [20, 0, 1.3, 1]);
  assert.deepEqual(pressed.discs[6].toArray(), [60, 0, 1.3, 1]);
});

test('a short line has no discs along it, and no more people are pressed than there are discs', () => {
  const pressed = createPressedDiscs(3),
    eye = { x: 0, z: 0 },
    people = Array.from({ length: 9 }, (_, i) => ({ x: i, z: 0 }));
  assert.equal(sightlineDiscs(pressed, eye, { x: 1, z: 0 }, people), 3); // the eye and the two nearest the looked-at point
  assert.deepEqual(pressed.discs[1].toArray(), [1, 0, 1.3, 1]);
  assert.deepEqual(pressed.discs[2].toArray(), [0, 0, 1.3, 1]); // of two as near, the first
  assert.equal(sightlineDiscs(pressed, eye, { x: 1, z: 0 }, people, { count: 0 }), 1); // nobody counted: the eye alone
  assert.equal(sightlineDiscs(pressed, eye, { x: 30, z: 0 }, people, { onLine: 1, atEye: 5 }), 3);
  assert.deepEqual(pressed.discs[0].toArray(), [0, 0, 5, 1]);
  assert.deepEqual(pressed.discs[1].toArray(), [15, 0, 1.7, 1]);
});
