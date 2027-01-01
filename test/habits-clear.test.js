// The arms of people who stand with their hands at rest, on bodies of several breadths: neither hand nor forearm is in the body, and clasped hands meet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Quaternion, Vector3 } from 'three';
import { buildCrowdLook } from '../geometry/people/crowd-look.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { posedHand } from '../geometry/people/hand-form.js';
import { HABIT, HABITS } from '../motion/people/crowd-idle.js';
import { FOREARM, SHOULDERS, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { handOf, slackPose } from '../motion/people/figure-fingers.js';
import { crowdBody, habitsClear, measuredLook } from '../motion/crowds/habits-clear.js';
import { handGirth, handSizeOf } from '../geometry/people/figure-limbs.js';
import { LOOK, people, pipeline, play } from './figure-stage.js';

const { buildBody } = createFigureBuilder({}),
  BEHIND = 1,
  TRUNK = new Set([0, 6, 7, 8, 9, 12]), // the crowd's bones of the trunk and the legs
  GRAZES = 0.012, // metres
  FROM_WRIST = -0.64, // where a hand begins, below the shoulder
  WHOLE = 250; // of 255: a point that follows its bone alone

// The bones of an arm in a habit.
function armOf(row, side, breadth) {
  const [arm, forearm, hand] = [new Bone(), new Bone(), new Bone()];
  arm.position.set(side * breadth, SHOULDERS, 0);
  forearm.position.y = -UPPER_ARM;
  hand.position.y = -FOREARM;
  arm.add(forearm);
  forearm.add(hand);
  arm.rotation.set(row[0], side * row[1], side * row[2]);
  forearm.rotation.set(row[3], side * (row[5] ?? 0), 0);
  hand.rotation.set(row[4], side * (row[6] ?? 0), 0);
  arm.updateMatrixWorld(true);
  return { arm, forearm, hand };
}

// How far the trunk stands out before and behind, for each place a centimetre or so wide.
function trunkOf({ position, aJoints }) {
  const places = new Map(),
    key = (x, y) => `${Math.round(x / 0.012)},${Math.round(y / 0.012)}`;
  for (let i = 0; i < position.length / 3; i++) {
    if (!TRUNK.has(aJoints[i * 2])) continue;
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3),
      [ahead, back] = places.get(key(x, y)) ?? [z, z];
    places.set(key(x, y), [Math.max(ahead, z), Math.min(back, z)]);
  }
  return (x, y) => places.get(key(x, y));
}
// Whether the trunk ends beside a place, toward the side the place is on: a sleeve that grazes the waist there is in nothing.
const endsBeside = (trunk, x, y) => !trunk(x + Math.sign(x) * GRAZES, y);

test('nobody has a forearm or a hand in his own body, however broad he is', () => {
  for (const build of [{ w: 1 }, { w: 1.3 }, { w: 1.5 }, { w: 1.2, belly: 0.12 }, { w: 1.3, belly: 0.17 }]) {
    const { far, figures } = buildCrowdLook(buildBody, { garb: 'tunic', skin: 0x8a5a40, ...build }, 7),
      { position, aJoints, aWeight } = figures[0],
      trunk = trunkOf(figures[0]),
      told = JSON.stringify(build);
    habitsClear(HABITS, crowdBody(figures[0]), far.sx).forEach((rows, habit) => {
      rows.forEach((row, i) => {
        if (!row) return;
        const side = i ? 1 : -1,
          { forearm, hand } = armOf(row, side, far.sx),
          bones = new Map([
            [3 + i * 2, [forearm, UPPER_ARM]],
            [13 + i, [hand, UPPER_ARM + FOREARM]],
          ]);
        for (let p = 0; p < aWeight.length; p++) {
          const [bone, down] = bones.get(aJoints[p * 2]) ?? [];
          if (!bone || aWeight[p] < WHOLE) continue;
          // (a crowd's body is kept mirrored)
          const at = new Vector3(-position[p * 3] - side * far.sx, position[p * 3 + 1] - SHOULDERS + down, position[p * 3 + 2]);
          at.applyMatrix4(bone.matrixWorld);
          const stands = trunk(-at.x, at.y),
            deep = !stands || endsBeside(trunk, -at.x, at.y) ? 0 : habit === BEHIND ? at.z - stands[1] : stands[0] - at.z;
          assert.ok(deep < 0.004, `${told}, habit ${habit}: ${bone === hand ? 'a hand' : 'a forearm'} is ${deep} m in the body`);
        }
      });
    });
  }
});

// The points of a slack hand as they are drawn, and the ways its skin faces there; `side`: -1 the left.
function skinOf(form, hand, side) {
  const points = [];
  for (let k = 0; k < form.at.length; k += 3) {
    if (form.at[k + 1] > FROM_WRIST) continue;
    const at = new Vector3(-side * form.at[k], form.at[k + 1] + UPPER_ARM + FOREARM, form.at[k + 2]).applyMatrix4(hand.matrixWorld),
      faces = new Vector3(-side * form.normal[k], form.normal[k + 1], form.normal[k + 2]).transformDirection(hand.matrixWorld);
    points.push({ at, faces });
  }
  return points;
}
// How near one skin comes to another, and how deep the farthest of its points is in it.
function nearness(one, other) {
  let [gap, deep] = [Infinity, 0];
  for (const { at } of one) {
    let [near, by] = [null, Infinity];
    for (const point of other) if (at.distanceToSquared(point.at) < by) [near, by] = [point, at.distanceToSquared(point.at)];
    const off = at.clone().sub(near.at).dot(near.faces),
      far = Math.sqrt(by);
    gap = Math.min(gap, far);
    if (-off > far * 0.4 && far < 0.03) deep = Math.max(deep, -off);
  }
  return { gap, deep };
}

