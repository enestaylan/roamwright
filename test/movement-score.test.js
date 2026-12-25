// The score of a film's movement: our own people have a high one, and each way of not living lowers its own measure.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { DT, LOOK, people, pipeline } from './figure-stage.js';

const { createMovementScore, scoreLine } = createRequire(import.meta.url)('../tools/movement-score.cjs');
const { createMovementSampler } = createRequire(import.meta.url)('../tools/movement-sample.cjs');
const person = people();

/** The page contract as far as the sampler reads it, with a camera that has everybody in view. */
function stageApp(cast, ground = () => 0) {
  const wide = { elements: [0.02, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] };
  return {
    actorList: cast,
    space: { id: cast[0].space, ground },
    camera: {
      updateMatrixWorld() {},
      matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 12, 1] },
      matrixWorldInverse: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, -12, 1] },
      projectionMatrix: wide,
    },
  };
}

/** A minute or so of a cast: `cast(motion)` sets it going, `each(frame, s)` may spoil what is read. */
function scored(set, { seconds = 40, each = frame => frame, look = LOOK, ground } = {}) {
  const { motion, clock } = pipeline(ground ? { ground } : {}),
    cast = Array.from({ length: 4 }, (_, i) => {
      const a = person(look, { x: i * 1.5 - 2, z: 0, seed: (0.13 + i * 0.29) % 1 });
      return Object.assign(a, { id: `p${i}`, active: true, height: 1.8 });
    });
  set(cast, motion);
  const read = createMovementSampler(stageApp(cast, ground), { screen: { width: 1280, height: 7200 } }),
    scorer = createMovementScore();
  for (let s = 0; s < seconds / DT; s++) {
    clock.t += DT;
    cast.forEach((a, i) => {
      motion.travel(a, DT);
      motion.poseActor(a, i, DT, clock.t);
    });
    if (s % 2) scorer.frame(each(read(clock.t, 2 * DT), s, cast));
  }
  return { ...scorer.score(), faults: scorer.faults() };
}
const walkOn = (cast, motion) => cast.forEach((a, i) => (a.move = motion.newMove(a, a.x, 60 + i, 45)));

test('people who stand, talk and walk as ours do score near the top, in every measure', () => {
  for (const [name, set] of [
    ['idle', () => {}],
    ['talk', cast => cast.forEach(a => (a.pose = 'talk'))],
    ['walk', walkOn],
  ]) {
    const { film, measures, faults } = scored(set);
    assert.ok(film >= 85, `${name}: ${scoreLine({ film, measures })}`);
    assert.deepEqual(faults, [], name);
  }
});

test('a child is held to a walk of its own size, and nobody on a slope to one on the level', () => {
  const child = scored(walkOn, { look: { ...LOOK, h: 0.7 } });
  assert.ok(child.measures.walk.score >= 75, scoreLine(child));
  assert.equal(scored(walkOn, { ground: (x, z) => 0.1 * z }).measures.walk, undefined);
});

const held = new Map();
/** Joints as they were in the first frame, but for where the body goes. */
const frozen = body => {
  const first = held.get(body.id) ?? held.set(body.id, body.joints).get(body.id),
    joints = {};
  for (const name in first) joints[name] = first[name].map((v, k) => v - first.root[k] + body.joints.root[k]);
  return { ...body, joints };
};

