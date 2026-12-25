import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createCartTrackMaterial } from '../rendering/land/cart-track.js';

const fragmentOf = material => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader);
  return shader.fragmentShader;
};

test("a cart track's ruts are written from the caller's gauge, width and depth", () => {
  const usual = createCartTrackMaterial({ grit: null }),
    narrow = createCartTrackMaterial({ grit: null, ruts: { gauge: 0.55, rutDepth: [0.1, 0.2] } });
  assert.match(fragmentOf(usual), /gauge = 0\.78 \+ \(rn\(vec2\(s \* 0\.05, 5\.1\)\) - 0\.5\) \* 0\.14;/);
  const frag = fragmentOf(narrow);
  assert.match(frag, /gauge = 0\.55 \+ \(rn\(vec2\(s \* 0\.05, 5\.1\)\) - 0\.5\) \* 0\.14;/, 'what is not given keeps its default');
  assert.match(frag, /rw = 0\.08 \+ 0\.08 \* ns, deep = 0\.1 \+ 0\.2 \* rn/);
  assert.match(frag, /if \(near > 0\.0\)/, 'grit texture reads stay guarded past close range');
  assert.match(frag, /uRoadDamp > 0\.08/, 'puddle noise stays guarded in dry weather');
  assert.notEqual(usual.customProgramCacheKey(), narrow.customProgramCacheKey(), 'two programs, two keys');
});
