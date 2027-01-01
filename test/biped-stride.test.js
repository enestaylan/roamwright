import assert from 'node:assert/strict';
import test from 'node:test';
import { createBipedStride } from 'roamwright/motion/walking/biped-stride.js';

const rig = { hipHeight: 1, thigh: 0.5, shin: 0.48, ankleHeight: 0.07, heelOffset: 0.04, ballOffset: 0.11 };
const foot = {
  reverseRoll: 0.4,
  response: 22,
  toeReleaseHeight: 0.04,
  sampleAhead: 0.14,
  toes: 0.17,
  edgeSlope: 0.55,
  maxSlopeAngle: 0.45,
  groundResponse: [24, 12],
  edgePace: [5.5, 4],
  stairSlope: 0.2,
  treadRange: [0.2, 0.6],
  stairMemory: 1,
  stairResponse: 4,
  stepClearance: [0.5, 0.2],
  settleSpeed: 1.3,
  settleLift: 0.045,
};
const pace = {
  baseStep: 0.45,
  stepGain: 0.25,
  runGain: 0.03,
  maxStep: 1.8,
  runFrom: 2.5,
  runFull: 3,
  hipResponse: [20, 20],
  idleRate: 1.2,
  runLean: 0.14,
  hipTurn: [0.07, 0.12],
  hipDrop: 0.04,
  hipDropAt: 0.2,
  standList: 0.055,
  standTurn: 0,
  armLag: 0.05,
  elbowLag: 0.1,
  armReach: [0.26, 0.5],
};
const walker = () => ({ x: 0, y: 0, z: 0, yaw: 0, fwd: 0, side: 0, spin: 0, slope: 0, phase: 0, hip: NaN, lx: 0.11, seed: 0.3 });
test('stride plants feet on ground, transitions to running and keeps independent solver scratch', () => {
  const stride = createBipedStride({ rig, foot, pace, ground: (x, z) => 2 + z * 0.1 });
  const flat = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const a = walker(),
    b = walker(),
    dt = 1 / 60;
  const step = (solve, actor) => solve(actor, dt, 1, 0, 0, 0, 0, 0, true, 0);
  const pose = step(stride, a);
  assert.equal(a.y, 2);
  assert.equal(pose.go, 0);
  assert.notEqual(step(flat, b), pose);
  for (let i = 0; i < 200; ++i) {
    a.fwd = i < 100 ? 1 : 4;
    a.z += a.fwd * dt;
    assert.equal(step(stride, a), pose);
    assert.ok(Object.values(pose).every(Number.isFinite));
  }
  assert.ok(pose.run > 0.99); // the trunk and arms come into a run in a second or so
  assert.ok(a.y > 2);
  assert.equal(b.y, 0);
});

test('a walker sets off from a stand with half a step, not a lunge', () => {
  const stride = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const a = walker(),
    dt = 1 / 60;
  let widest = 0,
    lowest = Infinity;
  for (let i = 0; i < 240; ++i) {
    a.fwd = Math.min(1.5, (i * dt) / 0.6); // gathering pace over the first half second, as someone setting off does
    a.z += a.fwd * dt;
    stride(a, dt, 1, 0, 0, 0, 0, 0, true, 0);
    widest = Math.max(widest, Math.abs(a.feet[0] - a.feet[1]));
    if (i > 5) lowest = Math.min(lowest, a.hip);
  }
  // a walking step at this pace spreads the feet about 0.9 of a hip's height; the first must not be half as long again,
  // nor drop the hips to reach it
  assert.ok(widest < 1.05, `the feet spread ${widest.toFixed(2)}`);
  assert.ok(lowest > rig.hipHeight - 0.1, `the hips sank to ${lowest.toFixed(2)}`);
});

test('a walker in soft ground treads its sinkIn under the surface, standing and walking', () => {
  const stride = createBipedStride({ rig, foot, pace, ground: (x, z) => 2 + z * 0.1 });
  const a = { ...walker(), sinkIn: 0.3 },
    dt = 1 / 60;
  stride(a, dt, 1, 0, 0, 0, 0, 0, true, 0);
  assert.ok(Math.abs(a.y - 1.7) < 1e-9);
  for (let i = 0; i < 120; ++i) {
    a.fwd = 1;
    a.z += a.fwd * dt;
    stride(a, dt, 1, 0, 0, 0, 0, 0, true, 0);
  }
  assert.ok(Math.abs(a.y - (2 + a.z * 0.1 - 0.3)) < 0.05);
});

