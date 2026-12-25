import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { Vector3 } from 'three';
import { createLimbEase } from 'roamwright/motion/bodies/limb-ease.js';
import { fightFx } from 'roamwright/motion/fights/melee-state.js';
import { LOOK, people, pipeline } from './figure-stage.js';

const { createMovementJudge } = createRequire(import.meta.url)('roamwright/tools/movement-check.cjs');
const DT = 1 / 30,
  JOINTS = ['pelvis', 'chest', 'head', ...['arm', 'fore', 'hand', 'leg', 'shin', 'foot', 'toes'].flatMap(name => [name + 'L', name + 'R'])],
  DOWN = new Set(['lie', 'prone', 'sit', 'crouch', 'kneel', 'cower', 'crawl']),
  FLAT = { toesL: 0, toesR: 0, footL: 0, footR: 0 };
const at = object => object.matrixWorld.elements.slice(12, 15);

/** Plays a figure through `steps` ([seconds, what then happens]) and gives what the judge of the films finds, but a corpse's stillness, how low its feet came and where its joints ended; `seen` is told its joints each frame. */
function judged(pose, steps, seconds, look = LOOK, seen = null) {
  const { motion, clock } = pipeline(),
    limbs = createLimbEase(),
    a = people()(look),
    judge = createMovementJudge(),
    todo = [...steps];
  a.pose = pose;
  let lowest = 0,
    last = null;
  for (let n = -45; n < seconds / DT; n++) {
    while (todo.length && n * DT >= todo[0][0] - 1e-6) todo.shift()[1](a, motion);
    clock.t += DT;
    limbs.begin(DT);
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
    motion.applyActorLinks(DT);
    limbs.posed(a);
    limbs.ease(a, DT);
    a.group.updateWorldMatrix(true, true);
    const joints = { root: at(a.root) };
    for (const name of JOINTS) joints[name] = at(a[name]);
    last = joints;
    if (n >= 0) seen?.(joints);
    if (n > 0) lowest = Math.min(lowest, joints.toesL[1], joints.toesR[1], joints.footL[1], joints.footR[1]);
    const upright = !DOWN.has(a.pose);
    judge.frame({ t: n * DT, dt: DT, cut: false, people: 1, caption: null, bodies: [{ id: 'a', tall: 300, joints, ground: FLAT, face: null, faceTall: 0, loose: true, upright, living: true, with: [] }] }); // prettier-ignore
  }
  return { faults: judge.faults().filter(({ kind }) => kind !== 'STIFF'), lowest, last };
}
const goes = (x, z, seconds) => (a, motion) => (a.move = motion.newMove(a, x, z, seconds)),
  takes = pose => a => (a.pose = pose);

test('someone sets off from any posture, at a walk or a run, without a foot sliding', () => {
  for (const pose of ['idle', 'guard', 'sit', 'kneel', 'crouch', 'lie', 'prone'])
    for (const pace of [1.3, 3.5, 5.5])
      for (const [x, z] of [[0, 1], [0.8, -0.6]]) // prettier-ignore
        assert.deepEqual(judged(pose, [[0, goes(x * 2 * pace, z * 2 * pace, 2)], [0, takes('idle')]], 3).faults, [], `${pose} at ${pace} to ${x}, ${z}`); // prettier-ignore
});

test('a small runner with both feet off the ground is not taken for one who slides', () => {
  const look = { ...LOOK, h: 0.9, w: 0.86, fem: 1, garb: 'gown' },
    on = (a, motion) => (a.move = motion.newMove(a, -5.8, 7, 2.4, undefined, { on: true })),
    turned = seed => a => Object.assign(a, { seed, yaw: 2.27 });
  for (const seed of [0.3, 0.54])
    assert.deepEqual(judged('idle', [[0, turned(seed)], [1, (a, motion) => motion.startAct(a, 'recoil')], [2, on], [4.4, goes(-4.6, 24.4, 4.1)]], 7, look).faults, [], `one whose seed is ${seed}`); // prettier-ignore
});

test('a walk ends in any posture without a foot sliding', () => {
  for (const pose of ['idle', 'guard', 'sit', 'kneel', 'lie'])
    for (const pace of [1.3, 3.5, 5.5])
      assert.deepEqual(judged('idle', [[0, goes(0, 2 * pace, 2)], [2, takes(pose)]], 4).faults, [], `${pose} from ${pace}`); // prettier-ignore
});

