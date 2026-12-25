import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createStillCast } from '../rendering/people/cast-still.js';
import { createCastManager } from '../motion/films/cast-manager.js';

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
  assert.deepEqual(
    geometry.groups.map(g => [g.start, g.count]),
    [[0, 2 * a.lo.geometry.index.count]],
    'both shown in one run',
  );
  // woken: its corners leave the draw's runs, and it is drawn as itself
  still.wake(a);
  assert.equal(a.lo.visible, true);
  assert.deepEqual(
    geometry.groups.map(g => [g.start, g.count]),
    [[a.lo.geometry.index.count, a.lo.geometry.index.count]],
  );
  assert.equal(mesh.visible, true, 'b is still drawn');
  still.wake(b);
  assert.equal(mesh.visible, false);
  // stilled again where it was baked: shown again, nothing baked anew
  assert.equal(still.still(a), true);
  assert.equal(part.slots.length, 2);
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
      dropNear(a) {
        a.nearBuilt = false;
        a.hi.visible = false;
      },
      buildVisibleActor(a) {
        a.built = true;
        Object.assign(a, actorAt(a.x));
      },
    },
    still: {
      still: a => (calls.push(['still', a.id]), (a.stillHidden = false), (a.stilled = true)),
      wake: a => (calls.push(['wake', a.id]), (a.stilled = false)),
      hide: a => (calls.push(['hide', a.id]), (a.stillHidden = true)),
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
  // a rider sat still in the saddle rests as one on foot does; one getting up or down does not
  actor.mount = { y: 1.2, H: {} };
  for (let f = 0; f < 5; f++) cast.updateActors(0.016);
  assert.equal(actor.stilled, true, 'a rider at rest is stilled');
  calls.length = 0;
  actor.mounting = { t: 0 };
  cast.updateActors(0.016);
  assert.deepEqual(calls[0], ['wake', 'guard'], 'and woken to mount or dismount');
  actor.mounting = null;
  actor.mount = null;
  for (let f = 0; f < 5; f++) cast.updateActors(0.016);
  calls.length = 0;
  actor.active = false;
  cast.updateActors(0.016);
  assert.deepEqual(calls, [['hide', 'guard']], 'off stage, hidden, its figure kept out of the scene');
  calls.length = 0;
  actor.active = true;
  cast.updateActors(0.016);
  assert.deepEqual(calls, [['still', 'guard']], 'back on stage at rest: stilled anew where it stands');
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
      buildNearBody: a => (a.nearBuilt = true),
      dropNear(a) {
        a.nearBuilt = false;
        a.hi.visible = false;
      },
      buildVisibleActor(a) {
        a.built = true;
        Object.assign(a, actorAt(a.x));
        a.nearBuilt = true;
        a.nearLater = true;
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
  assert.ok(!cast.actors.c.nearBuilt, 'a stilled actor’s near body is let go');
  most = Infinity;
  for (let f = 0; f < 3; f++) cast.updateActors(0.016);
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
  const position = part.mesh.geometry.attributes.position;
  assert.ok(position.onUploadCallback !== undefined);
  still.wake(first);
  assert.equal(part.mesh.visible, true, 'drawn empty, wherever it stands, until it is on the GPU');
  assert.equal(part.mesh.frustumCulled, false);
  assert.deepEqual(
    part.mesh.geometry.groups.map(g => g.count),
    [0],
  );
  for (const attribute of [...Object.values(part.mesh.geometry.attributes), part.mesh.geometry.index])
    attribute.onUploadCallback.call(attribute); // as three does on its first draw
  still.settle();
  assert.equal(part.mesh.visible, false, 'then hidden with none of it shown');
  assert.equal(position.array, null);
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

test('a gathering may be drawn in a material of its own, its tags in whole steps, and a baked body drawn before keeps no copy', () => {
  const scene = new THREE.Scene(),
    crowd = new THREE.MeshLambertMaterial(),
    still = createStillCast({ scene, material, gatheringOf: a => a.gathering, drawMaterial: () => crowd, tagSteps: 16 }),
    a = actorAt(0),
    count = a.lo.geometry.attributes.position.count;
  a.lo.geometry.setAttribute('aTag', new THREE.BufferAttribute(new Float32Array(count).fill(-1.25), 1));
  a.lo.geometry.attributes.aTag.array[0] = 3.6; // a hair strand's tag: drawn as the hair's own
  still.keep(a);
  a.lo.onBeforeRender(); // drawn once as itself
  assert.equal(still.still(a), true);
  const { mesh } = still.gatherings.get('muster').parts[0],
    tags = mesh.geometry.attributes.aTag;
  assert.equal(mesh.material[0], crowd);
  assert.ok(tags.array instanceof Int16Array);
  assert.equal(tags.array[0], 48);
  assert.equal(tags.array[1], -20);
  assert.equal(a.lo.geometry.attributes.position.array, null, 'its far body is on the GPU only');
  assert.ok(a.lo.geometry.boundingSphere, 'its bounds kept');
});

// A lighter body for `actorAt`'s: the same stalk in fewer rows, as the workers hand its arrays over.
function lighterParts() {
  const geometry = new THREE.BoxGeometry(0.2, 2, 0.2, 1, 2, 1).translate(0, 1, 0),
    position = geometry.attributes.position,
    skinIndex = new Uint16Array(position.count * 4),
    skinWeight = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    skinIndex[i * 4] = position.getY(i) > 1.01 ? 1 : 0;
    skinWeight[i * 4] = 1;
  }
  return {
    position: position.array,
    normal: geometry.attributes.normal.array,
    color: new Float32Array(position.count * 3).fill(0.25),
    skinIndex,
    skinWeight,
    index: geometry.index.array,
  };
}

test('a body with a lighter one is baked both ways and shown at the level its distance asks for', () => {
  const scene = new THREE.Scene(),
    level = { value: 1 },
    seen = [],
    still = createStillCast({
      scene,
      material,
      gatheringOf: a => a.gathering,
      levelOf: (actor, previous) => (seen.push(previous), level.value),
    }),
    a = actorAt(10),
    b = actorAt(12),
    light = lighterParts();
  assert.equal(still.keep(a, [null, { parts: light }]), true);
  assert.equal(still.keep(b), true); // b has none: drawn at its far body wherever it stands
  assert.equal(still.still(a), true);
  assert.equal(still.still(b), true);
  const { parts } = still.gatherings.get('muster'),
    far = parts.find(p => !p.light),
    lighter = parts.find(p => p.light),
    farCorners = a.lo.geometry.index.count,
    lightCorners = light.index.length;
  assert.equal(parts.length, 2, 'the far draw and the lighter one');
  assert.ok(lightCorners < farCorners);
  assert.equal(lighter.mesh.geometry.drawRange.count, lightCorners, 'only a has a lighter body');
  assert.equal(far.mesh.geometry.drawRange.count, 2 * farCorners);
  assert.deepEqual(
    lighter.mesh.geometry.groups.map(g => g.count),
    [lightCorners],
    'a far off: its lighter body shown',
  );
  assert.deepEqual(
    far.mesh.geometry.groups.map(g => g.count),
    [farCorners],
    'and only b at its far body',
  );
  assert.ok(
    Array.from(lighter.mesh.geometry.attributes.color.array.slice(0, 3)).every(c => c === 0.25),
    'its own colours',
  );
  // nearer, it is shown at its far body, as a crowd's person is at the medium level
  level.value = 2;
  still.track(a);
  assert.equal(lighter.mesh.visible, false);
  assert.deepEqual(
    far.mesh.geometry.groups.map(g => g.count),
    [2 * farCorners],
  );
  assert.equal(seen.at(-1), 1, 'the level it had is handed back, for the handover’s slack');
  // woken, then let go: both its bodies leave
  still.wake(a);
  assert.deepEqual(
    far.mesh.geometry.groups.map(g => g.count),
    [farCorners],
  );
  still.drop(a);
  assert.equal(still.gatherings.get('muster').parts.length, 1, 'the lighter draw, with no one left in it, is taken down');
  assert.equal(scene.children.filter(o => o.name === 'Still cast').length, 1);
});

test('a frame bakes no longer than it is given, one body at least; the rest are stilled on later frames', () => {
  const scene = new THREE.Scene(),
    still = createStillCast({ scene, material, gatheringOf: a => a.gathering, bakeMs: 0 }),
    actors = [actorAt(10), actorAt(12), actorAt(14)];
  for (const actor of actors) still.keep(actor);
  assert.deepEqual(
    actors.map(a => still.still(a)),
    [true, false, false],
    'the first bakes, the others wait their turn',
  );
  assert.equal(actors[1].lo.visible, true, 'drawn as itself meanwhile');
  still.settle();
  assert.equal(still.still(actors[1]), true);
  assert.equal(still.still(actors[0]), true, 'one already baked is shown again without baking');
  still.settle();
  assert.equal(still.still(actors[2]), true);
});

test('a dynamic bake budget and sealNow seal open gatherings immediately during veiled arrivals', () => {
  let limit = 0,
    sealing = false;
  const scene = new THREE.Scene(),
    still = createStillCast({
      scene,
      material,
      gatheringOf: a => a.gathering,
      bakeMs: () => limit,
      sealNow: () => sealing,
      sealAfter: 90,
    }),
    actors = [actorAt(0), actorAt(2)];
  for (const a of actors) still.keep(a);
  assert.deepEqual(
    actors.map(a => still.still(a)),
    [true, false],
    'tight dynamic budget defers the second body',
  );
  limit = Infinity;
  still.settle();
  assert.equal(still.still(actors[1]), true, 'uncapped dynamic budget bakes remaining bodies in one frame');
  const [part] = still.gatherings.get('muster').parts;
  assert.equal(part.open, true);
  sealing = true;
  still.settle();
  assert.equal(part.open, false, 'sealNow seals open gatherings before reveal');
});

test('a hidden draw in the gatherings’ material is there for the start-up to compile', () => {
  const scene = new THREE.Scene(),
    own = new THREE.MeshLambertMaterial(),
    still = createStillCast({ scene, material, gatheringOf: a => a.gathering, drawMaterial: () => own }),
    mesh = still.warm();
  assert.equal(mesh.material, own);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.parent, scene);
  assert.equal(still.warm(), mesh, 'made once');
});