test('clasped hands lie on one another and are not in each other, on every body, by arms that nobody has to wring', () => {
  const form = posedHand(handOf(), slackPose(handOf(), 0.5), 'few');
  for (const build of [{ w: 1 }, { w: 1.05 }, { w: 1.12 }, { w: 1.2, belly: 0.09 }, { w: 1.3 }, { w: 1.5 }]) {
    const { far, figures } = buildCrowdLook(buildBody, { garb: 'tunic', skin: 0x8a5a40, ...build }, 7),
      large = handGirth(build.w),
      habits = habitsClear(HABITS, crowdBody(figures[0]), far.sx, large);
    for (const habit of [HABIT.before, HABIT.behind]) {
      const [left, right] = habits[habit].map((row, i) => {
          const { hand } = armOf(row, i ? 1 : -1, far.sx);
          hand.scale.setScalar(large);
          hand.updateMatrixWorld(true);
          return skinOf(form, hand, i ? 1 : -1);
        }),
        ways = [nearness(left, right), nearness(right, left)],
        told = `${JSON.stringify(build)}, habit ${habit}`;
      assert.ok(
        Math.max(...ways.map(way => way.deep)) < 0.006,
        `${told}: a hand is ${Math.max(...ways.map(way => way.deep))} m in the other`,
      );
      assert.ok(Math.min(...ways.map(way => way.gap)) < 0.02, `${told}: the hands are ${Math.min(...ways.map(way => way.gap))} m apart`);
      for (const [, turn, , , , forearm] of habits[habit])
        assert.ok(Math.abs(turn) < 1.6 && Math.abs(forearm) < 1.4, `${told}: the shoulder is turned ${turn}, the forearm ${forearm}`);
    }
  }
});

test('folded arms lie on the body: no forearm stands off what is worn', () => {
  for (const build of [{ w: 1 }, { w: 1.12 }, { w: 1.3 }]) {
    const { far, figures } = buildCrowdLook(buildBody, { garb: 'tunic', skin: 0x8a5a40, ...build }, 7),
      { position, aJoints } = figures[0],
      // how far before the body the cloth is about a place
      ahead = (x, y) => {
        let most = 0;
        for (let i = 0; i < position.length / 3; i++) {
          const [px, py, pz] = position.subarray(i * 3, i * 3 + 3);
          if (TRUNK.has(aJoints[i * 2]) && Math.abs(px - x) < 0.03 && Math.abs(py - y) < 0.03) most = Math.max(most, pz);
        }
        return most;
      };
    habitsClear(HABITS, crowdBody(figures[0]), far.sx)[HABIT.folded].forEach((row, i) => {
      const { forearm } = armOf(row, i ? 1 : -1, far.sx);
      // the nearest its bone comes to the cloth: a sleeve of these is some six centimetres thick from there
      let off = Infinity;
      for (let share = 0.3; share < 1; share += 0.1) {
        const at = new Vector3(0, -FOREARM * share, 0).applyMatrix4(forearm.matrixWorld);
        off = Math.min(off, at.z - ahead(-at.x, at.y));
      }
      assert.ok(off < 0.085, `${JSON.stringify(build)}: ${i ? 'the right' : 'the left'} forearm is ${off.toFixed(3)} m off the body`);
    });
  }
});

test("a figure's arms lie as its habit has them, so that its hands meet as those rows do: before the belt and behind the back, slim and broad", () => {
  const person = people(),
    turn = new Quaternion(),
    // how the hand lies and where its palm is, from the shoulder
    from = (arm, forearm, hand) => {
      turn.copy(arm.quaternion).multiply(forearm.quaternion);
      const palm = new Vector3(0, -UPPER_ARM, 0).applyQuaternion(arm.quaternion).add(new Vector3(0, -FOREARM, 0).applyQuaternion(turn));
      turn.multiply(hand.quaternion);
      return { palm: palm.add(new Vector3(0, -0.09, 0).applyQuaternion(turn)), turn: turn.clone() };
    };
  for (const w of [1, 1.3])
    for (const habit of [HABIT.before, HABIT.behind]) {
      const a = person({ ...LOOK, w }, { seed: 0.4 }),
        { clock, motion } = pipeline();
      a.pose = 'idle';
      play(motion, [a], 0.1, clock);
      a.gesDraw.habit = { arms: [habit, habit], nod: 0 };
      a.gesDraw.from = 0;
      a.gesDraw.until = 1;
      play(motion, [a], 3, clock);
      for (const [side, arm, forearm, hand] of [
        [-1, a.armL, a.foreL, a.handL],
        [1, a.armR, a.foreR, a.handR],
      ]) {
        const wanted = armOf(a.habits[habit][side < 0 ? 0 : 1], side, 0),
          is = from(arm, forearm, hand),
          should = from(wanted.arm, wanted.forearm, wanted.hand),
          told = `breadth ${w}, habit ${habit}, side ${side}`;
        assert.ok(is.turn.angleTo(should.turn) < 0.1, `${told}: the hand is turned ${is.turn.angleTo(should.turn).toFixed(3)} rad from it`);
        assert.ok(is.palm.distanceTo(should.palm) < 0.02, `${told}: the palm is ${is.palm.distanceTo(should.palm).toFixed(3)} m from it`);
      }
    }
});

test('a look made on a worker brings its habits worked out, so that no frame does', () => {
  const asked = { garb: 'tunic', skin: 0x8a5a40, w: 1.3 },
    look = buildCrowdLook(buildBody, asked, 7),
    sent = structuredClone(measuredLook(look, asked).habits);
  assert.deepEqual(sent, [...habitsClear(HABITS, crowdBody(look.figures[0]), look.far.sx, handSizeOf(asked))]);
  assert.ok(sent[HABIT.folded].every(row => row.every(Number.isFinite)));
});
