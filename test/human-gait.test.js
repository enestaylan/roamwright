// People walk as people were measured to: near figures and crowds alike, at every pace, with the weight over one leg before the
// other foot lifts, and no two of them in step where they stand.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bipedCycleStride, createBipedCycle } from 'roamwright/motion/walking/biped-cycle.js';
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { createFigureLocomotion } from 'roamwright/motion/walking/figure-locomotion.js';
import { gaitSpeed, measuredGait } from 'roamwright/motion/walking/human-gait.js';
import { standingWeight } from 'roamwright/motion/people/standing-weight.js';
import { strideOf } from './gait-lab.js';

const SIZE = 0.947, // the figure the lab walks
  // degrees a figure's joints may be from the measured curve, taken over the stride. Healthy adults themselves stray some
  // five to seven degrees from their mean; the ankle's share is the wider for a foot of two stiff parts
  STRAYS = { thigh: 5.5, knee: 7.5, ankle: 10.5 };
const strays = (angles, measured) => {
  let sum = 0;
  for (let i = 0; i < 100; i++) sum += (angles(i / 100) - measured(i / 100)) ** 2;
  return Math.sqrt(sum / 100);
};

for (const [pace, running] of [[0.8], [1.1], [1.35], [1.6], [1.9], [3.2, true]])
  test(`at ${pace} m/s the hip, the knee and the ankle turn as measured`, () => {
    const measured = measuredGait(gaitSpeed(pace, SIZE), running),
      { mean, stance } = strideOf(pace);
    for (const [joint, most] of Object.entries(STRAYS)) {
      const off = strays(u => mean[Math.round(u * 100)][joint], measured[joint]);
      assert.ok(off < most, `the ${joint} is ${off.toFixed(1)} degrees off`);
    }
    assert.ok(Math.abs(stance - measured.stance * 100) < (pace < 2 ? 2 : 5), `a foot is down ${stance} % of the stride`);
    if (pace < 2) {
      const off = Math.round(measured.stance * 100);
      assert.ok(
        Math.abs(mean[off].knee - measured.knee(measured.stance)) < 6,
        `the knee bends ${mean[off].knee} degrees as the toes leave`,
      );
    }
  });

test('a walker of a crowd bends its legs as a near one does', () => {
  const sample = createBipedCycle({ rig: bindBody().rig }),
    stride = bipedCycleStride(),
    deg = 180 / Math.PI;
  stride.speed = gaitSpeed(1.3);
  stride.stride = 1.36;
  stride.hipHeight = bindBody().rig.hipHeight;
  const measured = measuredGait(stride.speed);
  assert.ok(strays(u => -sample(u, stride).left.thigh * deg, measured.thigh) < 7, 'the thigh');
  assert.ok(strays(u => sample(u, stride).left.knee * deg, measured.knee) < 10, 'the knee');
});

test('the weight goes over one leg before the other foot lifts', () => {
  for (const seed of [0.1, 0.3, 0.6, 0.9]) {
    const locomotion = createFigureLocomotion(),
      DT = 1 / 60,
      a = { id: 'a', kind: 'human', active: true, x: 0, z: 0, px: 0, pz: 0, y: 0, yaw: 0, turn: NaN, spin: 0, speed: 0, fwd: 0, side: 0, slope: 0, fixY: null, seed, phase: 0, hip: NaN, feet: null, footGround: null, lx: 0.1, pose: 'idle', move: null, striding: false, space: 's' }; // prettier-ignore
    const step = () => (locomotion.travel(a, DT), locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0));
    for (let i = 0; i < 20; i++) step();
    a.move = locomotion.newMove(a, 0, 4, 3);
    let lifted = -1;
    for (let i = 0; i < 90 && lifted < 0; i++) {
      step();
      lifted = a.feet[4] > 0.004 ? 0 : a.feet[5] > 0.004 ? 1 : -1;
    }
    assert.ok(lifted >= 0, 'it sets off');
    assert.ok(a.feet[24] * (lifted ? 1 : -1) > 0.25, `foot ${lifted} lifts with the weight at ${a.feet[24]}`);
  }
});