// A rider's horse for `actorAt`'s body: a skinned slab of its own two bones, on layer 1 as a rider's horse is, its skins
// unindexed (a near and a far), as rendering/animals/animal-horse-figure.js makes them.
function horseFor(actor) {
  const skin = rows => {
    const geometry = new THREE.BoxGeometry(2, 1, 0.6, 1, rows, 1).translate(0, 1, 0).toNonIndexed(),
      position = geometry.attributes.position,
      skinIndex = new Uint16Array(position.count * 4),
      skinWeight = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      skinIndex[i * 4] = position.getX(i) > 0 ? 1 : 0;
      skinWeight[i * 4] = 1;
    }
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(0.75), 3));
    geometry.deleteAttribute('uv');
    return geometry;
  };
  const near = skin(4),
    far = skin(1),
    root = new THREE.Bone(),
    neck = new THREE.Bone();
  neck.position.x = 1;
  root.add(neck);
  const mesh = new THREE.SkinnedMesh(near, new THREE.MeshStandardMaterial());
  mesh.add(root);
  mesh.bind(new THREE.Skeleton([root, neck]));
  mesh.layers.set(1);
  actor.group.add(mesh);
  actor.mount = { y: 1.2, H: { mesh, near, far } };
  return actor.mount.H;
}

test('a rider is baked with its horse, the horse in a draw of its own layers, and the horse’s skins let go once baked', () => {
  const scene = new THREE.Scene(),
    still = stillCast(scene),
    rider = actorAt(10),
    H = horseFor(rider);
  assert.equal(still.keep(rider), true);
  // the horse has been drawn near, never far
  H.mesh.onBeforeRender();
  assert.equal(still.still(rider), true);
  const { parts } = still.gatherings.get('muster'),
    ridden = parts.find(p => p.layers === H.mesh.layers.mask),
    seated = parts.find(p => p.layers === rider.lo.layers.mask);
  assert.equal(parts.length, 2, 'the rider’s draw and its horse’s');
  assert.equal(ridden.mesh.layers.mask, H.mesh.layers.mask);
  assert.deepEqual(
    ridden.mesh.geometry.groups.map(g => g.count),
    [H.far.attributes.position.count],
    'the far skin, unindexed',
  );
  assert.deepEqual(
    seated.mesh.geometry.groups.map(g => g.count),
    [rider.lo.geometry.index.count],
  );
  const points = ridden.mesh.geometry.attributes.position.array,
    xs = Array.from({ length: points.length / 3 }, (_, i) => points[i * 3] + ridden.mesh.position.x).slice(
      0,
      H.far.attributes.position.count,
    );
  assert.ok(Math.min(...xs) > 8.9 && Math.max(...xs) < 11.1, 'where it stands under its rider');
  assert.equal(H.near.attributes.position.array, null, 'its near skin, on the GPU, let go');
  assert.equal(typeof H.far.attributes.position.onUploadCallback, 'function', 'its far skin let go once the GPU takes it');
  assert.equal(H.mesh.parent.parent, null, 'out of the scene with its rider');
  still.wake(rider);
  assert.equal(ridden.mesh.visible, false);
  H.mesh.visible = false; // got down, its horse not drawn: not to be shown baked on it
  assert.equal(still.still(rider), false);
  H.mesh.visible = true;
  assert.equal(still.still(rider), true);
  still.wake(rider);
  still.drop(rider);
  assert.equal(still.gatherings.size, 0, 'both draws taken down with it');
});

