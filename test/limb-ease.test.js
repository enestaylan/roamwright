// Limbs that ease from where they are when a pose, a grip or a link would put them somewhere else at once.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { LIMB_EASE, createLimbEase } from '../motion/bodies/limb-ease.js';

const DT = 1 / 60;

/** A figure of bare joints on a camera's stage; `frames` poses it by `pose(actor, i)`, has `guide` turn it
 *  further, and gives the most an arm turned in one. */
function stage(options = {}) {
  const camera = new THREE.PerspectiveCamera(),
    limbs = createLimbEase({ camera, ...options }),
    actor = { group: new THREE.Group(), link: null };
  for (const joint of ['armL', 'foreL', 'armR', 'legL', 'head']) actor.group.add((actor[joint] = new THREE.Object3D()));
  const frames = (count, pose, dt = DT, guide = null) => {
    const turns = [];
    for (let i = 0; i < count; i++) {
      const last = actor.armL.quaternion.clone();
      limbs.begin(dt);
      pose(actor, i);
      limbs.posed(actor);
      guide?.(actor, i);
      limbs.ease(actor, dt);
      turns.push(last.angleTo(actor.armL.quaternion));
    }
    return turns;
  };
  return { actor, camera, frames, limbs };
}
const armAt =
  (x, y = 0) =>
  actor =>
    actor.armL.rotation.set(x, y, 0);

test('an arm put elsewhere at once comes there by degrees, and is then the pose’s own to the last bit', () => {
  const { actor, frames } = stage();
  frames(5, armAt(0.2));
  const turns = frames(60, armAt(-2, 0.4));
  assert.ok(turns[0] < 0.1, `it sets off by ${turns[0]} rad`);
  assert.ok(Math.max(...turns) < 0.25, `an arm turned ${Math.max(...turns)} rad in one frame`);
  assert.deepEqual(actor.armL.rotation.toArray().slice(0, 3), [-2, 0.4, 0]);
});

test('a pose that goes on from the joint’s angles never sees the ease', () => {
  const { actor, frames } = stage();
  frames(5, armAt(0));
  const read = [];
  frames(20, (a, i) => {
    if (i) read.push(a.armL.rotation.x);
    a.armL.rotation.x = i ? a.armL.rotation.x + 0.01 : 2;
  });
  read.forEach((x, i) => assert.ok(Math.abs(x - 2 - i * 0.01) < 1e-9, `${x} in frame ${i}`));
  assert.ok(actor.armL.rotation.x < 2.19 + 1e-9);
});

test('what guides a hand after its pose leaves nothing in the joints for the next pose', () => {
  const { actor, frames } = stage(),
    elbow = a => (a.foreL.rotation.x = -0.4); // a pose sets the elbow’s bend and nothing else of the forearm
  frames(5, elbow);
  frames(20, elbow, DT, (a, i) => a.foreL.rotation.set(-1.5 * i, 0.3 * i, 0.4));
  frames(1, elbow);
  frames(60, elbow);
  assert.deepEqual(actor.foreL.rotation.toArray().slice(0, 3), [-0.4, 0, 0]);
});

test('a second start on the way sets off from where the arm is', () => {
  const { frames } = stage();
  frames(5, armAt(0));
  frames(8, armAt(1.6));
  const turns = frames(40, armAt(-0.6));
  assert.ok(Math.max(...turns) < 0.25, `an arm turned ${Math.max(...turns)} rad in one frame`);
});

test('a blow that gathers speed is left as it is', () => {
  const { actor, frames } = stage(),
    swing = i => -2.6 * Math.min(1, i / 9) ** 2;
  actor.act = { A: { blow: true } };
  frames(5, armAt(0));
  frames(10, (a, i) => {
    a.armL.rotation.set(swing(i), 0, 0);
  });
  assert.equal(actor.armL.rotation.x, swing(9));
  assert.ok(swing(8) - swing(9) > LIMB_EASE.turn, 'though it goes faster than a sudden turn does');
});

test('over a cut nothing is eased, nor in the first frames of the shot', () => {
  const { actor, camera, frames } = stage();
  frames(5, armAt(0));
  camera.position.x = 8;
  frames(1, armAt(2));
  assert.equal(actor.armL.rotation.x, 2);
  frames(1, armAt(0.5));
  assert.equal(actor.armL.rotation.x, 0.5);
  frames(10, armAt(0.5));
  camera.rotation.y = 1.2; // a turn on the spot is a cut too
  frames(1, armAt(2));
  assert.equal(actor.armL.rotation.x, 2);
});

test('a figure passed over for a frame begins anew', () => {
  const { actor, frames, limbs } = stage();
  frames(5, armAt(0));
  limbs.begin(DT);
  frames(1, armAt(2));
  assert.equal(actor.armL.rotation.x, 2);
});

test('a body taken up or let go goes there by degrees, and goes on along its way meanwhile', () => {
  const { actor, frames } = stage(),
    at = x => a => a.group.position.set(x, 0, 0);
  frames(5, at(0));
  actor.link = { kind: 'carry' };
  frames(1, at(0.8));
  assert.ok(actor.group.position.x < 0.05, `it is at ${actor.group.position.x} at first`);
  frames(40, at(0.8));
  assert.equal(actor.group.position.x, 0.8);
  // let go, and off on a way of its own, reckoned from where it stands
  actor.link = null;
  frames(1, at(0));
  assert.ok(actor.group.position.x > 0.75);
  let last = actor.group.position.x;
  frames(40, a => {
    a.group.position.x += -0.01;
    last = a.group.position.x;
  });
  assert.ok(Math.abs(last + 0.4) < 1e-9, `its way comes to ${last}`);
});

test('a body set down far off, or set elsewhere with no link changed, is there at once', () => {
  const { actor, frames } = stage();
  frames(5, a => a.group.position.set(0, 0, 0));
  actor.link = { kind: 'carry' };
  frames(1, a => a.group.position.set(9, 0, 0));
  assert.equal(actor.group.position.x, 9);
  frames(1, a => a.group.position.set(8, 0, 0));
  assert.equal(actor.group.position.x, 8);
});

test('a long frame shows more of a turn, and that is no snap', () => {
  const { actor, frames } = stage();
  actor.act = { A: { blow: true } };
  frames(5, armAt(0), 0.1);
  frames(1, armAt(1.2), 0.1);
  assert.equal(actor.armL.rotation.x, 1.2);
});

test('an arm at no blow follows a pose that sets off at once and stops at once, and never passes it by', () => {
  for (const dt of [DT, 1 / 30]) {
    const { actor, frames } = stage(),
      goes = i => 1.5 * Math.min(1, (i * dt) / 0.12);
    frames(5, armAt(0), dt);
    let far = 0;
    const turns = frames(Math.round(1 / dt), (a, i) => {
      far = Math.max(far, a.armL.rotation.x);
      a.armL.rotation.set(goes(i), 0, 0);
    }, dt); // prettier-ignore
    assert.ok(turns[0] / dt < 0.5 && turns[1] / dt < 1, `it sets off at ${turns[1] / dt} rad/s`);
    assert.ok(far < 1.56, `it goes to ${far} rad`);
    assert.equal(actor.armL.rotation.x, 1.5);
  }
});
