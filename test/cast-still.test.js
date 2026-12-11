import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createStillCast } from '../rendering/cast-still.js';
import { createCastManager } from '../motion/cast-manager.js';

// An actor's far body: a 2 m skinned stalk whose upper half is weighted to a bone at 1 m, standing at `x` in its group.
function actorAt(x, gathering = 'muster') {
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
  geometry.deleteAttribute('uv');
  const root = new THREE.Bone(),
    knee = new THREE.Bone();
  knee.position.y = 1;
  root.add(knee);
  const lo = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial()),
    hi = new THREE.SkinnedMesh(new THREE.BufferGeometry(), lo.material),
    group = new THREE.Group();
  lo.add(root);
  lo.bind(new THREE.Skeleton([root, knee]));
  hi.visible = false;
  group.add(lo, hi);
  group.position.set(x, 0, 0);
  return { group, lo, hi, knee, x, y: 0, z: 0, yaw: 0, gathering };
}

const material = new THREE.MeshStandardMaterial(),
  wear = { value: new THREE.Vector4(1, 1, 1, 1) };
const stillCast = scene => createStillCast({ scene, material, gatheringOf: a => a.gathering, wearUniform: wear });

test('gathered far bodies are baked as they stand into one draw, and woken out of it', () => {
  const scene = new THREE.Scene(),
    still = stillCast(scene),
    a = actorAt(10),
    b = actorAt(14);
  b.knee.rotation.z = Math.PI / 2; // b is bent over at the knee as it rests
  for (const actor of [a, b]) assert.equal(still.keep(actor), true);
  assert.equal(still.still(a), true);
  assert.equal(still.still(b), true);
  const gathering = still.gatherings.get('muster'),
    [part] = gathering.parts,
    { mesh } = part,
    geometry = mesh.geometry;
  assert.equal(still.gatherings.size, 1);
  assert.equal(scene.children.filter(o => o.name === 'Still cast').length, 1, 'one draw for the gathering');
  assert.equal(mesh.castShadow, false);
  assert.equal(mesh.visible, true);
  assert.equal(a.lo.visible, false, 'not drawn as itself while stilled');
  assert.equal(a.stillSource, null, 'its own arrays let go once baked');
  assert.equal(geometry.drawRange.count, 2 * a.lo.geometry.index.count);
  // where each stands in the world: a upright 2 m tall at x 10, b folded over toward -x from 1 m at x 14
  const points = geometry.attributes.position.array,
    count = a.lo.geometry.attributes.position.count,
    world = i => new THREE.Vector3().fromArray(points, i * 3).add(mesh.position),
    top = (from, to) => Math.max(...Array.from({ length: to - from }, (_, k) => world(from + k).y));
  assert.ok(Math.abs(top(0, count) - 2) < 1e-5);
  assert.ok(top(count, 2 * count) < 1.2);
  assert.ok(Math.abs(world(0).x - 10) < 0.11 && world(count).x < 14.2);
  assert.ok(
    Array.from(geometry.attributes.color.array.slice(0, count * 3)).every(c => c === 0.5),
    'colours carried over',
  );
  mesh.onBeforeRender();
  assert.deepEqual(wear.value.toArray(), [0, 0, 0, 0], 'drawn clean of the last figure’s wear');
  // woken: its corners fold to one point, and it is drawn as itself
  still.wake(a);
  assert.equal(a.lo.visible, true);
  const corners = geometry.index.array.slice(0, a.lo.geometry.index.count);
  assert.ok(corners.every(c => c === corners[0]));
  assert.equal(mesh.visible, true, 'b is still drawn');
  still.wake(b);
  assert.equal(mesh.visible, false);
  // stilled again where it was baked: shown again, nothing baked anew
  assert.equal(still.still(a), true);
  assert.equal(part.bodies, 2);
  // moved since: its baked body is let go, and with nothing kept to bake it again it is drawn as itself
  still.wake(a);
  a.x = 11;
  assert.equal(still.still(a), false);
  assert.equal(gathering.slots.has(a), false);
  still.drop(b);
  assert.equal(still.gatherings.size, 0, 'a gathering with none left is taken down');
  assert.equal(scene.children.length, 0);
});

test('a gathering’s draw grows as more bodies join it, keeping those it has', () => {
  const scene = new THREE.Scene(),
    still = stillCast(scene),
    cast = Array.from({ length: 5 }, (_, k) => actorAt(k * 2));
  for (const actor of cast) {
    still.keep(actor);
    assert.equal(still.still(actor), true);
  }
  const { mesh } = still.gatherings.get('muster').parts[0],
    count = cast[0].lo.geometry.attributes.position.count;
  assert.ok(mesh.geometry.attributes.position.count >= 5 * count);
  const first = cast[0].lo.geometry.attributes.position.getX(0);
  for (let k = 0; k < 5; k++)
    assert.ok(Math.abs(mesh.geometry.attributes.position.array[k * count * 3] + mesh.position.x - (k * 2 + first)) < 1e-5);
  assert.equal(scene.children.length, 1);
});

test('an actor drawn alone, or whose arrays have gone to the GPU, is never stilled', () => {
  const still = stillCast(new THREE.Scene()),
    alone = actorAt(0, null),
    gone = actorAt(2);
  gone.lo.geometry.attributes.normal.array = null;
  assert.equal(still.keep(alone), false);
  assert.equal(still.keep(gone), false);
  assert.equal(still.still(alone), false);
  assert.equal(still.still(gone), false);
  assert.equal(gone.lo.visible, true);
});

