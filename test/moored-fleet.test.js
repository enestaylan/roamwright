import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createMooredFleet } from '../rendering/ships/moored-fleet.js';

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

test('the vessel nearest to a point is told among those of its own land', async () => {
  const land = new THREE.Group(),
    harbour = new THREE.Group(),
    berths = [
      { x: 10, y: 0, z: 0, k: 1, len: 20 },
      { x: 60, y: 0, z: 0, k: 2 },
    ];
  land.add(harbour);
  const fleet = createMooredFleet({
    kit: { fleetShipParts: PARTS },
    moorings: { moored: new Map([['boat', { spec: SPEC, berths }]]) },
    materials: { wood: new THREE.MeshBasicMaterial(), glass: new THREE.MeshBasicMaterial() },
  });
  await fleet.raise(harbour, () => 0.5);
  assert.deepEqual(fleet.nearest(land, 0, 0), { x: 10, z: 0, len: 20 });
  assert.deepEqual(fleet.nearest(land, 50, 0), { x: 60, z: 0, len: 24 });
  assert.equal(fleet.nearest(land, 200, 0, 100), null);
  assert.equal(fleet.nearest(new THREE.Group(), 0, 0), null);
});
