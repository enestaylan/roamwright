import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createUnseenDraws } from '../rendering/loading/unseen-draws.js';

test('a mesh is drawn a few frames with no size and then said to be ready', async () => {
  const parent = new THREE.Group(),
    { draw, step } = createUnseenDraws(parent),
    shown = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
  shown.castShadow = true;
  let freed = 0;
  shown.geometry.addEventListener('dispose', () => freed++);
  shown.customDepthMaterial = new THREE.MeshDepthMaterial();
  const ready = draw(shown),
    [standIn] = parent.children;
  assert.equal(standIn.geometry, shown.geometry);
  assert.equal(standIn.customDepthMaterial, shown.customDepthMaterial);
  assert.ok(standIn.castShadow && standIn.count === 1 && standIn.instanceMatrix.array[0] === 0);
  assert.ok(standIn.instanceColor);
  let frames = 0;
  while (step()) frames++;
  await ready;
  assert.equal(frames, 3);
  assert.equal(parent.children.length, 0);
  assert.equal(freed, 0, 'the body is another mesh’s too');
});

test('a mesh whose copies share a colour is drawn so, for that is another program', () => {
  const parent = new THREE.Group(),
    pane = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4);
  createUnseenDraws(parent).draw(pane, false);
  assert.ok(!parent.children[0].instanceColor && !parent.children[0].castShadow);
});
