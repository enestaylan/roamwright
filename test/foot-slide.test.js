// A foot stays where it is set down: walking, setting off and halting, round corners, up and down slopes, and stepping aside.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createLimbEase } from '../index.js';
import { LOOK, people, pipeline, play, world } from './figure-stage.js';
import { Vector3 } from 'three';

const TREAD = 0.3,
  RISER = 0.17,
  FROM = 4, // metres from where the walk begins to the foot of the stair
  stair = (x, z) => Math.max(0, Math.floor((z - FROM) / TREAD + 1)) * RISER;
const person = people();

/**
 * How far each planted foot goes over the ground, metres a step, and the share of the time the toes of one are through a riser.
 * `moves` are `[second, x, z, seconds, how]`.
 */
function walk(moves, { ground = () => 0, fps = 60, seconds = 7, seed = 0.4 } = {}) {
  const { motion, clock } = pipeline({ ground }),
    limbs = createLimbEase(),
    dt = 1 / fps,
    a = person(LOOK, { seed }),
    slips = [],
    // the ankle and the ball of each foot: a foot that rolls from one to the other keeps the one it bears on
    feet = ['L', 'R'].map(side => ['foot', 'toes'].map(part => ({ part: part + side, now: new Vector3(), last: new Vector3() }))),
    slipped = [0, 0],
    left = [...moves];
  let stands = 0,
    through = 0;
  for (let n = -fps; n < seconds * fps; n++) {
    while (left.length && n * dt >= left[0][0]) {
      const [, x, z, lasts, how] = left.shift();
      a.move = motion.newMove(a, x, z, lasts, undefined, how);
    }
    clock.t += dt;
    limbs.begin(dt);
    motion.travel(a, dt);
    motion.poseActor(a, 0, dt, clock.t);
    motion.applyActorLinks(dt);
    limbs.posed(a);
    limbs.ease(a, dt);
    feet.forEach((points, i) => {
      const goes = points.map(({ part, now, last }) => {
        world(a[part], now);
        const far = Math.hypot(now.x - last.x, now.z - last.z);
        last.copy(now);
        return far;
      });
      if (n < 0) return;
      if (a.feet[22 + i] > 0 || a.feet[4 + i] > 0.004) {
        if (slipped[i]) slips.push(slipped[i]);
        slipped[i] = 0;
        return;
      }
      slipped[i] += Math.min(...goes);
      const [ankle, ball] = points;
      stands++;
      if (ground(ball.now.x, ball.now.z) - ground(ankle.now.x, ankle.now.z) > RISER / 2) through++;
    });
  }
  a.group.removeFromParent();
  slips.sort((one, other) => one - other);
  return { middle: slips[slips.length >> 1], most: slips.at(-1), through: through / stands };
}

const straight = pace => [[0, 0, pace * 6, 6]];
const WALKS = {
  'a slow walk': [straight(0.6), {}, 0.11],
  'a walk': [straight(1.35), {}, 0.09],
  'a run': [straight(3.4), {}, 0.09],
  'a walk uphill': [straight(1.35), { ground: (x, z) => 0.35 * z }, 0.11],
  'a walk downhill': [straight(1.35), { ground: (x, z) => -0.35 * z }, 0.11],
  'halts and new starts': [[[0, 0, 2.7, 2], [3, 0, 5.4, 2], [5.5, 0, 6.2, 0.6]], {}, 0.16], // prettier-ignore
  'corners': [[[0, 0, 2.7, 2, { on: true }], [2, 2.7, 2.7, 2, { on: true }], [4, 2.7, 0, 2]], {}, 0.24], // prettier-ignore
  'steps aside': [[[0, 0.45, 0, 0.9, { back: true }], [2, 0, 0, 0.9, { back: true }]], {}, 0.14], // prettier-ignore
};
for (const [name, [moves, options, most]] of Object.entries(WALKS))
  test(`a planted foot stays on its spot: ${name}`, () => {
    for (const fps of [60, 30])
      for (const seed of [0.13, 0.4, 0.77]) {
        const slip = walk(moves, { ...options, fps, seed });
        assert.ok(slip.middle < 0.07, `${fps} fps, seed ${seed}: ${(100 * slip.middle).toFixed(1)} cm in the middle step`);
        assert.ok(slip.most < most, `${fps} fps, seed ${seed}: ${(100 * slip.most).toFixed(1)} cm in the worst step`);
      }
  });

test('the feet of someone who climbs a stair stand on its treads, and their toes go through no riser', () => {
  for (const pace of [0.6, 1.35]) {
    const { through, most } = walk([[0, 0, 12, 12 / pace]], { ground: stair, seconds: 12 / pace });
    assert.ok(through < 0.08, `${pace} m/s: ${(100 * through).toFixed(0)} % of the time`);
    assert.ok(most < 0.11, `${pace} m/s: ${(100 * most).toFixed(1)} cm in the worst step`);
  }
});

test('a knee folds little further on a slope than on the level, where a foot has no edge to clear', () => {
  const folds = slope => {
    const { motion, clock } = pipeline({ ground: (x, z) => slope * z }),
      a = person(LOOK, { seed: 0.3 }),
      [hip, knee, ankle] = [new Vector3(), new Vector3(), new Vector3()];
    a.move = motion.newMove(a, 0, 11, 8.5);
    let most = 0;
    for (let n = 0; n < 200; n++) {
      clock.t += 1 / 30;
      motion.travel(a, 1 / 30);
      motion.poseActor(a, 0, 1 / 30, clock.t);
      if (n < 60) continue;
      world(a.legL, hip);
      world(a.shinL, knee);
      world(a.footL, ankle);
      most = Math.max(most, knee.clone().sub(hip).angleTo(ankle.sub(knee)));
    }
    a.group.removeFromParent();
    return most;
  };
  const level = folds(0);
  for (const slope of [0.12, -0.12]) assert.ok(folds(slope) < level + 0.36, `slope ${slope}: ${folds(slope)} against ${level}`);
});

test('a child walks at a pace grown people walk at, and does not run beside them', () => {
  const { motion, clock } = pipeline(),
    a = people()({ ...LOOK, h: 0.62 });
  a.move = motion.newMove(a, 0, 1.4 * 8, 8);
  for (let n = 0; n < 150; n++) {
    clock.t += 1 / 30;
    motion.travel(a, 1 / 30);
    motion.poseActor(a, 0, 1 / 30, clock.t);
  }
  assert.ok(a.runs < 0.05, `${a.runs} of a run at 1.4 m/s`);
});

test('the hips go up a slope with the body, so that the foot ahead does not land on a knee bent as on a stair', () => {
  const landsBent = slope => {
    const { motion, clock } = pipeline({ ground: (x, z) => slope * z }),
      a = people()(LOOK),
      at = [0, 0, 0].map(() => new Vector3());
    a.move = motion.newMove(a, 0, 1.2 * 9, 9);
    let most = 0;
    play(motion, [a], 2.5, clock);
    for (let n = 0; n < 180; n++) {
      play(motion, [a], 1 / 60, clock);
      if ((((a.phase / (2 * Math.PI)) % 1) + 1) % 1 > 0.05) continue; // the left foot lands
      const [hip, knee, ankle] = [a.legL, a.shinL, a.footL].map((o, i) => world(o, at[i]));
      most = Math.max(most, knee.clone().sub(hip).angleTo(ankle.clone().sub(knee)));
    }
    return (most * 180) / Math.PI;
  };
  const level = landsBent(0),
    up = landsBent(0.04);
  assert.ok(up < level + 18, `${up} degrees on a rise of four in a hundred, ${level} on the level`);
});
