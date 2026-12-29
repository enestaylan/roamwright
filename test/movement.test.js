// Movements had alone: any skeleton walks, falls, reaches and makes a gesture by the code the crowd's people move by, and a world adds its own.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { jointsOf, skeletonOf } from '../geometry/bodies/skeleton.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { foot } from '../geometry/people/foot-part.js';
import { leg } from '../geometry/people/leg-part.js';
import { CROWD_POSE_WIDTH } from '../geometry/people/crowd-own.js';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { createCrowdPoser, crowdMotion } from '../motion/crowds/crowd-pose.js';
import { MOODS, MOVEMENTS, createMovement } from '../motion/people/movement.js';
import { crowdRig } from '../rendering/people/crowd-rig.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { LOOK, people, pipeline } from './figure-stage.js';

const SKELETONS = {
  person: skeletonOf(),
  child: skeletonOf({ high: 1 }),
  giant: skeletonOf({ high: 4 }),
  longArmed: skeletonOf({ high: 2.2, arm: 1.4, leg: 0.8 }),
  fourArmed: skeletonOf({ high: 1.9, shoulders: [1.43, 1.2] }),
  mirrored: skeletonOf({ mirrored: true }),
};

// Bones of three.js for a skeleton, by its names.
function bonesOf(skeleton) {
  const bones = {};
  for (const { name, on, at } of jointsOf(skeleton)) {
    bones[name] = new THREE.Bone();
    bones[name].position.set(...at);
    if (on) bones[on].add(bones[name]);
  }
  return bones;
}
const placeOf = (bone, at = [0, 0, 0]) => bone.localToWorld(new THREE.Vector3(...at));
const angles = ({ root, chest, head, arms, legs }) =>
  [root, chest, head, ...arms.flatMap(a => [a.upper, a.fore, a.hand]), ...legs.flatMap(l => [l.thigh, l.shin, l.foot])]
    .flatMap(({ rotation: { x, y, z } }) => [x, y, z])
    .concat(root.position.x, root.position.y, root.position.z);

test('every movement of the engine poses every skeleton, the same at the same second', () => {
  const how = { reach: { to: [0.3, 1.1, 0.4] } };
  for (const [who, skeleton] of Object.entries(SKELETONS))
    for (const name of [...Object.keys(MOVEMENTS), 'bow', 'throw', 'cheer']) {
      const movement = createMovement(name, { skeleton, seed: 0.3, ...how[name] }),
        seen = [0, 0.4, 1.3, 7].map(t => (movement.pose(t), angles(movement.body)));
      assert.ok(seen.flat().every(Number.isFinite), `${who}: ${name}`);
      movement.pose(1.3);
      assert.deepEqual(angles(movement.body), seen[2], `${who}: ${name} is wound back`);
    }
});

test('a walker keeps its standing foot where it is on the ground, whatever the length of its legs, load and mood', () => {
  for (const [who, skeleton] of Object.entries(SKELETONS))
    for (const how of [{}, { weight: 1 }, { mood: 'glad', pace: 1.2 }, { mood: 'sad' }]) {
      const bones = bonesOf(skeleton),
        walk = createMovement('walk', { skeleton, bones, ...how }),
        { size, legs, rig } = walk.body;
      let slid = 0,
        lowest = Infinity;
      const stood = [null, null]; // where each foot's ball was set down, until it lifts
      for (let t = 0; t < 4; t += 1 / 60) {
        walk.pose(t);
        bones.root.updateMatrixWorld(true);
        legs.forEach(({ foot: bone, long }, i) => {
          const ball = placeOf(bone, [0, -long[2], rig.ballOffset]);
          lowest = Math.min(lowest, ball.y / size);
          if (ball.y > 0.0015 * size) stood[i] = null;
          else {
            const at = ball.z + walk.travels * t;
            slid = Math.max(slid, Math.abs(at - (stood[i] ??= at)) / size);
          }
        });
      }
      assert.ok(slid < 0.012, `${who}: a standing foot slides ${slid.toFixed(3)} m`);
      assert.ok(lowest > -0.006, `${who}: a sole goes ${lowest.toFixed(3)} m into the ground`);
    }
});

