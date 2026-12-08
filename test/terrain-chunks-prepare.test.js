import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { terrainChunks } from '../geometry/terrain-chunks.js';

function makeLand(gridChunks = 4, cells = 8, spacing = 10) {
  const stride = gridChunks * cells + 1;
  const count = stride * stride;
  return {
    cells,
    stride,
    spacing,
    x0: 0,
    z0: 0,
    bedY: -100,
    heights: new Float32Array(count),
    colors: new Uint8Array(count * 3).fill(128),
    normals: new Float32Array(count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)),
  };
}

test('terrainChunks.prepareAt refines nearest chunks first across frames and leaves zero work for update(true)', async () => {
  const land = makeLand(4, 8, 25);
  const parent = new THREE.Group();
  const camera = { position: new THREE.Vector3(0, 10, 0) };
  const material = new THREE.MeshBasicMaterial();
  const addedCentres = [];
  const createBatch = () => {
    const group = new THREE.Group();
    let nextId = 1;
    group.add = geo => {
      addedCentres.push(geo.boundingSphere.center.clone());
      return nextId++;
    };
    group.remove = () => {};
    return group;
  };
  const updateChunks = terrainChunks(parent, land, [material, material], {
    camera,
    createBatch,
    distances: [150, 350, 600],
    initialPosition: { x: 20, y: 10, z: 20 },
  });
  addedCentres.length = 0;

  let clock = 0,
    yields = 0;
  const target = { x: 780, y: 10, z: 780 };
  const rebuilt = await updateChunks.prepareAt(target, {
    budgetMs: 4,
    now: () => (clock += 5),
    yieldFrame: async () => void yields++,
  });
  assert.ok(rebuilt > 1, `expected multiple chunks rebuilt, got ${rebuilt}`);
  assert.ok(yields >= rebuilt - 1, `expected yields across frames, got ${yields} for ${rebuilt} chunks`);
  const d0 = addedCentres[0].distanceTo(new THREE.Vector3(target.x, 0, target.z));
  const dLast = addedCentres.at(-1).distanceTo(new THREE.Vector3(target.x, 0, target.z));
  assert.ok(d0 < dLast, `expected nearest chunk first (${d0.toFixed(1)} < ${dLast.toFixed(1)})`);

  // Once prepared, moving camera to target and calling update(true) rebuilds zero chunks.
  addedCentres.length = 0;
  camera.position.set(target.x, target.y, target.z);
  updateChunks(true);
  assert.equal(addedCentres.length, 0, 'no chunk rebuilt synchronously after prepareAt');
});