test('nobody dips as they come to a halt: a foot left behind keeps its heel up until it steps home', () => {
  for (const seed of [0.1, 0.6])
    for (const yaw of [0, 1.57, 3]) {
      const locomotion = createFigureLocomotion(),
        DT = 1 / 60,
        a = { id: 'a', kind: 'human', active: true, x: 0, z: 0, px: 0, pz: 0, y: 0, yaw, turn: NaN, spin: 0, speed: 0, fwd: 0, side: 0, slope: 0, fixY: null, seed, phase: 0, hip: NaN, feet: null, footGround: null, lx: 0.1, pose: 'idle', move: null, striding: false, space: 's' }; // prettier-ignore
      a.move = locomotion.newMove(a, 0, 6, 4.6);
      for (let i = 0; i < 400; i++) {
        locomotion.travel(a, DT);
        locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0);
        assert.ok(a.hip > 0.86, `the hips at ${a.hip.toFixed(3)} after ${(i * DT).toFixed(1)} s`);
      }
    }
});

test('no joint of a walk or a run snaps from frame to frame, though the body is held up for a frame', () => {
  const DT = 1 / 60,
    DEG = 180 / Math.PI;
  for (const [pace, most, held] of [
    [1.1, 16, 0],
    [1.4, 16, 0],
    [1.4, 24, 1],
    [3.5, 24, 0],
  ])
    // prettier-ignore
    for (const at of held ? [170, 176, 181, 187, 193, 199] : [0]) {
      const locomotion = createFigureLocomotion({ gaitOf: () => 'march' }),
        a = { id: 'a', kind: 'human', active: true, x: 0, z: 0, px: 0, pz: 0, y: 0, yaw: 0, turn: NaN, spin: 0, speed: 0, fwd: 0, side: 0, slope: 0, fixY: null, seed: 0.3, phase: 0, hip: NaN, feet: null, footGround: null, lx: 0.1, pose: 'idle', move: null, striding: false, space: 's' }; // prettier-ignore
      a.move = locomotion.newMove(a, 0, pace * 7, 7);
      let was = null;
      for (let i = 0; i < 300; i++) {
        if (i < at || i >= at + held) locomotion.travel(a, DT);
        const { thighL, thighR, kneeL, kneeR } = locomotion.stride(a, DT, SIZE, 0, 0, 0, 0, 0, true, 0),
          now = [thighL, thighR, kneeL, kneeR].map(angle => angle * DEG);
        if (i > 120) {
          now.forEach((angle, k) => assert.ok(Math.abs(angle - was[k]) < most, `${pace} m/s: ${Math.abs(angle - was[k]).toFixed(0)} degrees in frame ${i}`)); // prettier-ignore
          if (pace < 2) assert.ok(Math.max(-now[0], -now[1]) < 40, `${pace} m/s: a thigh ${Math.max(-now[0], -now[1]).toFixed(0)} degrees up`);
        }
        was = now;
      }
    }
});

test('who stands shifts from leg to leg at times that never repeat, and not with their neighbour', () => {
  const shiftsOf = seed => {
    const at = [];
    let side = 0;
    for (let t = 0; t < 1800; t += 0.1) {
      const w = standingWeight(t, seed);
      assert.equal(w, standingWeight(t, seed));
      assert.ok(Math.abs(w) <= 1);
      if (Math.abs(w) > 0.3 && Math.sign(w) !== side) (at.push(t), (side = Math.sign(w)));
    }
    return at;
  };
  const one = shiftsOf(0.3),
    holds = one.slice(1).map((t, i) => t - one[i]);
  assert.ok(one.length > 40 && one.length < 100, `${one.length} shifts in half an hour`);
  assert.ok(Math.max(...holds) > 2 * Math.min(...holds), 'some holds are more than twice as long as others');
  const together = shiftsOf(0.31).filter(t => one.some(other => Math.abs(other - t) < 0.5)).length;
  assert.ok(together < one.length / 3, `${together} of ${one.length} shifts fall together`);
});
