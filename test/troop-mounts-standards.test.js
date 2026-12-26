import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createHouseKitMaterials, createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { createTroopMounts, TROOP_HORSE_COATS, TROOP_HORSE_PACES, TROOP_MOUNT_KINDS } from '../rendering/people/troop-mounts.js';
import {
  createTroopStandards,
  poleDroppedMatrix,
  poleInFistMatrix,
  STANDARD_BELOW,
  STANDARD_CARRIED,
  STANDARD_CLEAR,
  STANDARD_GRIP_UP,
  STANDARD_LAID_FLAT,
} from '../rendering/people/troop-standards.js';
import { createVehicleTrains } from '../rendering/vehicles/vehicle-train.js';

const flushMicrotasks = async () => {
  for (let i = 0; i < 4; i++) await new Promise(setImmediate);
};

test('poleInFistMatrix keeps pole upright, clamps foot clearance on foot, and skips clamp when mounted', () => {
  const mFoot = new Float32Array(16);
  const holdLow = { x: 2, y: 0.4, z: -3, ax: 0, ay: 1, az: 0, floor: 0 };
  poleInFistMatrix(mFoot, holdLow, 0, false);
  // Clamped butt height: y - gripBelow >= floor + clear -> foot origin = y + below - gripBelow
  const expectedFoot = STANDARD_BELOW - (holdLow.y - holdLow.floor - STANDARD_CLEAR);
  assert.ok(Math.abs(mFoot[13] - (holdLow.y + expectedFoot)) < 1e-5);
  // Flag (+x axis) trails behind yaw = 0 -> (0, 0, -1)
  assert.ok(Math.abs(mFoot[0]) < 1e-5 && Math.abs(mFoot[2] + 1) < 1e-5);

  const mMounted = new Float32Array(16);
  poleInFistMatrix(mMounted, holdLow, Math.PI / 2, true);
  assert.ok(Math.abs(mMounted[13] - (holdLow.y + STANDARD_BELOW - STANDARD_GRIP_UP)) < 1e-5);
  assert.ok(Math.abs(mMounted[0] + 1) < 1e-5 && Math.abs(mMounted[2]) < 1e-5);
});

test('poleDroppedMatrix topples right onto sloped ground and flattens flag folds', () => {
  const slope = (x, z) => 1 + 0.1 * x - 0.05 * z;
  const h = { x: 4, y: 2.8, z: 2 };
  const g = { dir: 0, mounted: false };
  const mMid = new Float32Array(16);
  const mFlat = new Float32Array(16);
  poleDroppedMatrix(mMid, h, g, slope, 0.5);
  poleDroppedMatrix(mFlat, h, g, slope, 1);
  // At full fall, pole's y-axis tilts mostly horizontal and z-axis scale shrinks to STANDARD_LAID_FLAT
  const zLenMid = Math.hypot(mMid[8], mMid[9], mMid[10]);
  const zLenFlat = Math.hypot(mFlat[8], mFlat[9], mFlat[10]);
  assert.ok(zLenFlat < zLenMid);
  assert.ok(Math.abs(zLenFlat - STANDARD_LAID_FLAT) < 1e-5);
  assert.ok(mFlat[4] > 0.9, 'pole topples toward +x when facing +z');
  assert.ok(mFlat[13] >= slope(h.x, h.z), 'butt clears ground surface');
  assert.equal(STANDARD_CARRIED.h, 4.4);
});

test('createTroopStandards builds instanced flags per body and tracks upright and fallen bearers', () => {
  const noise = createNoise(7);
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash: createHash(7) });
  const materials = createHouseKitMaterials();
  const { kitInstanced } = createHouseKitMeshes({ materials });
  let frame = 1;
  const standardsKit = createTroopStandards({
    kitNew: houseKit.kitNew,
    kitAt: houseKit.kitAt,
    kitInstanced,
    propStandard: props.propStandard,
    getFrame: () => frame,
    standardOf: id => (id === 'guard' ? [0x5e1f2a, 0x5f5d58] : null),
  });

  const makeTroop = (body, x) => ({
    spec: { body, n: 6, wide: 3 },
    list: Array.from({ length: 6 }, (_, i) => new CrowdFigure({ ax: x + i, az: 0, yaw: 0.4, dir: 0.4, s: 1, lift: 0 })),
  });
  const group = new THREE.Group();
  const troops = [makeTroop('guard', 0), makeTroop('guard', 10), makeTroop('none', 20)];
  const built = standardsKit.makeStandards(group, troops);
  assert.equal(built.bearers.length, 2);
  assert.ok(built.meshes.length > 0);
  assert.ok(built.bearers[0].g.held, 'bearer gets crowdHold record');

  // Hide second bearer and drop first bearer partially
  built.bearers[1].g.home = -1;
  built.draw({ ground: () => 0.5 });
  assert.equal(built.meshes[0].count, 1);
  assert.equal(built.meshes[0].visible, true);

  built.bearers[0].g.fall = 1;
  frame = 2;
  built.draw({ ground: (x, z) => 0.2 + 0.05 * x + 0.02 * z });
  assert.equal(built.meshes[0].count, 1);
  const droppedY = built.meshes[0].instanceMatrix.array[13];
  assert.ok(Number.isFinite(droppedY) && droppedY < 1.5);
});

