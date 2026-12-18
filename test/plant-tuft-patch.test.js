import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/random.js';
import { createTuftPatch } from '../rendering/plant-tuft-patch.js';

const tuftGeometry = () =>
  new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 1, 0], 3));

test('a tuft patch follows the walker in its own space, and a released patch leaves the scene with what is its own', () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    land = { id: 'land' },
    market = { id: 'market' };
  const { tuftPatch } = createTuftPatch({
    camera,
    scene,
    currentSpace: () => land,
    density: () => 42,
    tuftGeometry,
    tuftMaterial: () => new THREE.MeshStandardMaterial(),
    hash: createHash(7),
  });
  const meadow = tuftPatch(
    () => land,
    () => 0,
    () => true,
  );
  const ruined = tuftPatch(
    () => market,
    () => 0,
    () => true,
  );
  assert.equal(scene.children.length, 2, 'each patch is one mesh in the scene');
  const mesh = scene.children[1];
  assert.ok(mesh.isInstancedMesh);
  const meadowMesh = scene.children[0];

  meadow.update();
  ruined.update();
  assert.equal(meadowMesh.visible, true, 'the patch of the space the viewer is in shows');
  assert.equal(mesh.visible, false, 'a patch of another space does not');

  let buffers = 0,
    geometries = 0,
    materials = 0;
  mesh.addEventListener('dispose', () => buffers++);
  mesh.geometry.addEventListener('dispose', () => geometries++);
  mesh.material.addEventListener('dispose', () => materials++);
  ruined.release();
  assert.deepEqual(scene.children, [meadowMesh], 'the released patch leaves the scene');
  assert.deepEqual([buffers, geometries, materials], [1, 1, 1], 'its instance buffers, its geometry and its material go');
  meadow.update();
  assert.equal(meadowMesh.visible, true, 'the patch of the space still standing draws on');
});

function makePatch(x, z) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(x, 1.7, z);
  const scene = new THREE.Scene();
  const home = {};
  let placements = 0;
  const { tuftPatch } = createTuftPatch({
    camera,
    scene,
    currentSpace: () => home,
    density: () => 42,
    tuftGeometry: () => new THREE.BoxGeometry(0.1, 1, 0.1),
    tuftMaterial: () => new THREE.MeshBasicMaterial(),
    hash: (_x, _z, seed) => seed * 0.25,
  });
  const { update } = tuftPatch(
    () => home,
    () => 0,
    (x, z, _h1, _h2, ix, iz, tuft) => {
      placements++;
      if ((ix + iz) % 2) return false;
      tuft.y = 0;
      tuft.wide = tuft.tall = 1;
      tuft.r = tuft.g = tuft.b = 0.5;
      tuft.flower = 0;
      return true;
    },
    [{ cell: 1, half: 2, refill: 1 }],
  );
  update();
  return { camera, scene, update, mesh: scene.children[0], placements: () => placements };
}

// What the card would hold: Three.js uploads an attribute's pending ranges (or all of it) when it is drawn, then calls its
// upload callback, which clears them.
function uploadAll(mesh, card) {
  for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, mesh.geometry.attributes.aFlower]) {
    const copy = card.get(attribute) ?? new Float32Array(attribute.array.length);
    if (!card.has(attribute) || attribute.updateRanges.length === 0) copy.set(attribute.array);
    for (const { start, count } of attribute.updateRanges) copy.set(attribute.array.subarray(start, start + count), start);
    attribute.onUploadCallback();
    card.set(attribute, copy);
  }
}

function contents(mesh) {
  const entries = [];
  for (let i = 0; i < mesh.count; i++)
    entries.push({
      matrix: mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16),
      colour: mesh.instanceColor.array.slice(i * 3, i * 3 + 3),
      flower: mesh.geometry.attributes.aFlower.array[i],
    });
  entries.sort((a, b) => a.matrix[12] - b.matrix[12] || a.matrix[14] - b.matrix[14]);
  return entries;
}

test('a tuft patch uploads partial ranges and matches a fresh patch after moving and returning', () => {
  const patch = makePatch(0, 0);
  assert.equal(patch.mesh.count, 8, 'only occupied cells are drawn');
  assert.equal(patch.placements(), 16);
  const original = contents(patch.mesh);
  assert.equal(
    patch.mesh.instanceMatrix.updateRanges.reduce((sum, range) => sum + range.count, 0),
    8 * 16,
    'only accepted instances are uploaded on the first fill',
  );

  uploadAll(patch.mesh, new Map()); // drawn once: its ranges are uploaded and cleared
  patch.camera.position.x = 1.1;
  patch.update();
  assert.equal(patch.placements(), 20, 'only the entering four-cell column is placed');
  const uploaded = patch.mesh.instanceMatrix.updateRanges.reduce((sum, range) => sum + range.count, 0);
  assert.ok(uploaded > 0 && uploaded < 16 * 16, 'the matrix upload is smaller than the whole grid');
  assert.deepEqual(contents(patch.mesh), contents(makePatch(1.1, 0).mesh));

  patch.camera.position.x = 0;
  patch.update();
  assert.equal(patch.placements(), 24);
  assert.deepEqual(contents(patch.mesh), original, 'returning restores every matrix, colour and flower byte');
});