test('a rider whose horse’s far skin has gone is drawn as itself', () => {
  const scene = new THREE.Scene(),
    still = stillCast(scene),
    rider = actorAt(10),
    H = horseFor(rider);
  H.far.attributes.normal.array = null;
  assert.equal(still.keep(rider), false);
  assert.equal(still.still(rider), false);
});

test('a stilled actor out of sight is hidden, its figure kept out of the scene, and shown again when it is stilled anew', () => {
  const scene = new THREE.Scene(),
    still = stillCast(scene),
    actor = actorAt(10),
    stage = new THREE.Group();
  stage.add(actor.group);
  still.keep(actor);
  assert.equal(still.still(actor), true);
  const [part] = still.gatherings.get('muster').parts;
  assert.equal(part.mesh.visible, true);
  still.hide(actor);
  assert.equal(part.mesh.visible, false, 'its baked body hidden');
  assert.equal(actor.group.parent, null, 'its figure not put back to be walked');
  assert.equal(actor.stilled, true);
  assert.equal(still.still(actor), true);
  assert.equal(part.mesh.visible, true, 'shown again');
  still.hide(actor);
  actor.x += 1; // moved meanwhile: drawn as itself
  assert.equal(still.still(actor), false);
  assert.equal(actor.stilled, false);
  assert.equal(actor.group.parent, stage, 'back in the scene');
});