test('createTroopMounts casts horse/ox poses, switches LOD skins, lifts seats, tilts lances and turns wagons', async () => {
  assert.equal(TROOP_HORSE_PACES.length, 3);
  assert.equal(TROOP_HORSE_COATS.length, 7);
  assert.ok(TROOP_MOUNT_KINDS.horse && TROOP_MOUNT_KINDS.ox);

  const noise = createNoise(13);
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash: createHash(13) });
  const materials = createHouseKitMaterials();
  const { kitInstanced } = createHouseKitMeshes({ materials });
  const { makeVehicles } = createVehicleTrains({
    kitNew: houseKit.kitNew,
    kitInstanced,
    movingVehicle: props.movingVehicle,
  });

  const camera = { position: { x: 0, z: 0 } };
  const troopMounts = createTroopMounts({ camera, makeVehicles });
  await troopMounts.orderBeasts();

  const group = new THREE.Group();
  const mounts = troopMounts.makeMounts(group, 6, 5);
  const herd = troopMounts.makeHerd(group, 4);
  const wagons = troopMounts.makeWagons(group, 2, mulberry32(99));

  // First draw triggers near-skin warmup; flush microtasks so both far and near skins are ready.
  mounts.begin(0);
  mounts.horse(2, 0, 2, 0, 1.5, 2, 0, 1, 0);
  mounts.end();
  herd.begin(0);
  herd.beast(3, 0, 3, 0, 0.8, 1, new THREE.Color(0x8a6a4a), 1);
  herd.end();
  await flushMicrotasks();
  assert.equal(mounts.ready(), true);

  // Near horses at walk, canter, fallen + lance with vertex colours enabled by default
  mounts.begin(0);
  mounts.horse(0, 0, 5, 0.2, 1.4, 3.2, 0, 1, 0, true);
  const walkRise = mounts.seat.rise;
  mounts.lance(0, 1.2 + walkRise, 5, 0.2, 1.4, true);
  mounts.horse(4, 0, 5, 0.2, 6.8, 12.0, 2, 1.05, 0, true);
  const canterLean = mounts.seat.lean;
  mounts.lance(4, 1.2 + mounts.seat.rise, 5, 0.2, 6.8, true);
  mounts.horse(8, 0, 5, 0.2, 0, 4.0, 3, 1, 1, true);
  assert.equal(mounts.seat.lean, 0);
  mounts.end();
  assert.ok(Number.isFinite(walkRise));
  assert.ok(canterLean > 0, 'galloping horse leans rider forward');

  const lanceMeshes = group.children.filter(m => m.isInstancedMesh && !m.name && m.instanceMatrix.count === 5);
  assert.equal(lanceMeshes.length, 2);
  assert.equal(lanceMeshes[1].count, 2);
  assert.ok(lanceMeshes[0].geometry.attributes.color, 'default lance geometry has vertex color attribute');

  // Oxen and wagons
  herd.begin(0);
  herd.beast(2, 0, 8, 0.5, 1.0, 4.5, new THREE.Color(0x886644), 1, true);
  herd.end();
  wagons.begin();
  wagons.vehicle(-3, 0, 6, 0.4, 15, true);
  wagons.end();
  assert.ok(group.children.some(m => m.name === 'host-cattle' && m.count === 1));
});

test('makeVehicles puts each wheel at its own place on the axle', () => {
  const noise = createNoise(13);
  const shapes = createUnitShapes();
  const houseKit = createHouseKit({ shapes });
  const props = createProps({ houseKit, shapes, vnoise: noise.vnoise, hash: createHash(13) });
  const { kitInstanced } = createHouseKitMeshes({ materials: createHouseKitMaterials() });
  const { makeVehicles } = createVehicleTrains({
    kitNew: houseKit.kitNew,
    kitInstanced,
    movingVehicle: props.movingVehicle,
  });
  for (const kind of ['cart', 'oxWagon']) {
    const group = new THREE.Group();
    const train = makeVehicles(group, 1, kind, mulberry32(7));
    train.begin();
    train.vehicle(0, 0, 0, 0, 0, true);
    train.end();
    const rims = group.children.filter(m => m.isInstancedMesh && m.count > 1);
    assert.ok(rims.length > 0, `${kind}: its wheels are drawn`);
    const at = new Set();
    for (let i = 0; i < rims[0].count; i++) {
      const a = rims[0].instanceMatrix.array;
      at.add(`${a[i * 16 + 12].toFixed(3)},${a[i * 16 + 13].toFixed(3)},${a[i * 16 + 14].toFixed(3)}`);
    }
    assert.equal(at.size, rims[0].count, `${kind}: no two wheels at the same place`);
    // its front to +z: a little way on, what was the top of a wheel has gone forward, on both sides
    train.begin();
    train.vehicle(0, 0, 0, 0, 0.1, true);
    train.end();
    for (let i = 0; i < rims[0].count; i++) {
      const turned = new THREE.Matrix4();
      rims[0].getMatrixAt(i, turned);
      const up = new THREE.Vector3(0, 1, 0).transformDirection(turned);
      assert.ok(up.z > 0.1 && up.z < 0.3, `${kind}: wheel ${i} rolls forward`);
    }
  }
});
