import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createMooredFleet } from '../rendering/moored-fleet.js';

const PARTS = () => ({
  wood: { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint32Array([0, 1, 2]) },
  rope: null,
  furl: null,
  glass: null,
});
const SPEC = { hull: 0x808080, deckTone: 0x808080, sail: null };

test('a moored fleet releases its parent meshes and ignores completion after release', async () => {
  const parent = new THREE.Group();
  const fleet = createMooredFleet({
    kit: { fleetShipParts: PARTS },
    moorings: { moored: new Map([['boat', { spec: SPEC, berths: [{}] }]]) },
    materials: { wood: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial() },
  });
  await fleet.raise(parent, () => 0.5);
  assert.ok(parent.children.length > 0);
  const meshes = [...parent.children];
  fleet.release(parent);
  assert.equal(parent.children.length, 0);
  for (const mesh of meshes) assert.equal(mesh.parent, null);

  const answers = [];
  const later = createMooredFleet({
    kit: { fleetShipParts: PARTS },
    moorings: { moored: new Map([['boat', { spec: SPEC, berths: [{}] }]]) },
    materials: { wood: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial() },
    runOrHere: () => new Promise(resolve => answers.push(resolve)),
  });
  const raising = later.raise(parent, () => 0.5);
  later.release(parent);
  for (const answer of answers) answer(PARTS());
  await raising;
  assert.equal(parent.children.length, 0);
});
