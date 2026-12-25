import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MIX_SLOTS } from '../motion/pose-mix.js';
import { bakeStrideFrames, createFrameBeasts, posedSkinGeometry } from '../index.js';

// A two-bone stalk: a box from the ground to 2 m, its upper half weighted to a bone that bends at 1 m.
function stalk() {
  const geometry = new THREE.BoxGeometry(0.2, 2, 0.2, 1, 4, 1).translate(0, 1, 0),
    position = geometry.attributes.position,
    index = new Uint16Array(position.count * 4),
    weight = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    index[i * 4] = position.getY(i) > 1.01 ? 1 : 0;
    weight[i * 4] = 1;
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(0.5), 3));
  const root = new THREE.Bone(),
    knee = new THREE.Bone();
  knee.position.y = 1;
  root.add(knee);
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.add(root);
  mesh.bind(new THREE.Skeleton([root, knee]));
  return { mesh, knee };
}

const top = geometry => {
  geometry.computeBoundingBox();
  return geometry.boundingBox;
};

test('a skinned mesh bakes to where its bones leave it, sharing its other attributes', () => {
  const { mesh, knee } = stalk();
  const rest = posedSkinGeometry(mesh);
  assert.ok(Math.abs(top(rest).max.y - 2) < 1e-5, 'unbent it stands 2 m tall');
  knee.rotation.z = Math.PI / 2;
  mesh.updateMatrixWorld(true);
  const bent = posedSkinGeometry(mesh);
  assert.ok(top(bent).max.y < 1.2, 'bent at the knee its top half lies over');
  assert.ok(top(bent).min.x < -0.9, 'toward -x');
  assert.equal(bent.attributes.color, mesh.geometry.attributes.color, 'colours are shared, not copied');
  assert.equal(bent.attributes.skinIndex, undefined);
  const normal = new THREE.Vector3().fromBufferAttribute(bent.attributes.normal, 0);
  assert.ok(Math.abs(normal.length() - 1) < 1e-5);
});

test('a stride bakes to a stance and its moments, a frame given back after each', async () => {
  const { mesh, knee } = stalk();
  let breaths = 0;
  const frames = await bakeStrideFrames({
    mesh,
    root: mesh,
    moments: 4,
    breathe: async () => breaths++,
    pose: (phase, moving) => (knee.rotation.z = moving ? (Math.PI / 2) * Math.sin(phase * Math.PI * 2) : 0),
  });
  assert.equal(frames.walk.length, 4);
  assert.equal(breaths, 5);
  assert.ok(Math.abs(top(frames.stand).max.y - 2) < 1e-5);
  assert.ok(top(frames.walk[1]).max.y < 1.2);
});

test('frame beasts draw each beast at its level and moment, as instances', async () => {
  const { mesh, knee } = stalk();
  const near = await bakeStrideFrames({ mesh, root: mesh, moments: 4, pose: (phase, moving) => (knee.rotation.z = moving ? phase : 0) });
  const camera = { position: { x: 0, z: 0 } },
    makeBeasts = createFrameBeasts({
      camera,
      material: () => new THREE.MeshStandardMaterial(),
      levels: [
        { ...near, stride: 2 },
        { ...near, stride: 2, from: 100 },
      ],
    }),
    group = new THREE.Group(),
    beasts = makeBeasts(group, 3);
  await Promise.resolve();
  assert.ok(beasts.ready());
  const tint = new THREE.Color(1, 1, 1);
  beasts.begin(0);
  beasts.beast(0, 0, 10, 0, 0, 0, tint, 1, true);
  beasts.beast(0, 0, 200, 0, 3, 1, tint, 1, true);
  beasts.beast(0, 0, 20, 0, 3, 1, tint, 1, false);
  beasts.end();
  const shown = group.children.filter(child => child.visible);
  assert.equal(group.children.length, 2, 'one draw a level');
  assert.deepEqual(shown.map(child => child.count).sort(), [1, 2], 'the near one standing and the one that walks by it, and the far one');
  const close = shown.find(child => child.count === 2);
  assert.ok(close.castShadow, 'one of them throws a shadow');
  assert.ok(close.mixes.array[0] >= 0 && close.mixes.array[MIX_SLOTS] < 0, 'and the other does not');
  // a third of a second at a walk: every frame shows its own moment
  const seen = new Set();
  for (let i = 1; i <= 20; i++) {
    beasts.begin(i / 60);
    beasts.beast(0, 0, 10, 0, 1, i / 60, tint, 1, true, 7);
    beasts.end();
    seen.add(close.mixes.array.slice(0, MIX_SLOTS).join());
  }
  assert.equal(seen.size, 20);
});

test('frame beasts take a material of their own at a level, and every level is warmed', async () => {
  const { mesh, knee } = stalk();
  const frames = await bakeStrideFrames({ mesh, root: mesh, moments: 2, pose: (phase, moving) => (knee.rotation.z = moving ? phase : 0) });
  const nearMat = new THREE.MeshStandardMaterial(),
    farMat = new THREE.MeshLambertMaterial(),
    warmed = [],
    makeBeasts = createFrameBeasts({
      camera: { position: { x: 0, z: 0 } },
      material: () => nearMat,
      warmShaders: m => {
        warmed.push(m.material.type);
        return Promise.resolve();
      },
      levels: [
        { ...frames, stride: 2 },
        { ...frames, stride: 2, from: 100, material: farMat },
        { ...frames, stride: 2, from: 220, material: farMat },
      ],
    }),
    group = new THREE.Group(),
    beasts = makeBeasts(group, 2);
  await Promise.resolve();
  assert.ok(beasts.ready());
  assert.deepEqual(warmed.sort(), ['MeshLambertMaterial', 'MeshLambertMaterial', 'MeshStandardMaterial']);
  const tint = new THREE.Color(1, 1, 1);
  beasts.begin(0);
  beasts.beast(0, 0, 10, 0, 0, 0, tint, 1, true);
  beasts.beast(0, 0, 260, 0, 0, 0, tint, 1, false);
  beasts.end();
  const shown = group.children.filter(child => child.visible);
  assert.equal(shown.length, 2);
  const nearMesh = shown.find(m => m.castShadow),
    farMesh = shown.find(m => !m.castShadow);
  assert.equal(nearMesh.material.type, 'MeshStandardMaterial');
  assert.equal(farMesh.material.type, 'MeshLambertMaterial');
  assert.ok(nearMesh.customDepthMaterial && farMesh.customDistanceMaterial, 'the shadows read the same mix');
});
