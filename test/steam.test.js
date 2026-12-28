// Steam: every plume sets out from its own place at its own times, rises as high as asked, and takes the clock and the light of day.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSteam } from '../rendering/effects/steam.js';

const uniformsOf = mesh => {
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <project_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>',
  };
  mesh.material.onBeforeCompile(shader);
  return shader;
};

test('each source has its own plume, in one draw', () => {
  const sources = [
      { x: 0, y: 0, z: 0 },
      { x: 4, y: 2.7, z: 1, wide: 0.12, high: 1.6, seconds: 2.6, much: 0.7 },
      { x: 9, y: 0, z: -3, wide: 0.9, high: 7, seconds: 9 },
    ],
    { mesh } = createSteam(sources, { puffs: 8 }),
    { aFrom, aHow } = mesh.geometry.attributes;
  assert.equal(mesh.geometry.instanceCount, 24);
  sources.forEach(({ x, y, z, high = 3.2, seconds = 5.5 }, i) => {
    for (let k = i * 8; k < i * 8 + 8; k++) {
      assert.ok(Math.abs(aFrom.getX(k) - x) + Math.abs(aFrom.getY(k) - y) + Math.abs(aFrom.getZ(k) - z) < 1e-5);
      assert.ok(aHow.getY(k) > high * 0.7 && aHow.getY(k) < high * 1.3 && Math.abs(aHow.getW(k) - seconds) < 1e-5);
    }
  });
  // no two plumes puff together
  assert.notEqual(aFrom.getW(0) % 1, aFrom.getW(8) % 1);
});

test('it takes the clock, the day and the wind, and the same seed gives the same steam', () => {
  const steam = createSteam([{ x: 0, y: 0, z: 0 }], { wind: [1, 2], seed: 4 }),
    { uniforms, vertexShader, fragmentShader } = uniformsOf(steam.mesh);
  steam.update(12, 0.25);
  steam.setWind(-1, 0);
  assert.equal(uniforms.uSteamSeconds.value, 12);
  assert.equal(uniforms.uSteamLit.value, 0.25);
  assert.deepEqual(uniforms.uSteamWind.value.toArray(), [-1, 0]);
  assert.ok(!vertexShader.includes('#include <project_vertex>') && fragmentShader.includes('screenLightAt'));
  const turns = options => [...createSteam([{ x: 0, y: 0, z: 0 }], options).mesh.geometry.attributes.aTurn.array];
  assert.deepEqual(turns({ seed: 4 }), turns({ seed: 4 }));
  assert.notDeepEqual(turns({ seed: 4 }), turns({ seed: 5 }));
});
