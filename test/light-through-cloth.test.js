import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ShaderLib } from 'three';
import { createSailclothMaterial } from '../rendering/ships/sailcloth-material.js';

test('what hangs under a stretched cloth has its shade from that cloth, and what hangs in the open keeps the sky', () => {
  const compiled = options => {
    const material = createSailclothMaterial(options),
      shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader);
    return { ...shader, key: material.customProgramCacheKey() };
  };
  const [open, under] = [compiled({}), compiled({ cloth: [1.1, 1, 0.8] })],
    light = /#include <lights_fragment_end>\s*reflectedLight\.indirectDiffuse \*= \(vec3\(1\.1/;
  assert.match(under.fragmentShader, light);
  assert.doesNotMatch(open.fragmentShader, light);
  assert.notEqual(under.key, open.key);
});