test('longer legs walk faster and step slower; a load slows them and a mood shows', () => {
  const goes = (skeleton, how) => createMovement('walk', { skeleton, ...how }).travels;
  assert.ok(goes(SKELETONS.child) < goes(SKELETONS.person) && goes(SKELETONS.person) < goes(SKELETONS.giant));
  assert.ok(goes(SKELETONS.giant) / 4 < goes(SKELETONS.child), 'but not by as much as they are longer');
  assert.ok(goes(SKELETONS.person, { weight: 1 }) < goes(SKELETONS.person));
  assert.ok(goes(SKELETONS.person, { mood: 'sad' }) < goes(SKELETONS.person, { mood: 'glad' }));
  const head = mood => {
    const { pose, body } = createMovement('walk', { mood });
    pose(1);
    return body.head.rotation.x + body.chest.rotation.x;
  };
  assert.ok(head('sad') > head('proud') + 0.1, 'the sad hang their heads');
  assert.throws(() => createMovement('walk', { mood: 'gladd' }), /Did you mean "glad"/);
  assert.ok(Object.keys(MOODS).length >= 5);
});

test('a hand comes to the place it is told, the palm and not the wrist, the back and the knees going with it', () => {
  for (const [who, skeleton] of Object.entries(SKELETONS))
    for (const [x, y, z] of [
      [0.25, 1.2, 0.45],
      [-0.3, 1.5, 0.35],
      [0.25, 0.75, 0.4],
    ]) {
      const bones = bonesOf(skeleton),
        size = createMovement('stand', { skeleton }).body.size,
        to = [x * size, y * size, z * size],
        reach = createMovement('reach', { skeleton, bones, to });
      reach.pose(reach.seconds);
      bones.root.updateMatrixWorld(true);
      const near = Math.min(
        ...reach.body.arms.map(({ hand, long }) => placeOf(hand, [0, -long[2], 0]).distanceTo(new THREE.Vector3(...to))),
      );
      assert.ok(near < 0.03 * size, `${who}: ${near.toFixed(3)} m off ${[x, y, z]}`);
    }
  assert.throws(() => createMovement('reach'), /told where/);
});

test('who sits, kneels or lies is on the ground and not in it; the taller fall for longer', () => {
  for (const skeleton of [SKELETONS.person, SKELETONS.giant])
    for (const name of ['sit', 'ground', 'kneel', 'fall']) {
      const bones = bonesOf(skeleton),
        { pose, body } = createMovement(name, { skeleton, bones, seed: 0.2 });
      pose(9);
      bones.root.updateMatrixWorld(true);
      for (const { shin, foot: ankle } of body.legs)
        for (const bone of [shin, ankle])
          assert.ok(placeOf(bone).y > 0.045 * body.size, `${name}: ${(placeOf(bone).y / body.size).toFixed(3)} m`);
    }
  assert.ok(createMovement('fall', { skeleton: SKELETONS.giant }).seconds > 1.3 * createMovement('fall').seconds);
});

test('a gesture is the same turned about for a skeleton that is mirrored, and a further pair of arms follows the first', () => {
  const [one, other] = [SKELETONS.person, SKELETONS.mirrored].map(skeleton => createMovement('beckon', { skeleton }));
  one.pose(0.8);
  other.pose(0.8);
  assert.ok(Math.abs(one.body.right.upper.rotation.x - other.body.right.upper.rotation.x) < 0.05);
  assert.ok(Math.sign(one.body.right.at[0]) !== Math.sign(other.body.right.at[0]));
  const { pose, body, seconds } = createMovement('cheer', { skeleton: SKELETONS.fourArmed }),
    raised = arm => Math.abs(body.arms[arm].upper.rotation.x);
  let [first, later] = [0, 0];
  for (let t = 0; t < seconds; t += 1 / 60) {
    pose(t);
    if (!first && raised(1) > 1) first = t;
    if (!later && raised(3) > 1) later = t;
  }
  assert.ok(first > 0 && later > first + 0.05, `at ${first} and ${later} s`);
});

