import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { fadingOf, reachOf, setDissolveSharing, twinMaterial } from 'roamwright/rendering/material-lod.js';

function program(material) {
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader, null);
  return shader;
}

test('a measured dissolve fold shares one program without changing other material variants', () => {
  const base = new THREE.MeshStandardMaterial();
  base.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n// base fixture');
  };
  base.customProgramCacheKey = () => 'fixture';
  const share = { value: 0.5 };
  const fading = fadingOf(base, share, true);
  const solid = program(base),
    dissolved = program(fading);
  assert.equal(solid.vertexShader, dissolved.vertexShader);
  assert.equal(solid.fragmentShader, dissolved.fragmentShader);
  assert.equal(base.customProgramCacheKey(), fading.customProgramCacheKey());
  assert.equal(solid.uniforms.uShare.value, 1);
  assert.equal(dissolved.uniforms.uShare, share);

  const twin = twinMaterial(base, 'plain'),
    reaching = reachOf(base, { value: 2 });
  assert.equal(twin.customProgramCacheKey(), 'fixture');
  assert.equal(reaching.customProgramCacheKey(), 'fixture:reach');
  assert.equal(program(twin).fragmentShader.includes('uShare'), false);
  assert.equal(program(reaching).fragmentShader.includes('uShare'), false);

  setDissolveSharing(base, false);
  assert.equal(base.customProgramCacheKey(), 'fixture');
  assert.equal(fading.customProgramCacheKey(), 'fixture:dissolving');
  assert.equal(program(base).uniforms.uShare, undefined);
  assert.equal(program(fading).uniforms.uShare, share);
  setDissolveSharing(base, true);
  assert.equal(base.customProgramCacheKey(), 'fixture:dissolving');
  assert.equal(program(base).fragmentShader, dissolved.fragmentShader);
});

test('material variants still read patches made after they were cloned', () => {
  const base = new THREE.MeshStandardMaterial();
  const twin = twinMaterial(base, 'plain');
  base.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n// later patch');
  };
  base.customProgramCacheKey = () => 'later';
  assert.match(program(twin).fragmentShader, /later patch/);
  assert.equal(twin.customProgramCacheKey(), 'later');
});