test('a walker who ducks on a steep stair keeps the high knee from folding under their hips', () => {
  const tread = 0.33,
    riser = 0.25,
    height = (_x, z) => -riser * Math.max(0, Math.min(9, Math.floor(z / tread))),
    stride = createBipedStride({ rig, foot, pace, ground: height }),
    a = walker(),
    dt = 1 / 30;
  let bent = 0,
    transfers = 0,
    depthAt = 0;
  for (let i = 0; i < 115; i++) {
    a.fwd = Math.min(1.35, i * dt * 2);
    a.z += a.fwd * dt;
    a.slope = a.z < 9 * tread ? -riser / tread : 0;
    const { kneeL, kneeR } = stride(a, dt, 1.33, 0.17, -0.26, 0, 0, 0, true, 0);
    const upperLeft = a.feet[11] > a.feet[12];
    if (a.feet[upperLeft ? 5 : 4] > 0.004 || Math.abs(a.feet[11] - a.feet[12]) < riser * 0.9) continue;
    const knee = Math.abs(upperLeft ? kneeL : kneeR);
    if (knee > bent) {
      bent = knee;
      depthAt = a.z;
    }
    transfers++;
  }
  assert.ok(transfers >= 4, 'the sample includes transferring weight across two treads');
  assert.ok(bent < 2.14, `the higher knee folds ${((bent * 180) / Math.PI).toFixed(1)}° at ${depthAt.toFixed(2)} m`);
});

test('mixed backward and sideways steps keep cadence and release one foot at a time', () => {
  const solve = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const dt = 1 / 60;
  for (const sign of [-1, 1]) {
    const a = walker();
    a.fwd = -0.35;
    a.side = 0.65;
    let lastPhase = a.phase,
      planted = 0,
      maximum = 0;
    const lifts = [0, 0];
    for (let i = 0; i < 150; i++) {
      a.x += sign * a.side * dt;
      a.z += a.fwd * dt;
      const x = a.feet && a.feet[18];
      const wasDown = a.feet && a.feet[4] === 0;
      const pose = solve(a, dt, 1, 0, 0, 0, 0, 0, true, 0, undefined, sign * a.side);
      assert.ok(a.phase > lastPhase);
      lastPhase = a.phase;
      assert.ok(a.feet[18] - a.feet[19] < 2 * a.lx);
      maximum = Math.max(maximum, Math.abs(pose.lateralL), Math.abs(pose.lateralR));
      for (let foot = 0; foot < 2; foot++) if (a.feet[4 + foot] > 0.015) lifts[foot]++;
      if (i > 45 && wasDown && a.feet[4] === 0 && Math.abs(a.feet[18] - x + sign * a.side * dt) < 1e-6) planted++;
    }
    assert.ok(planted > 35, 'the supporting foot holds its world position');
    assert.ok(lifts.every(n => n > 15));
    assert.ok(maximum > 0.1 && maximum < 0.5);
    a.fwd = a.side = 0;
    for (let i = 0; i < 60; i++) solve(a, dt, 1, 0, 0, 0, 0, 0, true, 0);
    assert.deepEqual(a.feet.slice(18, 20), [0, 0]);
  }
});

test('a quick sidestep covers ground without twice the normal footfall rate', () => {
  const solve = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const a = walker();
  a.fwd = 0;
  a.side = 2;
  let steps = 0;
  for (let i = 0; i < 120; i++) {
    const wasAirborne = a.feet && a.feet[4] > 0;
    a.x += a.side / 60;
    solve(a, 1 / 60, 1, 0, 0, 0, 0, 0, true, 0, undefined, a.side);
    if (wasAirborne && a.feet[4] === 0) steps++;
  }
  // Count one foot for two seconds to get both feet's cadence per second.
  assert.ok(steps >= 3 && steps <= 5, String(steps));
});

test('the arms swing on smoothly past a foot that is lifted before its time', () => {
  const stride = createBipedStride({ rig, foot, pace, ground: () => 0 }),
    dt = 1 / 60;
  for (const seed of [0.05, 0.3, 0.7, 0.9]) {
    const a = { ...walker(), seed };
    let arms = 0,
      speed = 0;
    for (let i = 0; i < 90; i++) {
      // off backwards and to a side, faster than the stride's eased length: a foot is left behind
      a.fwd = -Math.min(1.1, i / 20);
      a.side = 0.35 * Math.min(1, i / 20);
      a.z += a.fwd * dt;
      a.x += a.side * dt;
      const pose = stride(a, dt, 1, 0, 0, 0, 0, 0, true, 0),
        now = (pose.arms - arms) / dt;
      if (i > 5) assert.ok(Math.abs(now - speed) < 1.5, `${seed}: the arms jump by ${(now - speed).toFixed(1)} a second in frame ${i}`);
      [arms, speed] = [pose.arms, now];
    }
  }
});