test('feet stay over the ground from one posture to another', () => {
  for (const from of ['idle', 'sit', 'kneel', 'lie', 'prone'])
    for (const to of ['idle', 'sit', 'kneel', 'lie'])
      if (from !== to && !(from === 'prone' && to === 'lie')) {
        const { lowest } = judged(from, [[0, takes(to)]], 2);
        assert.ok(lowest > -0.09, `${from} to ${to}: ${lowest}`);
      }
});

test('no part of a leg turns over at once from one posture to another', () => {
  const PARTS = [['leg', 'shin'], ['shin', 'foot'], ['foot', 'toes']].flatMap(([from, to]) => ['L', 'R'].map(side => [from + side, to + side])), // prettier-ignore
    postures = ['idle', 'kneel', 'crouch', 'rest', 'crawl', 'lie', 'prone'];
  for (const from of postures)
    for (const to of postures)
      if (from !== to) {
        let before = null,
          most = 0;
        judged(from, [[0, takes(to)]], 2.4, LOOK, joints => {
          const now = PARTS.map(([a, b]) => new Vector3(...joints[b]).sub(new Vector3(...joints[a])));
          if (before) now.forEach((part, i) => (most = Math.max(most, part.angleTo(before[i]))));
          before = now;
        });
        assert.ok(most < 0.75, `${from} to ${to}: ${most} rad in a frame`);
      }
});

test('the feet of someone standing stay where they are planted as a blow turns the trunk over them', () => {
  const { motion, clock } = pipeline(),
    a = people()({ ...LOOK, item: 'sword' });
  a.pose = 'guard';
  const fx = fightFx(a);
  let planted = null,
    furthest = 0;
  for (let n = -45; n < 30; n++) {
    clock.t += DT;
    if (n >= 0) Object.assign(fx, { busy: true, w: 1, tw: 0.9 * Math.sin(n / 5) });
    motion.travel(a, DT);
    motion.poseActor(a, 0, DT, clock.t);
    a.group.updateWorldMatrix(true, true);
    const now = [at(a.footL), at(a.footR)];
    if (n < 0) planted = now;
    for (const i of [0, 1]) furthest = Math.max(furthest, Math.hypot(now[i][0] - planted[i][0], now[i][2] - planted[i][2]));
  }
  assert.ok(furthest < 0.08, `a foot goes ${furthest} m with the trunk`);
});

test('the feet step round under a body that a fight turns', () => {
  for (const angle of [1.5, 3, -2.4])
    assert.deepEqual(judged('guard', Array.from({ length: 15 }, (_, i) => [i * DT, a => ((a.yaw += angle / 15), (a.turn = NaN))]), 1.5).faults, [], `turned ${angle}`); // prettier-ignore
});

test('an act played by one who crawls takes the body from the crawl and gives it back over some frames', () => {
  const flinch = (a, motion) => motion.startAct(a, 'flinch');
  assert.deepEqual(judged('crawl', [[0, goes(0, 3, 6)], [2, flinch]], 5).faults, []); // prettier-ignore
});

test('one who crawls lies down, kneels or stands before the crawl is over without a jump', () => {
  for (const pose of ['prone', 'lie', 'kneel', 'idle'])
    for (const at of [2, 2.72]) assert.deepEqual(judged('crawl', [[0, goes(0, 2.9, 2.94)], [at, takes(pose)]], 5).faults, [], `${pose} at ${at}`); // prettier-ignore
});

test('one who crawls and starts back from something goes over from the one crawl to the other', () => {
  const back = (a, motion) => {
    motion.startAct(a, 'flinch');
    a.move = motion.newMove(a, a.x, a.z - 0.3, 0.5, undefined, { back: true });
  };
  for (const at of [1, 1.4, 2]) assert.deepEqual(judged('crawl', [[0, goes(0, 2.4, 5)], [at, back]], 4).faults, [], `back at ${at}`); // prettier-ignore
});

test('a crawler set down elsewhere is there on hands and knees over the ground', () => {
  const sets = a => {
    a.x = a.px = 30;
    a.settled = false;
    a.feet = null;
    a.move = null;
  };
  const { last } = judged('crawl', [[0, goes(0, 2.4, 5)], [1, sets]], 1 + DT); // prettier-ignore
  for (const name of ['handL', 'handR', 'shinL', 'shinR'])
    assert.ok(Math.abs(last[name][0] - 30) < 0.4 && last[name][1] > -0.05, `${name} at ${last[name]}`);
});