test('the cast manager stills an actor resting far at home, and wakes it near, on the move, or off stage', () => {
  const camera = { position: new THREE.Vector3(0, 1.6, 0) },
    calls = [];
  let actor;
  const cast = createCastManager({
    camera,
    getElapsed: () => 0,
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    resolvePlace: () => ({ x: 0, z: 0 }),
    motion: {
      setAfoot() {},
      takePose() {},
      travel() {},
      poseActor: a => calls.push(['pose', a.id]),
      applyActorLinks() {},
    },
    stage: {
      standIn: () => ({ group: new THREE.Group(), kind: 'human', height: 1.8 }),
      readyWorkerBodies() {},
      warmDefaultPrograms() {},
      orderActor() {},
      buildVisibleActor(a) {
        a.built = true;
        Object.assign(a, actorAt(a.x));
      },
    },
    still: {
      still: a => (calls.push(['still', a.id]), (a.stilled = true)),
      wake: a => (calls.push(['wake', a.id]), (a.stilled = false)),
      drop: a => calls.push(['drop', a.id]),
    },
  });
  cast.buildActors({ guard: { look: {}, home: { at: 'parade', d: [60, 0] } } });
  actor = cast.actors.guard;
  for (let f = 0; f < 6; f++) cast.updateActors(0.016);
  assert.deepEqual(
    calls.filter(c => c[0] !== 'pose'),
    [['still', 'guard']],
    'stilled once it has rested, posed, a few frames',
  );
  assert.equal(calls.filter(c => c[0] === 'pose').length, 3, 'posed three frames first, and no more');
  calls.length = 0;
  camera.position.set(55, 1.6, 0); // close by: wanted as itself
  cast.updateActors(0.016);
  assert.deepEqual(calls, [
    ['wake', 'guard'],
    ['pose', 'guard'],
  ]);
  camera.position.set(0, 1.6, 0);
  for (let f = 0; f < 5; f++) cast.updateActors(0.016);
  assert.equal(actor.stilled, true);
  calls.length = 0;
  actor.move = { going: true };
  cast.updateActors(0.016);
  assert.deepEqual(calls[0], ['wake', 'guard']);
  actor.move = null;
  for (let f = 0; f < 5; f++) cast.updateActors(0.016);
  calls.length = 0;
  actor.active = false;
  cast.updateActors(0.016);
  assert.deepEqual(calls, [['wake', 'guard']]);
});

test('no more than the preset allows are drawn near at once, the nearest, and those beyond are stilled', () => {
  const camera = { position: new THREE.Vector3(0, 1.6, 0) };
  let most = 2;
  const cast = createCastManager({
    camera,
    getElapsed: () => 0,
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    resolvePlace: () => ({ x: 0, z: 0 }),
    sight: { nearMost: () => most },
    motion: { setAfoot() {}, takePose() {}, travel() {}, poseActor() {}, applyActorLinks() {} },
    stage: {
      standIn: () => ({ group: new THREE.Group(), kind: 'human', height: 1.8 }),
      readyWorkerBodies() {},
      warmDefaultPrograms() {},
      orderActor() {},
      buildNearBody() {},
      buildVisibleActor(a) {
        a.built = true;
        Object.assign(a, actorAt(a.x));
        a.nearBuilt = true;
      },
    },
    still: { still: a => (a.stilled = true), wake: a => (a.stilled = false), drop() {} },
  });
  const ring = { a: 3, b: 5, c: 7, d: 9 };
  cast.buildActors(Object.fromEntries(Object.entries(ring).map(([id, x]) => [id, { look: {}, home: { at: 'fire', d: [x, 0] } }])));
  for (let f = 0; f < 6; f++) cast.updateActors(0.016);
  const near = () => Object.keys(ring).filter(id => cast.actors[id].hi.visible);
  assert.deepEqual(near(), ['a', 'b']);
  assert.deepEqual(
    Object.keys(ring).filter(id => cast.actors[id].stilled),
    ['c', 'd'],
  );
  most = Infinity;
  for (let f = 0; f < 2; f++) cast.updateActors(0.016);
  assert.deepEqual(near(), ['a', 'b', 'c', 'd']);
});

test('a draw no body has joined for a while is sealed to its size, and one who joins later starts another', () => {
  const scene = new THREE.Scene(),
    still = createStillCast({ scene, material, gatheringOf: a => a.gathering, wearUniform: wear, sealAfter: 2 }),
    first = actorAt(0),
    late = actorAt(3);
  still.keep(first);
  still.still(first);
  for (let f = 0; f < 3; f++) still.settle();
  const gathering = still.gatherings.get('muster'),
    [part] = gathering.parts,
    count = first.lo.geometry.attributes.position.count;
  assert.equal(part.open, false);
  assert.equal(part.mesh.geometry.attributes.position.count, count, 'cut to the one body it holds');
  assert.ok(part.mesh.geometry.attributes.position.onUploadCallback !== undefined);
  still.wake(first);
  assert.equal(part.mesh.visible, false);
  assert.equal(still.still(first), true, 'shown again from its sealed draw');
  still.keep(late);
  assert.equal(still.still(late), true);
  assert.equal(gathering.parts.length, 2);
  assert.equal(scene.children.length, 2);
  still.drop(first);
  assert.equal(gathering.parts.length, 1, 'the sealed draw went with its last body');
});

test('a stilled actor is out of the scene until it is woken', () => {
  const scene = new THREE.Scene(),
    world = new THREE.Group(),
    still = stillCast(scene),
    a = actorAt(2);
  world.add(a.group);
  still.keep(a);
  assert.equal(still.still(a), true);
  assert.equal(a.group.parent, null, 'its bones are not walked while it rests');
  still.wake(a);
  assert.equal(a.group.parent, world);
  assert.equal(still.still(a), true);
  still.drop(a);
  assert.equal(a.group.parent, world, 'given back to its place when let go');
});
