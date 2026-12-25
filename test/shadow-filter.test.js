import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { installFarShadowShader } from '../rendering/shadows/far-shadow.js';
import { withShadowRead } from '../rendering/shadows/shadow-filter.js';

const stock = THREE.ShaderChunk.shadowmap_pars_fragment;

function installed() {
  const chunks = { lights_fragment_begin: THREE.ShaderChunk.lights_fragment_begin, shadowmap_pars_fragment: stock };
  installFarShadowShader({ nearDepth: 120, farDepth: 900, chunks });
  return chunks.shadowmap_pars_fragment;
}

test('no shadow edge is read by where its pixel lies on the screen', () => {
  assert.match(stock, /gl_FragCoord/, 'the stock filter turns its taps by the pixel');
  assert.doesNotMatch(installed(), /gl_FragCoord/);
});

// The filter's own statements, run on one axis at a time (it is a product of two), over a map lit from texel `edge` on.
function lightAt(place, edge, size = 64) {
  const body = /vec2 tentAt[\s\S]*?(?=shadow = \()/.exec(installed())[0].replaceAll('vec2 ', 'const ').replaceAll('floor(', 'Math.floor(');
  const read = new Function('shadowCoord', 'shadowMapSize', `${body}return [[w0, p0], [w1, p1]];`);
  const lit = i => (i >= edge ? 1 : 0);
  let sum = 0;
  for (const [weight, at] of read({ xy: place / size }, size)) {
    const x = at * size - 0.5,
      i = Math.floor(x);
    sum += (weight / 4) * (lit(i) * (1 - (x - i)) + lit(i + 1) * (x - i));
  }
  return sum;
}

test("a shadow's edge goes from dark to light in one smooth slope over four texels", () => {
  const edge = 20;
  assert.ok(Math.abs(lightAt(edge - 2, edge)) < 1e-9, 'dark two texels before it');
  assert.ok(Math.abs(lightAt(edge + 2, edge) - 1) < 1e-9, 'lit two texels past it');
  assert.ok(Math.abs(lightAt(edge, edge) - 0.5) < 1e-9, 'half lit on it');
  let last = lightAt(edge - 2, edge);
  for (let x = edge - 2; x <= edge + 2; x += 0.05) {
    const light = lightAt(x, edge);
    assert.ok(light >= last - 1e-9 && light - last < 0.03, `no step at ${x.toFixed(2)}: ${last} to ${light}`);
    last = light;
  }
});

test('the read can be replaced in the stock chunk and in the steady one', () => {
  for (const glsl of [stock, installed()]) {
    const cut = withShadowRead(glsl, 'if ( frustumTest ) shadow = 0.5;\n');
    assert.match(cut, /if \( frustumTest \) shadow = 0\.5;\s*return mix\( 1\.0, shadow, shadowIntensity \);/);
    assert.doesNotMatch(cut, /vogelDiskSample\( 0, 5|tentBase/);
  }
});