test('a movement of a world’s own is had alone, by somebody in a crowd and by a film’s actor', () => {
  const list = createKindList();
  defineKind(
    'movement',
    'hail',
    {
      title: 'Hail',
      act: [
        1.8,
        'right',
        [
          [0.3, { ra: -2.4 }],
          [0.7, { ra: -2.2 }],
        ],
      ],
    },
    { list },
  );
  defineKind(
    'movement',
    'armsOut',
    { title: 'Arms out', pose: ({ arms }, { reach }) => arms.forEach(a => (a.upper.rotation.z = a.side * reach)) },
    { list },
  );
  assert.throws(() => createMovement('hale', { list }), /Did you mean/);
  const hail = createMovement('hail', { list });
  hail.pose(0.9);
  assert.ok(hail.body.right.upper.rotation.x < -2);
  const out = createMovement('armsOut', { list, reach: 1.2 });
  out.pose(1);
  assert.equal(out.body.left.upper.rotation.z, -1.2);

  // a crowd's figure, whose focus is that movement
  const { garb } = LOOK,
    figure = people()({ garb }, { x: 0, z: 0 }),
    rig = crowdRig(figure),
    row = new Float32Array(CROWD_POSE_WIDTH * 4),
    variant = { head: figure.head, lidA: 0, cloak: null, rig, clear: 0 },
    asked = kinds => {
      createCrowdPoser({ kinds })(
        new CrowdFigure({ ph: 1, s: 1, stride: 1.2 }),
        variant,
        0,
        Object.assign(crowdMotion(), { t: 3, focus: 'armsOut', kind: 'city' }),
        row,
      );
      return rig.body.left.upper.rotation.z;
    };
  assert.equal(asked(list), -1);
  assert.notEqual(asked(createKindList()), -1, 'told to one world alone');

  const { motion } = pipeline({ kinds: list }),
    actor = people()(LOOK, { x: 0, z: 0 });
  assert.ok(motion.startAct(actor, 'hail'));
  assert.ok(!motion.startAct(actor, 'hale'));
});

test('a leg by itself ends where its foot begins, straight and bent, a right and a left one, near and far', () => {
  for (const own of [{}, { side: 'left', bend: 1 }, { size: 1.6, detail: 1 }, { build: 1.4, long: [0.6, 0.5], detail: 2 }]) {
    const into = new GeometryBuilder(),
      { long, bend, ...both } = own,
      { knee, ankle } = leg(into, own),
      from = into.count,
      { sole } = foot(into, { ...both, at: ankle.at, fits: ankle }),
      at = new THREE.Vector3().setFromMatrixPosition(sole.at),
      size = own.size ?? 1,
      [upper, lower] = long ?? [0.46, 0.389];
    assert.ok(from > 0 && into.count > from);
    assert.equal(new THREE.Vector3().setFromMatrixPosition(knee.at).z.toFixed(6), (upper * size).toFixed(6));
    // the sole lies the ankle's height under the shin's end, along the shin
    assert.ok(Math.abs(at.distanceTo(new THREE.Vector3().setFromMatrixPosition(knee.at)) - (lower + 0.083) * size) < 0.03 * size);
    assert.ok(bend ? at.y < -0.3 : Math.abs(at.y) < 0.02, 'the knee bends back');
  }
});

test('who stands at their ease rests further over onto the one leg, as far as they are told', () => {
  const lean = rests => {
    const { pose, body } = createMovement('stand', { skeleton: SKELETONS.person, seed: 3, rests });
    let most = 0;
    for (let t = 0; t < 40; t += 0.5) {
      pose(t);
      most = Math.max(most, Math.abs(body.root.rotation.z));
    }
    return most;
  };
  assert.ok(lean() > 0.01);
  assert.ok(Math.abs(lean(1.5) / lean() - 1.5) < 0.05, `${lean(1.5)} beside ${lean()}`);
});
