import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createHash } from '../math/numbers/random.js';
import { createSwarm } from '../rendering/animals/flier-swarm.js';
import { beastHeadWork, layStillBeast, stillBeastWork } from '../rendering/animals/still-beast.js';
import { atOnce } from '../runtime/frames/in-steps.js';

const RAT = { breed: 'rat', h: 1, c1: 0x5c4c3f, c2: 0x3a3029 },
  boxOf = geometry => (geometry.computeBoundingBox(), geometry.boundingBox);

test('a still rat stands on the ground at the size asked for, light enough to be drawn by the hundred', () => {
  const rat = atOnce(stillBeastWork({ look: RAT, size: 0.052 })),
    { min, max } = boxOf(rat);
  assert.ok(Math.abs(min.y) < 0.006, `its feet are on y = 0: ${min.y}`);
  assert.ok(max.y > 0.05 && max.y < 0.12, `${max.y} m high`);
  assert.ok(max.z - min.z > 0.25 && max.z - min.z < 0.48, `${max.z - min.z} m from nose to the tail's tip`);
  assert.ok((rat.index ?? rat.attributes.position).count / 3 < 1400);
});

test('a dead one hangs limp: its nose is lower than that of one that stands', () => {
  const [up, dead] = ['idle', 'dead'].map(pose => {
    const { position } = atOnce(stillBeastWork({ look: RAT, size: 0.052, pose, settle: 5 })).attributes;
    let nose = 0;
    for (let i = 1; i < position.count; i++) if (position.getZ(i) > position.getZ(nose)) nose = i;
    return position.getY(nose);
  });
  assert.ok(dead < up - 0.004, `${dead} m against ${up}`);
});

test('a severed head is as long as asked, looks along +z, and its cut is closed', () => {
  const head = atOnce(beastHeadWork({ look: { breed: 'bear', h: 1, c1: 0xd9d4c6, c2: 0xa59f90 }, long: 0.8, detail: 1 })),
    { min, max } = boxOf(head),
    { position, normal } = head.attributes;
  assert.ok(max.z > 0.5 && max.z <= 0.81, `its nose is ${max.z} m before the cut`);
  assert.ok(min.z > -0.35, 'nothing of the shoulders is left');
  assert.ok(Math.abs(min.x + max.x) < 0.1, 'it is the same on both sides');
  // rays from inside the head back along the neck all meet the cut
  const mesh = new THREE.Mesh(head, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
    ray = new THREE.Raycaster();
  for (const [x, y] of [
    [0, 0],
    [0.08, 0.04],
    [-0.08, 0.04],
    [0, -0.08],
  ]) {
    ray.set(new THREE.Vector3(x, y, 0.12), new THREE.Vector3(0, 0, -1));
    assert.ok(ray.intersectObject(mesh).length > 0, `closed behind (${x}, ${y})`);
  }
  for (let i = 0; i < position.count * 3; i++) assert.ok(Number.isFinite(position.array[i]) && Number.isFinite(normal.array[i]));
});

test('a beast laid in a builder keeps the colours of its coat and goes where the builder is turned', () => {
  const beast = new THREE.BoxGeometry(1, 1, 1),
    n = beast.attributes.position.count;
  beast.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: n * 3 }, (_, i) => (i % 3) / 4),
      3,
    ),
  );
  const builder = new GB();
  builder.M = new THREE.Matrix4().makeTranslation(10, 0, 0);
  layStillBeast(builder, beast, new THREE.Matrix4().makeTranslation(0, 2, 0));
  assert.deepEqual(builder.M.elements[12], 10, 'the frame is given back');
  const laid = builder.build(),
    { min, max } = boxOf(laid);
  assert.deepEqual([min.x, max.x, min.y, max.y], [9.5, 10.5, 1.5, 2.5]);
  assert.ok(Math.abs(laid.attributes.color.getZ(0) - 0.5) < 0.01);
});

test('a crawl with a stride draws every creature once, in the moment of the stride it is at', () => {
  const frames = Array.from({ length: 3 }, () => new THREE.BoxGeometry()),
    camera = new THREE.PerspectiveCamera(),
    { mesh, update } = createSwarm({
      manner: 'crawl',
      run: { levels: [frames, frames], stride: 0.5 },
      camera,
      levels: [
        { from: 0, shadow: true },
        { from: 3, shadow: false },
      ],
      material: new THREE.MeshBasicMaterial(),
      count: 60,
      pace: 1,
      hash: createHash(4),
    }),
    counts = () => mesh.children.map(one => one.count);
  update(1, 0, 0, 5, () => 0);
  const first = counts();
  assert.equal(
    first.reduce((a, b) => a + b),
    60,
  );
  assert.ok(first.slice(0, 3).some(Boolean) && first.slice(3).some(Boolean), 'near ones and far ones');
  assert.deepEqual(
    mesh.children.map(one => one.castShadow),
    [true, true, true, false, false, false],
  );
  update(1.2, 0, 0, 5, () => 0);
  assert.notDeepEqual(counts(), first, 'their legs have moved on');
});
