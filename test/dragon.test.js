import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DRAGON, createDragonFigure, createDragonPose, dragonMeasures, dragonParts, dragonPose, dragonWeight } from '../index.js';
import { dragonWingParts } from '../geometry/dragon-wing.js';
import { C } from '../geometry/primitives.js';

const LOOK = { h: 1.2, c1: 0x9b1c14, c2: 0xd8703a },
  material = new THREE.MeshStandardMaterial();
// An actor as a page hands one to the pose: the figure, where it stands, where it heads and what it is doing.
function flying(form, look = LOOK) {
  const figure = createDragonFigure({ look, form, material });
  return { ...figure, x: 0, y: 80, z: 0, yaw: 0, phase: 0.3, pose: 'fly', fx_: null };
}
// Runs the pose for `frames` frames of a sixtieth of a second; `alt` is the height over the ground, or what gives it per frame.
// Returns each frame's lift.
function run(pose, a, frames, alt) {
  const lifts = [];
  for (let f = 0; f < frames; f++) lifts.push(pose(a, 1 / 60, f / 60, typeof alt === 'function' ? alt(f) : alt));
  return lifts;
}
// The largest bone any vertex of `parts` follows.
const lastBone = parts => {
  let last = 0;
  for (let v = 0; v < parts.skinIndex.length; v++) last = Math.max(last, parts.skinIndex[v]);
  return last;
};

test('a dragon is skinned to the bones its figure builds, and its wings mirror each other', () => {
  const [body, left, right] = dragonParts(LOOK),
    bodyBones = 1 + DRAGON.neck.length + DRAGON.tail.length + 4 * DRAGON.legs.hips.length;
  assert.equal(lastBone(body), bodyBones - 1);
  assert.equal(lastBone(left), 2 + DRAGON.wings.tips.length, 'a wing: a shoulder, an elbow, a wrist and a finger each');
  for (const [name, parts] of [
    ['body', body],
    ['wing', left],
  ]) {
    const vertices = parts.position.length / 3;
    assert.equal(parts.normal.length, parts.position.length, `${name}: a normal and a colour to a position`);
    assert.equal(parts.color.length, parts.position.length);
    assert.equal(parts.skinIndex.length, vertices * 4, `${name}: four bones to a vertex`);
    assert.equal(parts.skinWeight.length, vertices * 4);
    let heaviest = 0;
    for (let v = 0; v < vertices; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += parts.skinWeight[v * 4 + k];
        heaviest = Math.max(heaviest, parts.skinWeight[v * 4 + k]);
      }
      assert.equal(sum, 255, `${name}: vertex ${v}'s weights make a whole bone`);
    }
    assert.equal(heaviest, 255, `${name}: some vertex follows its first bone whole`);
    for (let i = 0; i < parts.position.length; i++) assert.ok(Number.isFinite(parts.position[i]), `${name}: position ${i}`);
  }
  // the wing's skin: a sheet between each two fingers and one to the flank, the web before the arm, and the bones among them
  const skin = ((DRAGON.wings.membrane.along + 1) * (DRAGON.wings.membrane.across + 1) + 6 * 11 + 3 * 11) * 3;
  assert.ok(left.position.length / 3 > skin * 2, 'the fingers, their knuckles and the hems are drawn besides the skin');
  // the skin mirrors exactly; the rods among it are turned about their own axis as Three.js sets them, and need not
  const sheet = (DRAGON.wings.membrane.along + 1) * (DRAGON.wings.membrane.across + 1) * 3;
  for (let i = 0; i < sheet; i += 3) {
    assert.equal(left.position[i], -right.position[i], `wing, x of vertex ${i / 3}: the left wing mirrors the right`);
    assert.equal(left.position[i + 1], right.position[i + 1]);
    assert.equal(left.position[i + 2], right.position[i + 2]);
  }
  assert.equal(left.position.length, right.position.length);
  assert.deepEqual(left.color, right.color);
  assert.deepEqual(left.skinIndex, right.skinIndex);
  assert.deepEqual(left.skinWeight, right.skinWeight);
  assert.notDeepEqual(left.normal, right.normal, "their normals face each wing's own way");
  assert.deepEqual(dragonWingParts(1, C(LOOK.c1), C(LOOK.c2), DRAGON.wings), right);
  // the figure: three skinned meshes on their skeletons, the body first, in the material given, scaled by the look
  const figure = createDragonFigure({ look: LOOK, material, parts: [body, left, right] });
  assert.deepEqual(
    figure.group.children.map(o => [o.type, o.material === material, o.castShadow]),
    [
      ['SkinnedMesh', true, true],
      ['SkinnedMesh', true, true],
      ['SkinnedMesh', true, true],
    ],
  );
  assert.equal(figure.group.scale.x, LOOK.h);
  assert.equal(figure.height, DRAGON.height * LOOK.h);
  assert.equal(figure.neck.length, DRAGON.neck.length);
  assert.equal(figure.tail.length, DRAGON.tail.length);
  assert.equal(figure.fingersL.length, DRAGON.wings.tips.length);
  assert.equal(figure.limbs.length, DRAGON.legs.hips.length);
  assert.ok(figure.limbs.every(L => L.joints.length === 4));
  assert.equal(figure.kind, 'dragon');
  // the hip of the first leg stands where the form says, under the root bone
  assert.deepEqual(
    figure.limbs[0].joints[0].position.toArray(),
    [DRAGON.legs.hips[0][0], DRAGON.legs.hipHeight, DRAGON.legs.hips[0][1]],
    'the first hip stands where the form says',
  );
});

