import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { changing, fadingOf, givingWayOf, reachOf, setDissolveSharing, twinMaterial } from 'roamwright/rendering/materials/material-lod.js';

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
  assert.equal(program(twin).fragmentShader.includes('uShare'), false);
  // a lit material's reaching copy draws through the same gated program as its dissolving one, the gate set to the reach
  assert.equal(reaching.customProgramCacheKey(), fading.customProgramCacheKey());
  assert.equal(program(reaching).fragmentShader, dissolved.fragmentShader);
  assert.equal(program(reaching).uniforms.uGateReach.value, 1);
  assert.equal(dissolved.uniforms.uGateReach.value, 0);

  setDissolveSharing(base, false);
  assert.equal(base.customProgramCacheKey(), 'fixture');
  assert.equal(fading.customProgramCacheKey(), 'fixture:gated');
  assert.equal(program(base).uniforms.uShare, undefined);
  assert.equal(program(fading).uniforms.uShare, share);
  setDissolveSharing(base, true);
  assert.equal(base.customProgramCacheKey(), 'fixture:gated');
  assert.equal(program(base).fragmentShader, dissolved.fragmentShader);
});

test('an unlit material keeps its own dissolving and reaching programs: it has no view position to measure a reach by', () => {
  const base = new THREE.MeshBasicMaterial();
  base.customProgramCacheKey = () => 'unlit';
  const fading = fadingOf(base, { value: 0.5 }),
    reaching = reachOf(base, { value: 2 });
  assert.equal(fading.customProgramCacheKey(), 'unlit:dissolving');
  assert.equal(reaching.customProgramCacheKey(), 'unlit:reach');
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>\n#include <clipping_planes_fragment>' };
  fading.onBeforeCompile(shader, null);
  assert.equal(shader.fragmentShader.includes('uGateReach'), false);
});

test('the gate discards the same pixels as the dissolve and the reach drawn apart', () => {
  // The gated program's two branches, evaluated as the card would, against the tests a program of its own makes.
  const scatter = (x, y) => {
    const f = v => v - Math.floor(v);
    return f(52.9829189 * f(x * 0.06711056 + y * 0.00583715));
  };
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const reachDrops = (s, d, reach, band, beyond) => {
    const near = 1 - smooth(reach - band, reach + band, d);
    return beyond ? s < near : s >= near;
  };
  const gate = (s, d, u) => (u.gateReach > 0.5 ? reachDrops(s, d, u.reach, u.band, u.beyond > 0.5) : s > u.share);
  for (let i = 0; i < 2000; i++) {
    const s = scatter(i * 7.3, i * 3.1),
      d = (i % 97) * 3;
    assert.equal(gate(s, d, { gateReach: 0, share: 0.4 }), s > 0.4);
    assert.equal(gate(s, d, { gateReach: 1, reach: 120, band: 15, beyond: 1 }), reachDrops(s, d, 120, 15, true));
    assert.equal(gate(s, d, { gateReach: 1, reach: 120, band: 15, beyond: 0 }), reachDrops(s, d, 120, 15, false));
  }
  const reaching = reachOf(new THREE.MeshStandardMaterial(), { value: 120 }, true, 30),
    shader = program(reaching);
  assert.match(
    shader.fragmentShader,
    /if \(uGateReach > 0\.5\) \{ float rwNear = 1\.0 - smoothstep\(uReach - uHalfBand, uReach \+ uHalfBand/,
  );
  assert.match(shader.fragmentShader, /else if \(fract\(52\.9829189 .*\) > uShare\) discard;/);
  assert.equal(shader.uniforms.uHalfBand.value, 15);
  assert.equal(shader.uniforms.uBeyond.value, 1);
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

test('two forms of which one gives way to the other leave each other their pixels in every frame', () => {
  const base = new THREE.MeshStandardMaterial(),
    share = { value: 0.3 },
    [near, far] = [false, true].map(beyond => givingWayOf(base, share, beyond)),
    [nearer, farther] = [near, far].map(material => {
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      material.onBeforeCompile(shader, null);
      return shader;
    });
  assert.equal(givingWayOf(base, share, true), far);
  assert.equal(nearer.uniforms.uNearShare, share);
  assert.equal(nearer.uniforms.uScatterStep, changing.scatter);
  assert.deepEqual([nearer.uniforms.uBeyond.value, farther.uniforms.uBeyond.value], [0, 1]);
  assert.equal(nearer.fragmentShader, farther.fragmentShader);
  assert.equal(near.customProgramCacheKey(), far.customProgramCacheKey());
  assert.notEqual(near.customProgramCacheKey(), base.customProgramCacheKey());
});

test('two versions handed over with a moving scatter leave each other their pixels in every frame', () => {
  const base = new THREE.MeshStandardMaterial(),
    reach = { value: 50 },
    textOf = material => {
      const shader = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      material.onBeforeCompile(shader, null);
      return shader;
    },
    still = textOf(reachOf(base, reach, false, 10)),
    [near, far] = [false, true].map(beyond => reachOf(base, reach, beyond, 10, true)),
    moving = textOf(near);
  assert.ok(!still.fragmentShader.includes('uScatterStep'));
  assert.equal(moving.uniforms.uScatterStep, changing.scatter);
  assert.equal(moving.fragmentShader, textOf(far).fragmentShader);
  assert.equal(near.customProgramCacheKey(), far.customProgramCacheKey());
  assert.notEqual(near.customProgramCacheKey(), reachOf(base, reach, false, 10).customProgramCacheKey());
});
