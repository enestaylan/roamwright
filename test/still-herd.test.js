import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { unpackCoat } from '../geometry/animals/coat-breeds.js';
import { STILL_POSES, sideUp, stillWork } from '../rendering/animals/animal-still-cast.js';
import { placeStill, stillHorsesWork } from '../rendering/animals/animal-horse-still.js';
import { createStillHerds } from '../rendering/animals/still-herd.js';
import { atOnce } from '../runtime/frames/in-steps.js';
import { mulberry32 } from '../math/numbers/random.js';

const heights = ({ position }, roll = null) => {
  const p = new THREE.Vector3();
  let low = Infinity,
    high = -Infinity;
  for (let i = 1; i < position.length; i += 3) {
    p.set(position[i - 1], position[i], position[i + 1]);
    if (roll) p.applyMatrix4(roll);
    low = Math.min(low, p.y);
    high = Math.max(high, p.y);
  }
  return [low, high];
};

test('a stock of still horses stands on the ground, grazes with its head down, and lies dead on both sides, in one skin', () => {
  const alive = atOnce(stillWork({ lod: 0 })),
    dead = atOnce(stillWork({ lod: 0, stances: ['fallen'] })),
    up = STILL_POSES.standing.length;
  assert.equal(alive.poses.length, up + STILL_POSES.grazing.length);
  for (const pose of [...alive.poses, ...dead.poses]) assert.equal(pose.position.length, alive.poses[0].position.length);
  assert.deepEqual([...dead.aTag], [...alive.aTag]);
  for (const [k, pose] of alive.poses.entries()) {
    const [low, high] = heights(pose);
    assert.ok(Math.abs(low) < 0.06, `pose ${k} stands on the ground: ${low}`);
    assert.ok(high > 1.4 && high < 2.3, `pose ${k} is ${high} m high`);
  }
  for (const [k, pose] of dead.poses.entries()) {
    const [low, high] = heights(pose, placeStill(new THREE.Matrix4(), [0, 0, 0], 0, sideUp(k)));
    assert.ok(low > -0.35 && high < 1.1, `a dead horse lies on the ground: ${low} to ${high}`);
  }
  assert.equal(new Set(STILL_POSES.fallen.map((_, k) => sideUp(k))).size, 2, 'some on one side, some on the other');
});

const HERDS = {
  material: () => new THREE.MeshStandardMaterial(),
  camera: { position: new THREE.Vector3(0, 2, 0) },
};
async function camp(horses) {
  const jobs = [],
    space = { ticks: [], holding: 0 },
    herd = createStillHerds({
      ...HERDS,
      run: async (job, input) => (jobs.push([job, input.stances.join(), input.lod]), atOnce(stillWork({ ...input, lod: 0 }))),
    })(space),
    parent = new THREE.Group();
  horses(herd);
  await herd.raise(parent);
  assert.equal(space.ticks.length, 1);
  const update = () => space.ticks[0](0);
  return { jobs, parent, space, update };
}
const drawn = parent => {
  const all = [];
  parent.traverse(o => o.isInstancedMesh && o.visible && o.count && all.push(o));
  return all;
};

test('a still herd is drawn from a few poses, a coat to each horse, and stands them where they were put', async () => {
  const R = mulberry32(5),
    coat = [0.3, 0.2, 0.1],
    { jobs, parent, space, update } = await camp(herd => {
      for (let i = 0; i < 40; i++) herd.standing(100 + i * 3, 7, -20, 1, coat, R, i % 3 === 0);
      herd.fallen(120, 7, -30, 0, coat, R);
    });
  update();
  assert.ok(
    jobs.every(([job]) => job === 'still horses'),
    'the pool shapes them',
  );
  const meshes = drawn(parent),
    seen = new Map(),
    coats = new Set(),
    M = new THREE.Matrix4(),
    at = new THREE.Vector3();
  for (const mesh of meshes)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, M);
      at.setFromMatrixPosition(M).applyMatrix4(mesh.matrixWorld);
      seen.set(`${at.x.toFixed(1)},${at.z.toFixed(1)}`, at.y);
      coats.add([0, 1, 2].map(k => mesh.instanceColor.array[i * mesh.instanceColor.itemSize + k]).join());
    }
  assert.equal(seen.size, 41, 'each once, each in its place');
  for (const y of seen.values()) assert.ok(Math.abs(y - 7) < 0.7, `on its ground: ${y}`);
  assert.ok(new Set(meshes.map(m => m.geometry)).size <= 14, 'no more poses than the stock holds');
  assert.ok(coats.size > 30, `coats of their own: ${coats.size}`);
  const eye = HERDS.camera.position,
    from = eye.clone();
  eye.x = 9000;
  space.holding = 1;
  update();
  assert.ok(drawn(parent).length, 'as it was, while whoever holds the place back shows it');
  space.holding = 0;
  update();
  assert.equal(drawn(parent).length, 0, 'not drawn from so far');
  eye.copy(from);
});

test('a herd put down takes as much of the seed as the caster would, so nothing laid after it moves', async () => {
  const cast = mulberry32(9),
    herded = mulberry32(9),
    horses = atOnce(stillHorsesWork(undefined, 0));
  horses.standing(new GB(), 0, 0, 0, 0, [0.3, 0.2, 0.1], cast);
  horses.fallen(new GB(), 0, 0, 0, 0, [0.3, 0.2, 0.1], cast);
  await camp(herd => {
    herd.standing(0, 0, 0, 0, [0.3, 0.2, 0.1], herded);
    herd.fallen(0, 0, 0, 0, [0.3, 0.2, 0.1], herded);
  });
  assert.equal(cast(), herded());
});

test('a plain horse of a herd is one colour all over, where the others take their own marks', async () => {
  const marksOf = async plain => {
    const R = mulberry32(9),
      { parent, update } = await camp(herd => {
        for (let i = 0; i < 24; i++) herd.standing(i * 3, 0, 0, 0, [0.8, 0.79, 0.75], R, false, plain);
      });
    update();
    return drawn(parent).flatMap(mesh =>
      Array.from({ length: mesh.count }, (_, i) => unpackCoat([...mesh.instanceColor.array.subarray(i * 3, i * 3 + 3)])),
    );
  };
  const plain = await marksOf(true),
    own = await marksOf(false);
  assert.equal(plain.length, own.length);
  assert.ok(plain.length > 0 && plain.every(coat => !coat.points && !coat.white && !coat.pale && !coat.mark));
  assert.ok(own.some(coat => coat.points > 0 && coat.mark > 0));
});