test('what the form measures: the chain of the body, four feet on one level, and the fan of the fingers', () => {
  const m = dragonMeasures();
  assert.deepEqual(m.chain, [
    [7, -13.5],
    [6, -10],
    [5, -6],
    [4, -2.2],
    [0, 0],
    [1, 2.4],
    [2, 5.0],
    [3, 7.4],
  ]);
  assert.deepEqual(dragonWeight(-20, m.chain), [7, 7, 1]);
  assert.deepEqual(dragonWeight(0, m.chain), [4, 0, 0], 'at the root: the bone of the tail gives all to it');
  assert.deepEqual(dragonWeight(0.4, m.chain), [0, 1, 1 - 0.4 / 2.4]);
  assert.deepEqual(dragonWeight(1.2, m.chain), [0, 1, 0.5]);
  assert.deepEqual(dragonWeight(30, m.chain), [3, 3, 1]);
  assert.equal(m.legBone, 8);
  assert.equal(m.headBone, DRAGON.neck.length);
  const drop = ([hip, knee, ankle]) =>
    m.sole + m.legLengths[0] * Math.cos(hip) + m.legLengths[1] * Math.cos(hip + knee) + m.legLengths[2] * Math.cos(hip + knee + ankle);
  assert.ok(
    Math.abs(drop(m.legPose.stand[0]) - drop(m.legPose.stand[1]) * m.hindSize) < 1e-12,
    'the hind legs, the larger, reach as far as the forelegs',
  );
  assert.ok(Math.abs(m.stand - (drop(m.legPose.stand[0]) - DRAGON.legs.hipHeight)) < 1e-12);
  assert.equal(m.fingerFan.length, DRAGON.wings.tips.length);
  assert.equal(m.fingerFan[0], 0);
  assert.ok(
    m.fingerFan[3] < m.fingerFan[2] && m.fingerFan[2] < m.fingerFan[1] && m.fingerFan[1] < 0,
    'the fingers fan back from the leading one',
  );
  // a form of other proportions: longer legs, a wing of three fingers
  const wyrm = {
    ...DRAGON,
    legs: { ...DRAGON.legs, lengths: [1.6, 1.4, 0.8] },
    wings: { ...DRAGON.wings, tips: DRAGON.wings.tips.slice(0, 3) },
  };
  const w = dragonMeasures(wyrm);
  assert.ok(w.stand > m.stand + 0.7, 'it stands higher');
  assert.equal(w.fingerFan.length, 3);
  const [trunk, , wing] = dragonParts(LOOK, wyrm);
  assert.equal(lastBone(wing), 5, 'a wing of three fingers has six bones');
  assert.equal(lastBone(trunk), 23, 'and its body as many bones as before: its legs are the same four');
});

