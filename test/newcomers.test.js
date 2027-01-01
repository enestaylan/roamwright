import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { LINKED, createNewcomers } from '../rendering/loading/newcomers.js';

const box = new THREE.BoxGeometry(),
  eye = new THREE.PerspectiveCamera(),
  aMesh = (material = new THREE.MeshBasicMaterial()) => new THREE.Mesh(box, material),
  isSeen = mesh => mesh.layers.test(eye.layers),
  settled = () => new Promise(resolve => setTimeout(resolve, 0));

// A scene that is drawn, and a card that has linked what it is asked for once `finish` is called.
function aScene() {
  const root = new THREE.Scene(),
    old = aMesh(),
    asked = [];
  root.add(old);
  let finish = null;
  const newcomers = createNewcomers({
    root,
    link(those) {
      const meshes = [];
      those.traverse(mesh => meshes.push(mesh));
      asked.push(meshes);
      return new Promise((resolve, reject) => (finish = isWell => (isWell === false ? reject(new Error('lost')) : resolve())));
    },
  });
  return { root, old, asked, newcomers, finish: isWell => (finish(isWell), settled()) };
}

test('what joins with a material of its own is seen once it is linked, and one a frame', async () => {
  const { root, asked, newcomers, finish } = aScene(),
    group = new THREE.Group(),
    [first, second] = [aMesh(), aMesh()],
    alike = aMesh(first.material);
  root.add(group);
  group.add(first, second, alike);
  assert.ok(![first, second, alike].some(isSeen));
  newcomers.step();
  assert.deepEqual(asked, [[first, second]], 'one mesh for each material');
  assert.equal(newcomers.waiting(), 3);
  newcomers.step();
  assert.ok(!isSeen(first), 'not before the card says so');
  await finish();
  newcomers.step();
  assert.ok(isSeen(first) && isSeen(alike) && !isSeen(second));
  newcomers.step();
  assert.ok(isSeen(second));
  assert.equal(newcomers.waiting(), 0);
});

test('what the scene can draw already is seen at once', () => {
  const { root, old, newcomers, asked } = aScene(),
    same = aMesh(old.material),
    ahead = aMesh();
  ahead.userData[LINKED] = true;
  root.add(same, ahead);
  newcomers.step();
  assert.ok(isSeen(same) && isSeen(ahead));
  assert.equal(asked.length, 0);
});

test('a material is another matter on a mesh of many copies', () => {
  const { root, old, newcomers } = aScene(),
    many = new THREE.InstancedMesh(box, old.material, 3);
  root.add(many);
  assert.ok(!isSeen(many));
  assert.equal(newcomers.waiting(), 1);
});

test('layers stay their owner’s to change while a mesh waits', async () => {
  const { root, newcomers, finish } = aScene(),
    mesh = aMesh();
  root.add(mesh);
  mesh.layers.set(3);
  newcomers.step();
  await finish();
  newcomers.step();
  assert.ok(!isSeen(mesh), 'the eye does not see layer 3');
  eye.layers.enable(3);
  assert.ok(isSeen(mesh));
  eye.layers.set(0);
});

test('nobody is kept out by a link that fails, nor by the end of the watch', async () => {
  const { root, newcomers, finish } = aScene(),
    [first, second, third] = [aMesh(), aMesh(), aMesh()];
  root.add(first);
  newcomers.step();
  await finish(false);
  newcomers.step();
  assert.ok(isSeen(first));
  root.add(second);
  newcomers.dispose();
  root.add(third);
  assert.ok(isSeen(second) && isSeen(third));
});

test('an arrival waits for the materials under its own group, including a shared one', async () => {
  const { root, newcomers, finish } = aScene(),
    hillside = new THREE.Group(),
    first = aMesh(),
    shared = aMesh(first.material),
    last = aMesh();
  root.add(first, hillside);
  hillside.add(shared);
  root.add(last);
  let seen = false;
  const ready = newcomers.whenLinked(hillside).then(() => (seen = true)),
    all = newcomers.whenLinked(root);
  newcomers.step();
  await finish();
  assert.equal(seen, false, 'a link alone does not admit a mesh');
  newcomers.step();
  await ready;
  assert.ok(isSeen(shared) && !isSeen(last));
  assert.equal(newcomers.whenLinked(hillside), null);
  newcomers.dispose();
  await all;
  assert.ok(isSeen(last));
});
