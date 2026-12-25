import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measurePassEveryOther, withoutSunShadows } from '../rendering/measure/perf-probe-passes.js';

test("cutting the sun's shadow out of a shader touches its calls, never the function's own definition", () => {
  const text = [
    '#define HAS_SUN_SHADOW 1',
    'float sunShadow(){vec4 nearCoord = vDirectionalShadowCoord[0]; return getShadow(directionalShadowMap[0], nearCoord);}',
    'float farVisibility(vec4 coord){DirectionalLightShadow farLight = directionalLightShadows[1]; return getShadow(directionalShadowMap[1], coord);}',
    'float lit = sunShadow() * (0.4 + 0.6 * farVisibility(vDirectionalShadowCoord[1]));',
    'gl_FragColor.rgb = directLight * sunShadow();',
  ].join('\n');
  const cut = withoutSunShadows(text);
  assert.match(cut, /^float sunShadow\(\)\{vec4 nearCoord/m, 'the definition stands');
  assert.match(cut, /^float lit = 1\.0 \* \(0\.4 \+ 0\.6 \* farVisibility\(vDirectionalShadowCoord\[1\]\)\);$/m);
  assert.match(cut, /^gl_FragColor\.rgb = directLight \* 1\.0;$/m);
  assert.equal(withoutSunShadows('vec3 colour = diffuse;'), 'vec3 colour = diffuse;');
});

test('a pass drawn every other frame is switched with the frames while the measurement lasts, and left on after it', async () => {
  let tick = null;
  const pass = { enabled: true },
    page = {
      requestAnimationFrame(callback) {
        tick = callback;
        return 1;
      },
      cancelAnimationFrame() {},
    },
    states = [];
  const text = await measurePassEveryOther(
    {
      async byTurns(change, back) {
        change(); // from this frame on the pass alternates
        for (let frame = 0; frame < 4; frame++) {
          tick();
          states.push(pass.enabled);
        }
        back(); // undone: on, and on for good
        for (let frame = 0; frame < 2; frame++) {
          tick();
          states.push(pass.enabled);
        }
        return 'a figure';
      },
    },
    { pass, page },
  );
  assert.equal(text, 'a figure');
  assert.deepEqual(states, [false, true, false, true, true, true]);
  assert.equal(pass.enabled, true);
});
