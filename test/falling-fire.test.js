import assert from 'node:assert/strict';
import test from 'node:test';
import { createFallingFire } from '../rendering/index.js';

test('a falling fire is three sheets on one clock, their ends and sizes the caller’s own', () => {
  const fire = createFallingFire({ from: [0, 100, 0], to: [50, 0, 0], seconds: 3, size: [10, 20] }),
    [track, ball] = fire.group.children;
  assert.equal(fire.group.children.length, 3);
  fire.update(2.5);
  for (const { material } of fire.group.children) assert.equal(material.uniforms.uT.value, 2.5);
  assert.deepEqual(track.material.uniforms.uTo.value.toArray(), [50, 0, 0]);
  assert.match(track.material.vertexShader, /FALL = 3\.00/);
  assert.match(ball.material.vertexShader, /mix\(10\.0, 20\.0, fallen\)/);
  let freed = 0;
  track.material.addEventListener('dispose', () => freed++);
  fire.dispose();
  assert.equal(freed, 1);
});
