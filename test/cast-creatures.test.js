import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import { createCastKinds } from '../motion/bodies/cast-kinds.js';
import { createCastManager } from '../motion/films/cast-manager.js';
import { createFigurePose } from '../motion/people/figure-pose.js';
import { createCastCreatures } from '../rendering/animals/cast-creatures.js';
import { createCastStage } from '../rendering/films/cast-stage.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const slope = (x, z) => 0.05 * x;

/** A film's cast of the looks given, on a slope, and `play(seconds, each)`, which lets the time pass. */
function filmOf(kinds, looks) {
  const scene = new THREE.Scene(),
    clock = { t: 0 },
    creatures = createCastCreatures({ kinds, ground: slope, material: new THREE.MeshBasicMaterial() }),
    cast = createCastManager({
      kinds,
      camera: new THREE.PerspectiveCamera(),
      getElapsed: () => clock.t,
      resolvePlace: () => ({ x: 0, z: 0 }),
      worldGround: slope,
      hash: createHash(3),
      motion: createFigurePose({ kinds, ground: slope, clock: () => clock.t, creatures: creatures.motions }),
      stage: createCastStage({ scene, kinds, creatures, buildFigure: () => assert.fail('nobody here is a person') }),
    });
  cast.buildActors(Object.fromEntries(Object.entries(looks).map(([id, look], i) => [id, { look, home: { at: 'yard', d: [3 * i, 6] } }])));
  return {
    ...{ cast, creatures, scene },
    play(seconds, each = () => {}) {
      for (let i = 0; i < seconds * 30; i++) {
        clock.t += 1 / 30;
        each(1 / 30);
        cast.updateActors(1 / 30);
      }
      scene.updateMatrixWorld(true);
    },
  };
}
const bone = (actor, name) => actor.rig.bones[name].getWorldPosition(new THREE.Vector3());

test('a new species told by its name alone walks, strikes, flies and dies in a film', async () => {
  const kinds = createKindList();
  defineKind('creature', 'ice wyvern', { title: 'Ice wyvern', like: 'wyvern', told: { hide: { back: 0xa8b4bc } } }, { list: kinds });
  const { cast, creatures, play } = filmOf(kinds, { wyrm: { kind: 'ice wyvern', h: 0.5 } }),
    { wyrm } = cast.actors;
  assert.deepEqual(Object.keys(creatures.motions), [], 'nothing of it is fetched before it is wanted');
  await cast.prepareCast(['wyrm']);
  assert.ok(wyrm.built && wyrm.group.parent && creatures.motions['ice wyvern'].flier);
  play(1);
  const stands = bone(wyrm, 'hips').y - slope(wyrm.x);
  assert.ok(stands > 0.2 * wyrm.height, 'it stands on its legs');
  // it is sent, and turns to face its way: its legs carry it over the ground
  const from = wyrm.z;
  cast.actorMoveTo(wyrm, wyrm.x, wyrm.z + 4, 3);
  play(3.2);
  assert.ok(wyrm.z > from + 3.5 && Math.abs(Math.sin(wyrm.yaw)) < 0.2);
  assert.ok(Math.abs(wyrm.group.position.z - wyrm.z) < 1e-6);
  // in the air its wings are open
  const wing = () => bone(wyrm, 'wingWristL').distanceTo(bone(wyrm, 'chest')),
    folded = wing();
  play(3, () => (wyrm.fixY = slope(wyrm.x) + 9));
  assert.ok(wing() > folded, 'its wings are open in the air');
  wyrm.fixY = null;
  wyrm.pose = 'dead';
  play(3);
  assert.ok(bone(wyrm, 'hips').y - slope(wyrm.x) < 0.7 * stands, 'it lies dead');
});

test('a row names a builder and motions of its own, which are fetched once, when the first of the kind is wanted', async () => {
  const kinds = createKindList(),
    moved = [];
  let fetched = 0;
  const kite = {
    flier: true,
    prepare: async () => null,
    build: look => ({ group: new THREE.Group(), kind: look.kind, height: 0.8 }),
    bearing: a => moved.push(a.id),
  };
  defineKind('creature', 'kite', { title: 'Kite', high: 0.8, cast: async () => (fetched++, kite) }, { list: kinds });
  const { cast, play } = filmOf(kinds, { red: { kind: 'kite' }, blue: { kind: 'kite' } });
  play(0.1); // both are in sight: they are asked for, and until they come nobody is drawn or posed
  assert.equal(moved.length, 0);
  assert.equal(cast.actors.red.built, false);
  await cast.prepareCast(['red', 'blue']);
  play(0.1);
  assert.equal(fetched, 1);
  assert.deepEqual([...new Set(moved)].sort(), ['blue', 'red']);
});

test('one that cannot be fetched leaves the film as it is, and is asked for again later', async t => {
  const kinds = createKindList(),
    said = t.mock.method(console, 'error', () => {});
  let tries = 0;
  defineKind('creature', 'ghost', { title: 'Ghost', cast: () => (tries++, Promise.reject(new Error('offline'))) }, { list: kinds });
  const { cast, play } = filmOf(kinds, { one: { kind: 'ghost' }, other: { kind: 'yak' } });
  await cast.prepareCast(['one', 'other']);
  play(1);
  assert.equal(cast.actors.one.built, false);
  assert.equal(tries, 1, 'not once a frame');
  assert.ok(said.mock.calls.some(({ arguments: [message] }) => message.includes('"yak"')));
});

test('a creature with the body of the engine turns its face to its way unless it flies or swims', () => {
  const kinds = createKindList();
  defineKind('creature', 'river hound', { title: 'River hound', breed: { like: 'hound' } }, { list: kinds });
  defineKind('creature', 'statue', { title: 'Statue', breed: { like: 'hound' }, legged: false }, { list: kinds });
  const kindOf = createCastKinds(kinds);
  assert.deepEqual(
    ['river hound', 'snake', 'crow', 'statue', 'yak'].map(kind => kindOf(kind).legged),
    [true, true, false, false, undefined],
  );
});