test('refills between two draws all reach the card', () => {
  const patch = makePatch(0, 0),
    card = new Map();
  uploadAll(patch.mesh, card);
  for (const x of [1.1, 2.2, 0.4, -1.3]) {
    patch.camera.position.x = x;
    patch.update();
    patch.camera.position.z = x;
    patch.update(); // a second refill before the patch is drawn again
    uploadAll(patch.mesh, card);
    for (const attribute of [patch.mesh.instanceMatrix, patch.mesh.instanceColor, patch.mesh.geometry.attributes.aFlower]) {
      const drawn = patch.mesh.count * attribute.itemSize;
      assert.deepEqual(card.get(attribute).subarray(0, drawn), attribute.array.subarray(0, drawn));
    }
  }
});

test('refresh clears and restores tufts when a dynamic clearing toggles, skipping distant bounds', () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.7, 0);
  const scene = new THREE.Scene();
  const home = {};
  let cleared = false;
  let placements = 0;
  const { tuftPatch } = createTuftPatch({
    camera,
    scene,
    currentSpace: () => home,
    density: () => 42,
    tuftGeometry: () => new THREE.BoxGeometry(0.1, 1, 0.1),
    tuftMaterial: () => new THREE.MeshBasicMaterial(),
    hash: () => 0.5,
  });
  const patch = tuftPatch(
    () => home,
    () => 0,
    (x, z, _h1, _h2, _ix, _iz, tuft) => {
      placements++;
      if (cleared && x >= 0 && z >= 0) return false;
      tuft.y = 0;
      tuft.wide = tuft.tall = 1;
      tuft.r = tuft.g = tuft.b = 0.5;
      tuft.flower = 0;
      return true;
    },
    [{ cell: 1, half: 2, refill: 1 }],
  );
  const mesh = scene.children[0];
  patch.update();
  assert.equal(mesh.count, 16);
  const original = contents(mesh);

  // Distant bounds do not trigger a refill
  cleared = true;
  const beforeFar = placements;
  patch.refresh(50, 50, 60, 60);
  patch.update();
  assert.equal(placements, beforeFar);
  assert.equal(mesh.count, 16);

  // Overlapping bounds clear the quadrant
  patch.refresh(0, 0, 2, 2);
  patch.update();
  assert.equal(mesh.count, 12);

  // Restoring the clearing puts back the exact same tufts
  cleared = false;
  patch.refresh(0, 0, 2, 2);
  patch.update();
  assert.equal(mesh.count, 16);
  assert.deepEqual(contents(mesh), original);
});

test('a patch of one ring and a ringed patch carry aReach, so both draw through one tuft program', () => {
  const scene = new THREE.Scene(),
    land = { id: 'land' },
    materials = [];
  const { tuftPatch } = createTuftPatch({
    camera: new THREE.PerspectiveCamera(),
    scene,
    currentSpace: () => land,
    density: () => 42,
    tuftGeometry,
    tuftMaterial: (uCam, uR) => {
      materials.push([uCam, uR]);
      return new THREE.MeshStandardMaterial();
    },
    hash: createHash(7),
  });
  tuftPatch(
    () => land,
    () => 0,
    () => true,
  );
  const [single] = scene.children;
  const reach = single.geometry.attributes.aReach;
  assert.ok(reach && !reach.isInstancedBufferAttribute, 'one ring: aReach is per vertex');
  assert.equal(reach.count, single.geometry.attributes.position.count);
  assert.ok(
    reach.array.every(v => v === 0),
    'all zeros: its tufts fade at the patch radius uR',
  );
  tuftPatch(
    () => land,
    () => 0,
    () => true,
    [
      { cell: 1.3, half: 4, refill: 1 },
      { cell: 2.6, half: 4, refill: 2 },
    ],
  );
  const ringed = scene.children.slice(1);
  assert.equal(ringed.length, 2);
  for (const mesh of ringed) assert.ok(mesh.geometry.attributes.aReach.isInstancedBufferAttribute, 'ringed: aReach is per instance');
  assert.ok(
    materials.every(args => args.length === 2),
    'the material is asked for with the uniforms only',
  );
});