test('the pose: a wingbeat in the air, the legs down and the wings raised on the ground, a stoop folded, a fall that tumbles', () => {
  const pose = createDragonPose(),
    m = dragonMeasures();
  // in the air, level: the shoulders sweep through the beat, and the legs lie tucked back with their toes drawn in
  const a = flying(DRAGON),
    beat = [];
  for (let f = 0; f < 120; f++) {
    pose(a, 1 / 60, f / 60, 70);
    beat.push(a.armL.rotation.z);
  }
  assert.ok(Math.max(...beat) - Math.min(...beat) > 1, 'the shoulders sweep through the beat');
  assert.ok(a.armL.rotation.z === -a.armR.rotation.z, 'the two wings beat together');
  assert.ok(
    a.limbs.every(L => L.joints[0].rotation.x > 0.8),
    'its legs lie tucked back along its belly',
  );
  assert.ok(
    a.limbs.every(L => L.joints[3].rotation.x > 1),
    'their toes drawn in',
  );
  // on the ground: lifted onto its feet, its wings held high over its back and its legs standing
  const grounded = flying(DRAGON);
  grounded.y = m.stand * LOOK.h;
  assert.ok(
    Math.abs(run(pose, grounded, 90, 0.5).at(-1) - (m.stand * LOOK.h - 0.5)) < 1e-9,
    'the lift puts its body a pace under its feet',
  );
  assert.ok(Math.abs(grounded.armL.rotation.z + 1.05) < 0.05, 'its wings held high over its back');
  assert.ok(
    grounded.limbs.every(L => L.joints[3].rotation.x < 0.6),
    'its legs stand',
  );
  // a stoop: falling fast, it folds its wings back along its flanks and noses down
  const stooping = flying(DRAGON);
  for (let f = 0; f < 120; f++) {
    stooping.y -= 0.5; // thirty metres a second down
    run(pose, stooping, 1, 70);
  }
  assert.ok(stooping.dive > 0.9, 'it folds its wings into a stoop');
  assert.ok(stooping.armL.rotation.z > -0.4, 'swept back and down along its flanks');
  assert.ok(stooping.pit > 0.3, 'and noses down');
  // a strike: its wings flare wide and its legs are thrown forward
  const striking = flying(DRAGON);
  striking.pose = 'strike';
  run(pose, striking, 60, 70);
  assert.ok(striking.clawing > 0.99 && striking.armL.rotation.z < -0.85, 'its wings flare wide');
  assert.ok(
    striking.limbs.every(L => L.joints[0].rotation.x < -0.8),
    'and its legs are thrown forward',
  );
  // the pose 'skim' keeps the wing a pace over the water: not lifted onto its feet, legs tucked, the wings spread and stroking shallow
  const skimming = flying(DRAGON);
  skimming.pose = 'skim';
  const lifts = run(pose, skimming, 120, 1),
    stroke = [];
  for (let f = 0; f < 120; f++) {
    pose(skimming, 1 / 60, 2 + f / 60, 1);
    stroke.push(skimming.armL.rotation.z);
  }
  assert.ok(Math.max(...lifts.map(Math.abs)) < 0.3, 'it is not stood up on its feet');
  assert.ok(
    skimming.limbs.every(L => L.joints[0].rotation.x > 0.8),
    'its legs lie tucked',
  );
  assert.ok(Math.max(...stroke) - Math.min(...stroke) < 0.4 && Math.abs(Math.max(...stroke)) < 0.3, 'its wings spread, stroking shallow');
  // carrying something, its forefeet hang down under it and its hind feet stay tucked
  skimming.hosting = {};
  run(pose, skimming, 60, 1);
  assert.ok(
    skimming.limbs.every(L => (L.hind ? L.joints[0].rotation.x > 0.8 : L.joints[0].rotation.x < 0.4)),
    'its forefeet hang down',
  );
  // killed in the air: it rolls over and over as it falls, its wings streaming up, until it lies still
  const dead = flying(DRAGON);
  dead.pose = 'dead';
  dead.jolt = 1;
  run(pose, dead, 60, 70);
  assert.ok(dead.tumble > 2 && dead.limp > 0.9, 'it rolls over and over as it falls');
  assert.equal(dead.jolt, 0, 'the blow that killed it is spent');
  assert.ok(dead.armL.rotation.z < -1, 'its wings stream up');
  // the kit's own pose is one of the kit's own form
  const b = flying(DRAGON),
    c = flying(DRAGON);
  run(dragonPose, b, 30, 70);
  run(createDragonPose(DRAGON), c, 30, 70);
  assert.deepEqual(b.armL.rotation.toArray(), c.armL.rotation.toArray());
  assert.deepEqual(b.tail[3].rotation.toArray(), c.tail[3].rotation.toArray());
  // a dragon of another form is posed by its own form's measures
  const wyrm = { ...DRAGON, legs: { ...DRAGON.legs, lengths: [1.6, 1.4, 0.8] } },
    d = flying(wyrm);
  d.y = 3;
  assert.ok(
    Math.abs(run(createDragonPose(wyrm), d, 90, 0.5).at(-1) - (dragonMeasures(wyrm).stand * LOOK.h - 0.5)) < 1e-9,
    'it stands as high as its legs are long',
  );
});

test('a hornless long snout has a weighted jaw hinge without changing the other form in the same process', () => {
  const base = dragonParts(LOOK);
  const form = { ...DRAGON, head: { ...DRAGON.head, snout: [0.64, 0.48, 1.1, 1.65], fangedJaw: true, horns: false }, backPlates: false };
  const parts = dragonParts(LOOK, form),
    material = new THREE.MeshBasicMaterial();
  const rig = createDragonFigure({ look: LOOK, form, parts, material });
  assert.ok(rig.jaw.isBone);
  assert.equal(lastBone(parts[0]), lastBone(base[0]) + 1);
  assert.deepEqual(dragonParts(LOOK)[0].position, base[0].position);
  assert.notDeepEqual(parts[0].position, base[0].position);
  rig.group.traverse(child => child.geometry?.dispose());
  material.dispose();
});

test('a dragon carries a body in its fore claws: a socket under its belly between the forefeet, along the body', () => {
  const dragon = createDragonFigure({ look: { h: 1 }, material: new THREE.MeshStandardMaterial() });
  dragon.group.updateMatrixWorld(true);
  const at = dragon.carrySocket.getWorldPosition(new THREE.Vector3()),
    along = new THREE.Vector3(0, 1, 0).applyQuaternion(dragon.carrySocket.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(at.y < 0 && at.z > 0, `under the body, towards the forelegs: ${at.toArray().map(v => v.toFixed(2))}`);
  assert.ok(along.z > 0.99, 'lying along it, head towards its head');
});
