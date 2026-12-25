import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  WEIGHTLESS_POSTURES,
  createDriftPath,
  createFigureAssembler,
  createFigureBuilder,
  createFigurePose,
  createRailCrawl,
  createWeightless,
  driftState,
  figureActor,
  geometryOf,
} from '../index.js';

const DT = 1 / 60,
  LOOK = { garb: 'tunic', cloak: 0x222222, h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const { buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material: new THREE.MeshStandardMaterial() }),
  bodies = [1, 0].map(near => {
    const body = buildBody(LOOK, 7, near);
    return { ...body, geo: geometryOf(body.parts) };
  });

function scene() {
  const pose = createFigurePose({ ground: () => 0, random: () => 0.5 }),
    weightless = createWeightless(pose);
  const person = () => {
    const a = figureActor(assembleFigure(LOOK, 'human', bodies[0], bodies[1]), { look: LOOK, seed: 0.3 });
    a.pose = 'idle';
    pose.takePose(a);
    return a;
  };
  const run = (seconds, actors, each = () => {}) => {
    for (let t = DT; t <= seconds + 1e-9; t += DT) {
      for (const a of actors) {
        a.group.position.set(a.x, a.fixY ?? 0, a.z);
        a.group.rotation.set(0, a.yaw, 0);
        pose.poseActor(a, 0, DT, t);
      }
      weightless.tick(DT);
      each(t);
    }
  };
  return { weightless, person, run };
}
const at = bone => bone.getWorldPosition(new THREE.Vector3());

test('a drifting body keeps its pace between pushes and rests outside them', () => {
  const drift = createDriftPath(
      [
        [0, 0, 0, 0, 0, 0, 0],
        [4, 2, 1, 0, 0, 0.8, 0],
        [8, 2, 3, 0, 0, 1.6, 0],
      ],
      { soften: 0.5 },
    ),
    out = driftState(),
    x = t => drift(t, out).x;
  assert.ok(Math.abs(x(2) - 1) < 1e-9 && Math.abs(x(3) - x(2) - 0.5) < 1e-9, 'straight on between two pushes');
  assert.equal(x(-3), 0);
  assert.ok(Math.abs(x(12) - 2) < 1e-9);
  // No jump of place or of pace anywhere.
  let was = x(-1),
    speed = 0;
  for (let t = -1 + DT; t < 10; t += DT) {
    const now = x(t),
      v = (now - was) / DT;
    assert.ok(Math.abs(v - speed) < 0.02, `pace jumps at ${t}`);
    was = now;
    speed = v;
  }
  assert.throws(() => createDriftPath([]));
  assert.throws(() =>
    createDriftPath([
      [1, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 0],
    ]),
  );
});

test('a crawl along rails always has a hand on one, and a hand that holds does not slide', () => {
  const crawl = createRailCrawl({ from: [0, 0, 0], to: [0, 0, 12] }),
    out = driftState(),
    was = { left: null, right: null };
  let furthest = -1;
  for (let t = 0; t < crawl.seconds; t += DT) {
    crawl(t, out);
    assert.ok(out.left.grip > 0.99 || out.right.grip > 0.99, `no hand holds at ${t}`);
    assert.ok(out.z >= furthest - 1e-6, 'it never slips back');
    furthest = out.z;
    for (const side of ['left', 'right']) {
      const hand = out[side];
      assert.ok(Math.abs(Math.abs(hand.x) - 0.75) < 1e-9);
      if (hand.grip > 0.999 && was[side]) assert.ok(Math.abs(hand.z - was[side]) < 1e-6, `${side} slides at ${t}`);
      was[side] = hand.grip > 0.999 ? hand.z : null;
    }
  }
  assert.ok(Math.abs(furthest - 12) < 0.05);
});

test('a body without weight turns about its middle, its limbs and its cloth away from it', () => {
  const { weightless, person, run } = scene(),
    a = person(),
    drift = createDriftPath([
      [0, 0, 1.4, 0, 0, 0, 0],
      [20, 0, 1.4, 0, 0, 3, 0],
    ]);
  weightless.float(a, drift, { ease: 0.5 });
  run(6, [a]);
  const { yaw, pitch, y } = weightless.state(a);
  assert.ok(pitch > 0.7 && yaw === 0 && Math.abs(y - 1.4) < 1e-9);
  // The hips stay by the middle whichever way up the body is.
  assert.ok(at(a.pelvis).distanceTo(new THREE.Vector3(0, 1.4, 0)) < 0.12);
  assert.ok(a.shinL.rotation.x > 0.5 && a.shinR.rotation.x > 0.5, 'knees half bent');
  assert.ok(a.armL.rotation.x < -0.35 && a.armR.rotation.x < -0.35, 'arms afloat before the chest');
  assert.ok(a.cloak.rotation.x > 0.25, 'the cloak off the back');
  assert.notEqual(a.shinL.rotation.x, a.shinR.rotation.x);
});

