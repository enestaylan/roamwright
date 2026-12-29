import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { cardFinishes } from '../rendering/gpu/gpu-fence.js';
import { createCityWater } from '../rendering/towns/city-water.js';
import { createMockRenderer } from './reflection-mock.js';

const SHORE = 100; // metres south, where the water begins

function harbour(options = {}) {
  const renderer = Object.assign(createMockRenderer(), { getDrawingBufferSize: out => out.set(800, 500) }),
    camera = new THREE.PerspectiveCamera(60, 1.6, 0.25, 3000),
    group = new THREE.Group(),
    water = createCityWater({
      ...{ renderer, camera, group, scene: new THREE.Scene() },
      rect: { x0: -960, z0: 0, x1: 960, z1: 1920 },
      ...options,
    });
  let seconds = 0;
  return {
    group,
    water,
    // how often the town is drawn for the mirror, seen from there
    mirrored(x, y, z, look = [x, 0, z + 60]) {
      camera.position.set(x, y, z);
      camera.lookAt(...look);
      camera.updateMatrixWorld();
      const before = renderer.calls.filter(({ kind }) => kind === 'render').length;
      water.draw((seconds += 1 / 60));
      return renderer.calls.filter(({ kind }) => kind === 'render').length - before;
    },
  };
}

test('the town is drawn into the water only for one who can see it there', () => {
  const { mirrored, group, water } = harbour({ isWater: (_x, z) => z > SHORE, reach: { near: 100, over: 60 } });
  assert.deepEqual(group.children, [water.mesh]);
  assert.ok(mirrored(0, 1.7, SHORE - 5) > 0, 'at the edge');
  assert.equal(mirrored(0, 1.7, SHORE - 400), 0, 'far behind the houses');
  assert.ok(mirrored(0, 90, SHORE - 400, [0, 0, 300]) > 0, 'high over them');
  assert.equal(mirrored(0, 1.7, SHORE - 5, [0, 2, -300]), 0, 'with the back to it');
  assert.ok(water.mesh.visible, 'it is out of its own mirror only while that is drawn');
});

test('water without a reach is mirrored from anywhere, at its own level', () => {
  const { mirrored, water } = harbour({ level: 12 });
  assert.equal(water.mesh.position.y, 12);
  assert.ok(mirrored(0, 14, -700, [0, 12, 300]) > 0);
});

test('a page waits for its card without holding it up, and not at all where there is none', async () => {
  await cardFinishes({});
  await cardFinishes({ getContext: () => ({}) });
  let asked = 0;
  const deleted = [],
    gl = {
      ...{ TIMEOUT_EXPIRED: 1, CONDITION_SATISFIED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3 },
      fenceSync: () => 'fence',
      flush() {},
      clientWaitSync: () => (++asked < 4 ? 1 : 2),
      deleteSync: fence => deleted.push(fence),
    };
  await cardFinishes({ getContext: () => gl });
  assert.equal(asked, 4);
  assert.deepEqual(deleted, ['fence']);
});
