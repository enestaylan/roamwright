import assert from 'node:assert/strict';
import test from 'node:test';
import { bipedCycleStride, createBipedCycle } from 'roamwright/motion/walking/biped-cycle.js';

const rig = { hipHeight: 1.03, thigh: 0.5, shin: 0.46, ankleHeight: 0.08, heelOffset: 0.06, ballOffset: 0.18, rigidSole: true };
const sample = createBipedCycle({ rig });
const stride = (length, grade, speed, run = 0) =>
  Object.assign(bipedCycleStride(), { stride: length, grade, speed, run, hipHeight: rig.hipHeight });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);

test('the posed heel or toe stays on its contact point through support on a grade', () => {
  for (const [speed, run, length] of [
    [0.3, 0, 1.1],
    [0.45, 0, 1.35],
    [1.1, 1, 2],
  ])
    for (const grade of [-0.2, 0, 0.2]) {
      const slope = -Math.atan(grade),
        spots = []; // where each planted foot's flat sole would lie, carried back by the stride's own travel
      for (let i = 0; i < 100; i++) {
        const phase = i / 100,
          { hipHeight, left, right } = sample(phase, stride(length, grade, speed, run));
        for (const [p, leg] of [
          [phase, left],
          [(phase + 0.5) % 1, right],
        ]) {
          const shin = leg.thigh + leg.knee,
            pitch = shin + leg.foot,
            ankleZ = -rig.thigh * Math.sin(leg.thigh) - rig.shin * Math.sin(shin),
            ankleY = hipHeight - rig.thigh * Math.cos(leg.thigh) - rig.shin * Math.cos(shin);
          if (!leg.down) continue;
          close(ankleY, leg.height);
          close(ankleZ, leg.forward);
          const toe = pitch > slope + 1e-8,
            offset = toe ? rig.ballOffset : -rig.heelOffset,
            z = ankleZ - rig.ankleHeight * Math.sin(pitch) + offset * Math.cos(pitch),
            y = ankleY - rig.ankleHeight * Math.cos(pitch) - offset * Math.sin(pitch);
          close(y, grade * z);
          spots.push(z + p * length - offset * Math.cos(slope));
        }
      }
      for (const spot of spots) close(spot, spots[0]);
    }
});
test('phase wraps and sampling independent figures in another order preserves the pose', () => {
  const pose = phase => sample(phase, stride(1.2, 0.1, 0.45));
  const result = pose(0.25),
    expected = structuredClone(result);
  pose(0.83);
  assert.equal(pose(-0.75), result);
  assert.deepEqual(result, expected);
  assert.deepEqual(pose(1.25), expected);
});
test("a walker's hips vault over the bearing leg and the swing heel kicks up early, the foot then passing low", () => {
  const hips = [],
    air = [];
  for (let i = 0; i < 100; i++) {
    const { hipHeight, left } = sample(i / 100, stride(1.36, 0, 0.45));
    hips.push(hipHeight);
    air.push(left.height);
  }
  const low = hips.indexOf(Math.min(...hips));
  assert.ok(hips[25] > Math.max(...hips) - 0.002, 'the hips are highest at mid stance');
  assert.ok(hips[25] > hips[low] + 0.02, 'and vault some centimetres');
  assert.ok(low % 50 <= 12 || low % 50 >= 45, 'lowest as the weight changes feet, not ' + low);
  const swing = air.slice(60),
    peak = swing.indexOf(Math.max(...swing));
  assert.ok(peak < 16, 'the heel kicks up in the first part of the swing, not at ' + (60 + peak));
  assert.ok(air[80] < air[60 + peak] - 0.08, 'the foot passes low under the body');
});
