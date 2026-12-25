import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createOverlay } from 'roamwright/rendering/picture/post-overlay.js';

test('screen-fixed and world-sized overlay sprites share one program with equivalent scaling', () => {
  const { drawnAtFullSize } = createOverlay({ renderer: null, camera: null, grade: {}, gradeText: '// grade fixture' });
  const screen = new THREE.Sprite(new THREE.SpriteMaterial({ sizeAttenuation: false })),
    world = new THREE.Sprite(new THREE.SpriteMaterial());
  drawnAtFullSize(screen);
  drawnAtFullSize(world);
  const programs = [screen, world].map(sprite => {
    const material = sprite.material;
    assert.equal(material.sizeAttenuation, false);
    const shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.sprite.vertexShader,
      fragmentShader: THREE.ShaderLib.sprite.fragmentShader,
    };
    material.onBeforeCompile(shader, null);
    return shader;
  });
  assert.equal(programs[0].vertexShader, programs[1].vertexShader);
  assert.equal(programs[0].fragmentShader, programs[1].fragmentShader);
  assert.equal(screen.material.customProgramCacheKey(), world.material.customProgramCacheKey());
  assert.equal(programs[0].uniforms.uPerspectiveSize.value, 1);
  assert.equal(programs[1].uniforms.uPerspectiveSize.value, 0);
  assert.match(programs[0].vertexShader, /mix\( 1\.0, - mvPosition\.z, uPerspectiveSize \)/);
  assert.match(programs[0].vertexShader, /uniform float uPerspectiveSize;/);
  assert.match(programs[0].fragmentShader, /grade fixture/);
});

test('the sprite size fold can be left stock for an opening-load comparison', () => {
  const { drawnAtFullSize } = createOverlay({
    renderer: null,
    camera: null,
    grade: {},
    gradeText: '',
    shareSizePrograms: false,
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
  drawnAtFullSize(sprite);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.sprite.vertexShader, fragmentShader: THREE.ShaderLib.sprite.fragmentShader };
  sprite.material.onBeforeCompile(shader, null);
  assert.equal(sprite.material.sizeAttenuation, true);
  assert.equal(shader.vertexShader, THREE.ShaderLib.sprite.vertexShader);
  assert.equal(shader.uniforms.uPerspectiveSize, undefined);
});
