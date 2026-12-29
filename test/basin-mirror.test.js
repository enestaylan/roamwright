// The mirror in a pool: the nearest one has it, those who stand far off or under the water have none.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { basinArea, roundOutline } from '../geometry/ground/basin.js';
import { createBasinMirror } from '../rendering/water/basin-mirror.js';
import { createBasinWaterMaterial } from '../rendering/water/basin-water.js';
import { createMockRenderer } from './reflection-mock.js';

test('the pool one is nearest to mirrors what is about it, fading out towards its reach', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500),
    renderer = Object.assign(createMockRenderer(), { getDrawingBufferSize: into => into.set(1600, 1000) }),
    basins = [
      [0, 0],
      [100, 2],
    ].map(([x, y]) => basinArea({ points: roundOutline(x, 0, 5), y })),
    material = createBasinWaterMaterial({ basins }),
    { uniforms } = material.userData,
    mirror = createBasinMirror({ renderer, scene: new THREE.Scene(), camera, basins, material, reach: 40 });
  let frame = 0;
  const seenFrom = (x, y, z, towards) => {
    camera.position.set(x, y, z);
    camera.lookAt(towards, 0, 0);
    camera.updateMatrixWorld();
    const before = renderer.calls.filter(({ kind }) => kind === 'render').length;
    mirror.draw(frame++);
    return {
      on: uniforms.uReflOn.value,
      level: uniforms.uReflLevel.value,
      drawn: renderer.calls.filter(({ kind }) => kind === 'render').length - before,
    };
  };
  const [first, second] = basins.map(({ water }) => water.y),
    by = seenFrom(0, 3, 9, 0),
    other = seenFrom(100, 5, 9, 100);
  assert.ok(by.on > 0 && by.drawn > 0);
  assert.equal(by.level, first);
  assert.ok(other.on > 0);
  assert.equal(other.level, second);
  const off = seenFrom(0, 3, 40, 0).on;
  assert.ok(off > 0 && off < by.on, 'it gives way to the sky');
  assert.deepEqual([seenFrom(0, 3, 60, 0)].map(({ on, drawn }) => [on, drawn]), [[0, 0]], 'from afar nothing is drawn twice'); // prettier-ignore
  assert.equal(seenFrom(0, -4, 0, 0).on, 0, 'nor from under it');
  mirror.dispose();
});
