import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createGroundDrape } from '../rendering/land/ground-drape.js';
import { createLaidFloors } from '../rendering/land/laid-floors.js';
import { createTuftPatch } from '../rendering/plants/plant-tuft-patch.js';

const at = { x0: 1000, z0: -500, Y: () => 0 },
  EARTH = [0.4, 0.3, 0.2];

test('a floor is known while its set is shown, wherever it lies, and those who watch are told when it comes and goes', async () => {
  const floors = createLaidFloors(),
    scene = new THREE.Scene(),
    set = new THREE.Group(),
    told = [],
    { drape, groundPatches } = createGroundDrape({ floors, fbm: () => 0.5 }),
    patches = groundPatches(),
    look = () => {
      for (let i = 0; i < 30; i++) floors.sync();
    };
  const stop = floors.watch((...box) => told.push(box));
  await drape(patches, at, () => 0.5, 0, 0, 260, 180, EARTH);
  await drape(patches, at, () => 0.5, 600, 0, 40, 40, EARTH, 0.04, 0.12, 'stain');
  patches.mesh(set);
  look();
  assert.equal(floors.covers(1000, -500, 0), false, 'not yet in the scene');
  scene.add(set);
  look();
  for (const [x, z] of [
    [1000, -500],
    [1250, -500],
    [1000, -330],
  ])
    assert.equal(floors.covers(x, z, 0), true, `${x}, ${z}`);
  assert.equal(floors.covers(1250, -500, 0.99), false, 'its rim thins out by the number asked with');
  assert.equal(floors.covers(1262, -500, 0), false);
  assert.equal(floors.covers(1600, -500, 0), false, 'a stain is no bare floor');
  assert.deepEqual(told, [[740, -680, 1260, -320]]);
  set.visible = false;
  look();
  assert.equal(floors.covers(1000, -500, 0), false);
  assert.equal(told.length, 2);
  stop();
  set.visible = true;
  look();
  assert.equal(floors.covers(1000, -500, 0), true);
  assert.equal(told.length, 2);
});

test('no tuft of a patch stands on a floor, and a patch already grown gives way to one laid later', async () => {
  const floors = createLaidFloors(),
    scene = new THREE.Scene(),
    { drape, groundPatches } = createGroundDrape({ floors, fbm: () => 0.5 }),
    { tuftPatch } = createTuftPatch({
      camera: new THREE.PerspectiveCamera(),
      scene,
      currentSpace: () => 'land',
      density: () => 42,
      plants: ['grass'],
      plantGeometry: () => new THREE.PlaneGeometry(),
      batchMaterial: () => new THREE.MeshBasicMaterial(),
      hash: (x, z, seed) => Math.abs(Math.sin(x * 12.9 + z * 78.2 + seed) * 43758.5) % 1,
      floors,
    }),
    patch = tuftPatch(
      () => 'land',
      () => 0,
      () => true,
    ),
    all = new THREE.OrthographicCamera(-1e3, 1e3, 1e3, -1e3, -1e3, 1e3),
    standing = () => {
      patch.batch.choose(all);
      return patch.batch.chosen().length;
    };
  for (let i = 0; i < 400; i++) patch.update();
  const open = standing();
  assert.ok(open > 1000);
  const patches = groundPatches();
  await drape(patches, { x0: 0, z0: 0, Y: () => 0 }, () => 0.5, 0, 0, 200, 200, EARTH, 0.04, 0.12, 'cracked');
  const laid = patches.mesh(scene);
  for (let i = 0; i < 400; i++) patch.update();
  assert.equal(standing(), 0);
  laid.patches.removeFromParent();
  for (let i = 0; i < 400; i++) patch.update();
  assert.equal(standing(), open);
});
