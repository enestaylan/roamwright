import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { installFarShadowShader } from '../rendering/shadows/far-shadow.js';
import { installLocalLightCulling } from '../rendering/light/local-lights.js';
import { livingSurface } from '../rendering/materials/living-surface.js';
import { personSkin } from '../rendering/materials/person-skin.js';
import { personStrands } from '../rendering/materials/person-strands.js';

const wear = { declarations: '', color: '' };

test('a surface that carries light past its edge has its shadow read there too', () => {
  const chunks = {
    lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin,
    shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment,
  };
  installLocalLightCulling(chunks);
  installFarShadowShader({ nearDepth: 120, farDepth: 900, chunks });
  const lights = chunks.lights_fragment_begin;
  assert.equal(lights.split('#define LIT_FROM').length, 2, 'a plain surface has its value once');
  assert.match(lights, /direction \) > LIT_FROM \) \? sunShadow\(\)/);
  assert.match(lights, /direction \) > LIT_FROM \) \? getPointShadow\(/);
  for (const [name, text] of [
    ['skin', personSkin({ wear }).declarations],
    ['hair', personStrands({ wear }).declarations],
    ['other figures', livingSurface().declarations],
  ]) {
    const from = Number(/#define LIT_FROM (\S+)/.exec(text)?.[1]);
    assert.ok(from <= -0.3 && from > -1, `${name} says how far: ${from}`);
  }
});