test('limbs come after the trunk when it is stopped, and swing back', () => {
  const { weightless, person, run } = scene(),
    a = person(),
    drift = createDriftPath(
      [
        [0, 0, 1, 0, 0, 0, 0],
        [4, 0, 1, 6, 0, 0, 0],
        [30, 0, 1, 6, 0, 0, 0],
      ],
      { soften: 0.2 },
    );
  weightless.float(a, drift, { ease: 0 });
  let before = 0,
    most = -9;
  run(9, [a], t => {
    const forward = -a.armL.rotation.x;
    if (Math.abs(t - 3.7) < DT) before = forward;
    if (t > 3.8 && t < 5) most = Math.max(most, forward);
  });
  assert.ok(most > before + 0.2, `the arm goes on ahead of a stopped body: ${before} to ${most}`);
  assert.ok(Math.abs(-a.armL.rotation.x - WEIGHTLESS_POSTURES.rest.arm) < 0.25, 'and settles');
});

test('a hand holds another by a bone and lets go, and weight comes back', () => {
  const { weightless, person, run } = scene(),
    a = person(),
    b = person();
  run(2, [a]);
  const standing = a.shinL.rotation.x,
    leans = a.group.rotation.x; // a body at ease is never quite plumb
  weightless.float(a, createDriftPath([[0, 0, 1, 0, 0, 0, 0]]), { ease: 0, posture: 'reach' });
  weightless.float(b, createDriftPath([[0, 0.15, 2.3, 0.42, 0, 0, 0]]), { ease: 0, posture: 'stand' });
  weightless.hold(a, 1, b.footL, { seconds: 0.3 });
  run(1.5, [a, b]);
  assert.ok(at(a.handR).distanceTo(at(b.footL)) < 0.12, `hand to foot ${at(a.handR).distanceTo(at(b.footL))}`);
  weightless.letGo(a, 1, 0.3);
  weightless.settle(a, 0.5);
  run(2, [a, b]);
  assert.equal(weightless.state(a), null);
  assert.ok(weightless.state(b));
  assert.ok(Math.abs(a.group.rotation.x - leans) < 0.01, 'upright again');
  assert.ok(Math.abs(a.shinL.rotation.x - standing) < 0.05, 'it stands as its pose has it');
  weightless.reset();
  assert.equal(weightless.state(b), null);
});

test('its weight back, a body is let down to the floor it is told', () => {
  const { weightless, person, run } = scene(),
    a = person();
  weightless.float(a, createDriftPath([[0, 0, 2.4, 0, 0, 0, 0]]), { ease: 0, posture: 'stand' });
  run(0.5, [a]);
  const from = a.fixY;
  let was = from,
    most = 0;
  weightless.settle(a, 1, 0.3);
  run(1.5, [a], () => {
    most = Math.max(most, was - a.fixY);
    was = a.fixY;
  });
  assert.ok(from > 1);
  assert.equal(a.fixY, 0.3);
  assert.ok(most < 0.1, `never dropped: ${most}`);
  assert.equal(weightless.state(a), null);
});

test('wheeling arms go round and a long frame does no harm', () => {
  const { weightless, person, run } = scene(),
    a = person();
  weightless.float(a, createDriftPath([[0, 0, 1, 0, 0, 0, 0]]), { ease: 0, posture: 'stand' });
  weightless.flail(a, 1, 0.2);
  let low = 9,
    high = -9;
  run(3, [a], () => {
    low = Math.min(low, a.armL.rotation.x);
    high = Math.max(high, a.armL.rotation.x);
  });
  assert.ok(high - low > 1.4, `the arm wheels ${high - low}`);
  weightless.tick(3);
  weightless.tick(0);
  for (const bone of [a.armL, a.legR, a.cloak, a.head]) for (const v of bone.quaternion.toArray()) assert.ok(Number.isFinite(v));
});

test('a body taken up from where it stands comes to its driver over the time given, not in a frame', () => {
  const { weightless, person, run } = scene(),
    a = person(),
    drift = createDriftPath([
      [0, 1.6, 0.6, 0.9, 1.2, 0, 0],
      [20, 1.6, 0.6, 0.9, 1.2, 0, 0],
    ]);
  weightless.float(a, drift, { posture: 'trail', ease: 1.1 });
  const was = at(a.pelvis);
  let furthest = 0;
  run(1.4, [a], () => {
    const now = at(a.pelvis);
    furthest = Math.max(furthest, now.distanceTo(was));
    was.copy(now);
  });
  assert.ok(furthest < 0.08, `the body goes ${furthest} m in a frame`);
  assert.ok(Math.hypot(a.x - 1.6, a.z - 0.9) < 0.01, 'and it is where the driver has it');
});
