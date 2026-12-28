import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { definePart, jointAt } from '../geometry/builder/assemble.js';
import { ARM_L, BONES, FORE_L, HAND_L, HAND_R, HEAD } from '../geometry/bodies/figure-bones.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { putParts } from '../geometry/people/person-parts.js';
import { createFigurePose, figureActor } from '../motion/people/figure-pose.js';
import { createPerson } from '../rendering/people/person.js';

const { buildBody } = createFigureBuilder({ putParts }),
  LOOK = { person: {}, garb: 'tunic' },
  cornersOn = ({ parts }, bone) => Array.from(parts.index).filter(i => parts.skinIndex[i * 4] === bone).length;
const claw = definePart('claw', { side: ['right'], skin: [0], age: [0], build: [1], long: [0.2] }, (into, own) => {
  claw.told.push(own);
  into.M = own.at;
  into.bone = own.bone;
  into.box(0, 0, 0, 0.05, 0.05, own.long, [0.1, 0.2, 0.3]);
  into.M = null;
  into.bone = 0;
  return { tip: jointAt(own, own.long) };
});
claw.told = [];

test("another's part takes the place of a person's own on its bones, and is told what the person is", () => {
  claw.told.length = 0;
  const plain = buildBody(LOOK, 7, 1),
    built = buildBody({ ...LOOK, skin: 0x3f6fae, age: 1, w: 1.2, parts: { hands: { part: claw, long: 0.3 } } }, 7, 1);
  assert.deepEqual(
    claw.told.map(({ side, age, build, long }) => ({ side, age, build, long })),
    [
      { side: 'right', age: 80, build: 1.2, long: 0.3 },
      { side: 'left', age: 80, build: 1.2, long: 0.3 },
    ],
  );
  assert.ok(claw.told.every(({ skin }) => skin !== 0));
  assert.deepEqual(new Set(claw.told.map(({ bone }) => bone)), new Set([HAND_L, HAND_R]));
  // a box, and nothing left of the hand but what the wrist has of it
  assert.ok(cornersOn(built, HAND_L) >= 36 && cornersOn(built, HAND_L) < cornersOn(plain, HAND_L) / 3);
  assert.ok(built.joints.leftHand.tip);
});

test('one side, none at all, and what stands beside the parts', () => {
  claw.told.length = 0;
  const built = buildBody({ ...LOOK, parts: { leftHand: null, horn: { part: claw, on: 'head.crown' } } }, 7, 1);
  const [less, more] = [cornersOn(built, HAND_L), cornersOn(built, HAND_R)].sort((a, b) => a - b);
  assert.ok(less < more / 3);
  assert.equal(claw.told.length, 1);
  assert.equal(claw.told[0].bone, HEAD);
  assert.throws(() => buildBody({ ...LOOK, parts: { horn: { part: claw } } }, 7, 1), /says no joint to stand on/);
  assert.throws(() => buildBody({ ...LOOK, parts: { tale: {} } }, 7, 1), /"tale" is no part of a person/);
});

test('further shoulders carry the same arms again, on bones of their own', () => {
  const plain = buildBody(LOOK, 7, 1),
    built = buildBody({ ...LOOK, shoulders: [1.43, 1.2] }, 7, 1);
  assert.equal(built.moreArms.from, BONES);
  assert.equal(built.moreArms.at.length, 2);
  for (const [i, bone] of [ARM_L, FORE_L, HAND_L].entries())
    assert.ok(cornersOn(built, BONES + i) > 0 && cornersOn(built, BONES + i) <= cornersOn(plain, bone));
  assert.equal(cornersOn(built, HAND_L), cornersOn(plain, HAND_L));
  assert.throws(() => buildBody({ ...LOOK, shoulders: [1.43, 1.3, 1.2, 1.1] }, 7, 1), /at most 3 pairs/);
});

test('a person walks, holds what is hung on them, and lets everything go', () => {
  const person = createPerson({ age: 60, size: 1.2, shoulders: [1.43, 1.2] }, { detail: 1 }),
    { travels } = person.move('walk'),
    hung = person.hang(new person.group.constructor(), 'rightHand.palm'),
    at = seconds => {
      person.update(seconds);
      person.group.updateMatrixWorld(true);
      return [hung, person.figure.armL, person.figure.moreArms[1][0]].map(one => one.getWorldPosition(new Vector3()));
    },
    [before] = at(0.1),
    [after] = at(0.5);
  assert.ok(travels > 1 && travels < 2);
  const seen = new PerspectiveCamera().layers;
  person.group.traverse(one => assert.ok(seen.test(one.layers), 'a page that knows of no layers sees them'));
  assert.ok(before.distanceTo(after) > 0.05);
  const [first, second] = [person.figure.armR, person.figure.moreArms[0][0]].map(bone => bone.quaternion.x);
  assert.ok(first * second > 0 && Math.abs(second) < Math.abs(first)); // the lower left arm goes with the upper right one
  assert.throws(() => person.hang(hung, 'rightHand.thumb'), /is no joint of this person/);
  person.dispose();
});

test('in a film somebody with four arms does what they are told with the further pair too', () => {
  const { figure, look } = createPerson({ garb: 'tunic', shoulders: [1.43, 1.2] }, { detail: 1 }),
    actor = figureActor(figure, { id: 'ferryman', look, seed: 0.4, phase: 0 });
  Object.assign(actor, { active: true, inScene: true, built: true, def: { look } });
  let seconds = 0;
  const motion = createFigurePose({ clock: () => seconds }),
    // the lower left arm goes with the upper right one, which beckons
    lifted = until => {
      for (; seconds < until; seconds += 1 / 30) motion.poseActor(actor, 0, 1 / 30, seconds);
      actor.group.updateMatrixWorld(true);
      return [figure.armR, figure.moreArms[0][0]].map(bone => bone.quaternion.angleTo(new Quaternion()));
    },
    hanging = lifted(1);
  assert.ok(motion.startAct(actor, 'beckon'));
  const [first, further] = lifted(1.9).map((now, i) => now - hanging[i]);
  assert.ok(first > 0.3 && further > 0.15 && further < first, `${first}, ${further}`);
});

test('one person goes over to a plain body from afar, back when near again, and keeps what they wear on their head', () => {
  const friend = createPerson({ wears: [{ cut: 'tunic', colour: 0x6a4a3a }] }),
    { hi, lo } = friend.figure,
    eye = new Vector3(),
    hat = friend.hang(new Mesh(new BoxGeometry(0.1, 0.1, 0.1)), 'head.crown'),
    seenAt = metres => {
      friend.update(0, eye.set(0, 1.7, metres));
      return { near: hi.layers.mask !== 0, far: lo.visible };
    };
  friend.update(0);
  assert.deepEqual([hi.layers.mask !== 0, lo.visible], [true, false], 'told of no eye, they are seen near by');
  assert.deepEqual(seenAt(30), { near: false, far: true });
  assert.deepEqual(seenAt(25.5), { near: false, far: true }, 'between the two distances nothing changes');
  let shown = true;
  hat.traverseAncestors(one => (shown &&= one.visible));
  assert.ok(shown);
  assert.deepEqual(seenAt(20), { near: true, far: false });
  assert.deepEqual(seenAt(25.5), { near: true, far: false });
  const count = mesh => mesh.geometry?.attributes.position.count ?? 0;
  assert.ok(5 * count(lo) < hi.children.reduce((sum, skin) => sum + count(skin), count(hi)));
  friend.dispose();
});
