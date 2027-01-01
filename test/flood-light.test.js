import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { createCityMaterial } from '../rendering/towns/city-material.js';
import { createPaneNet } from '../rendering/materials/pane-net.js';
import { floodShader, floodsRound, floodWash } from '../rendering/light/flood-light.js';

test('great things far off are lit as large as they are, from the ground round each', () => {
  const things = [{ x: 900, z: 400, size: 50, height: 40 }, { x: 0, z: 0, width: 12, height: 80 }], // prettier-ignore
    floods = floodsRound(things, { heightAt: x => x / 100, count: 3, colour: 0xffffff });
  assert.equal(floods.length, 6);
  const [great] = floods,
    slim = floods[3];
  assert.ok(Math.hypot(great.at[0] - 900, great.at[2] - 400) > 50 && Math.hypot(slim.at[0], slim.at[2]) < 13);
  assert.ok(Math.abs(great.at[1] - great.at[0] / 100 - 0.3) < 1e-9);
  assert.ok(slim.reach > great.reach && slim.to[1] > great.to[1]);
  assert.match(floodShader(floods).declarations, /uFloodAt\[6\]/);
});

test('a wash follows the hour across moving bodies and thin glass without replacing the pane shader', () => {
  const lamps = [{ at: [2, 5, 3], to: [2, 0, 3] }],
    level = { value: 0 },
    bounds = [
      [-5, 0, -6],
      [5, 8, 6],
    ],
    light = floodWash(lamps, { level, through: 0.6, bounds }),
    pane = createPaneNet(),
    plain = pane.customProgramCacheKey();
  light(pane);
  const key = pane.customProgramCacheKey();
  assert.notEqual(key, plain);
  const compile = material => {
    const shader = { ...ShaderLib.standard, uniforms: {} };
    material.onBeforeCompile(shader);
    return shader;
  };
  const net = compile(pane),
    body = compile(light(new MeshStandardMaterial()));
  assert.match(net.fragmentShader, /inPane/);
  assert.match(body.fragmentShader, /vViewPosition \* mat3\(viewMatrix\)/);
  assert.match(body.fragmentShader, /-falls \* uFloodThrough/);
  assert.equal(net.uniforms.uFloodThrough.value, 0.6);
  assert.equal(net.uniforms.uFloodAt, body.uniforms.uFloodAt);
  assert.deepEqual(net.uniforms.uFloodMax.value.toArray(), bounds[1]);
  level.value = 0.8;
  assert.equal(body.uniforms.uFloodLevel.value, 0.8);
  assert.equal(net.uniforms.uFloodLevel, level);
  assert.equal(key, pane.customProgramCacheKey());
  const solid = floodWash(lamps)(createPaneNet());
  assert.notEqual(key, solid.customProgramCacheKey());
  assert.doesNotMatch(compile(solid).fragmentShader, /uFloodThrough|uFloodMin/);
  assert.notEqual(solid.customProgramCacheKey(), floodWash([...lamps, ...lamps])(createPaneNet()).customProgramCacheKey());
});

test('a flood washes each copy in the surrounding mesh while its grain stays local', () => {
  const compile = floods => {
    const shader = { ...ShaderLib.standard, uniforms: {} };
    createCityMaterial({}, { floods }).onBeforeCompile(shader);
    return shader;
  };
  const lit = compile([{ at: [4, 6, 1], to: [2, 1, -1] }]);
  assert.match(lit.vertexShader, /vL = position \* iS/);
  assert.match(lit.vertexShader, /vFloodPosition = \(instanceMatrix \* vec4\(transformed, 1.0\)\).xyz/);
  assert.match(lit.vertexShader, /vFloodNormal = mat3\(instanceMatrix\) \* \(vLN \/ \(iS \* iS\)\)/);
  assert.match(lit.fragmentShader, /floodsOn\(vFloodPosition, normalize\(vFloodNormal\)\)/);
  const plain = compile();
  assert.doesNotMatch(plain.vertexShader + plain.fragmentShader, /vFlood/);
});