test('each way of not living lowers its own measure and is told', () => {
  held.clear();
  const still = scored(() => {}, { each: frame => ({ ...frame, bodies: frame.bodies.map(frozen) }) });
  assert.ok(still.measures.stirs.score < 5 && still.measures.head.score < 5, 'a frozen cast neither stirs nor looks about');
  assert.equal(still.faults[0].kind, 'LIFELESS');

  held.clear();
  const slides = scored(walkOn, { each: frame => ({ ...frame, bodies: frame.bodies.map(frozen) }) });
  assert.ok(slides.measures.walk.score < 5, `a body carried along does not walk: ${scoreLine(slides)}`);

  const twins = scored(cast => cast.forEach(a => (a.pose = 'talk')), {
    each: frame => ({ ...frame, bodies: frame.bodies.map(body => ({ ...frame.bodies[0], id: body.id })) }),
  });
  assert.ok(twins.measures.company.score < 5, 'all make the same movements');

  const shaken = scored(() => {}, {
    each: (frame, s) => ({
      ...frame,
      bodies: frame.bodies.map(body => ({
        ...body,
        joints: { ...body.joints, handL: body.joints.handL.map((v, k) => v + (k === 1 && s % 20 === 1 ? 0.12 : 0)) },
      })),
    }),
  });
  assert.ok(shaken.measures.smooth.score < 35, `a hand that jumps twice a second: ${shaken.measures.smooth.score}`);
  assert.match(shaken.faults[0].measure, /smooth \d+ \(worst p\d: handL is thrown at \d+\.\d s\)/);
});

test('who limps or is stiff in a leg is not held to a sound walk, by the score or by the judge of faults', () => {
  const { createMovementJudge } = createRequire(import.meta.url)('../tools/movement-check.cjs'),
    judge = createMovementJudge();
  const { film, measures, faults } = scored(
    (cast, motion) => {
      cast.forEach((a, i) => (a.walks = ['limping', 'stiffLegged', 'wounded', 'aged'][i]));
      cast.forEach((a, i) => (a.move = motion.newMove(a, a.x, 40 + i, 48)));
    },
    { each: frame => (judge.frame(frame), frame) },
  );
  assert.ok(film >= 75, scoreLine({ film, measures }));
  assert.deepEqual(faults, []);
  const told = judge.faults().filter(({ kind }) => ['STIFF', 'GAIT'].includes(kind));
  assert.deepEqual(told, []);
});

test('one who runs or throws hard is as smooth as one who walks', () => {
  for (const [name, set] of [
    ['run', (cast, motion) => cast.forEach((a, i) => (a.move = motion.newMove(a, a.x, 150 + i, 40)))],
    ['throw', (cast, motion) => cast.forEach(a => motion.startAct(a, 'throw'))],
  ]) {
    const { measures } = scored(set, { seconds: name === 'run' ? 30 : 6 });
    assert.ok(measures.smooth.score >= 85, `${name}: ${measures.smooth.score} (${measures.smooth.value})`);
  }
});

test('a head that goes ahead of the body into a turn is seen to, whichever hand is the strong one', () => {
  const [left, right] = ['left', 'right'].map(hand => {
    let turned = 0;
    return scored(() => {}, {
      look: { ...LOOK, hand },
      each: (frame, s, cast) => {
        if (s % 180 === 1) cast.forEach(a => (a.turn = ++turned % 8 < 4 ? 1.2 : -1.2));
        return frame;
      },
    }).measures.turns;
  });
  assert.ok(right.seconds > 10 && right.score >= 80, `right-handed: ${JSON.stringify(right)}`);
  assert.ok(Math.abs(left.value - right.value) < 0.1, `left-handed ${left.value}, right-handed ${right.value}`);
});

for (const at of ['fights', 'onGuard'])
  test(`the trunk of who ${at === 'fights' ? 'strikes' : 'stands on guard'} swings and is no turn, for the eyes stay on the foe`, () => {
    let turned = 0;
    const { measures } = scored(() => {}, {
      each: (frame, s, cast) => {
        if (s % 180 === 1) cast.forEach(a => (a.turn = ++turned % 8 < 4 ? 1.2 : -1.2));
        return { ...frame, bodies: frame.bodies.map(body => ({ ...body, [at]: true })) };
      },
    });
    assert.equal(measures.turns, undefined);
  });

test('a runner whose chest swings with each step does not turn', () => {
  const { measures } = scored((cast, motion) => cast.forEach(a => (a.move = motion.newMove(a, a.x, 75, 21))), { seconds: 21 });
  assert.equal(measures.turns, undefined);
});

test('nobody long enough in view has no score', () => {
  const scorer = createMovementScore();
  scorer.frame({ t: 0, dt: 0.03, cut: false, bodies: [] });
  assert.equal(scorer.score(), null);
  assert.deepEqual(scorer.faults(), []);
});
