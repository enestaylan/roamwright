import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createCloakState,
  distalLagTime,
  solveCollapseBiomechanics,
  solveCollapseReaction,
  solveEquineBearing,
  stepCloakBillow,
  stepGestureSprings,
} from 'roamwright/motion/bodies/action-dynamics.js';
import { createBipedStride } from 'roamwright/motion/walking/biped-stride.js';
import {
  createCurvedPath,
  createMomentumState,
  planCurvedPath,
  resetMomentumState,
  sampleCurvedPath,
  stepLocomotionMomentum,
} from 'roamwright/motion/walking/path-steering.js';
import { stepRig } from 'roamwright/motion/animals/quadruped.js';
import { makeRig } from 'roamwright/motion/animals/quadruped-rig.js';

const rig = { hipHeight: 1, thigh: 0.5, shin: 0.48, ankleHeight: 0.07, heelOffset: 0.04, ballOffset: 0.11 };
const foot = {
  reverseRoll: 0.4,
  response: 22,
  toeReleaseHeight: 0.04,
  sampleAhead: 0.14,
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

const walker = () => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  fwd: 0,
  side: 0,
  spin: 0,
  slope: 0,
  phase: 0,
  hip: NaN,
  lx: 0.11,
  seed: 0.3,
});

test('curved path bows from initial heading, skirts stationary actors, and hits exact endpoints', () => {
  const path = planCurvedPath(0, 0, 0, 8, Math.PI / 2, { rolling: true }, createCurvedPath());
  assert.equal(path.curved, true);
  assert.ok(path.entryBow > 0.1);

  const start = sampleCurvedPath(path, 0, null, null, 1 / 60);
  assert.equal(start.x, 0);
  assert.equal(start.z, 0);

  const mid = sampleCurvedPath(path, 0.33, null, null, 1 / 60);
  assert.ok(mid.x > 0.15 && mid.x < 0.9);

  const end = sampleCurvedPath(path, 1, null, null, 1 / 60);
  assert.equal(end.x, 0);
  assert.equal(end.z, 8);

  // Stationary actor standing right on the straight chord at z = 4 triggers ~0.75 m personal-space arc.
  const straightPath = planCurvedPath(0, 0, 0, 8, 0, {}, createCurvedPath());
  const bystander = { x: 0.02, z: 4, stationary: true };
  const self = { x: 0, z: 0 };
  let maxClearance = 0;
  for (let i = 0; i <= 60; i++) {
    const s = i / 60;
    const sample = sampleCurvedPath(straightPath, s, [bystander], self, 1 / 60, {
      personalRadius: 0.75,
      seed: 0.7,
      isObstacle: o => o.stationary,
    });
    if (Math.abs(sample.z - 4) < 0.25) {
      maxClearance = Math.max(maxClearance, Math.abs(sample.x - bystander.x));
    }
    if (i === 60) {
      assert.equal(sample.x, 0);
      assert.equal(sample.z, 8);
    }
  }
  assert.ok(maxClearance > 0.45);

  // Backwards moves remain strictly straight.
  const backPath = planCurvedPath(0, 0, 0, -1.2, 0, { backwards: true });
  assert.equal(backPath.curved, false);
});

test('a way round that is shut on one side is taken on the other, gone over to step by step', () => {
  const path = planCurvedPath(0, 0, 0, 8, 0, {}, createCurvedPath()),
    bystander = { x: 0.02, z: 4 },
    WALL = 0.3; // metres from the straight way, on each side in turn
  for (const side of [1, -1]) {
    planCurvedPath(0, 0, 0, 8, 0, {}, path);
    let last = 0,
      most = 0,
      aside = 0;
    for (let i = 1; i <= 90; i++) {
      const { x } = sampleCurvedPath(path, i / 90, [bystander], {}, 1 / 30, {
        personalRadius: 0.75,
        seed: 0.7,
        canPass: at => at * side < WALL,
      });
      most = Math.max(most, Math.abs(x - last));
      aside = Math.max(aside, -x * side);
      last = x;
    }
    assert.equal(last, 0);
    assert.ok(most < 0.12, `went ${most} m aside in one frame`);
    assert.ok(aside > 0.4, `kept ${aside} m clear`);
  }
});

test('locomotion momentum computes centripetal turn banking, push-off lean, and halt compression', () => {
  const mom = createMomentumState();
  const dt = 1 / 60;

  // Accelerate into a right-hand turn (forwardSpeed > 0, yawRate > 0 -> inward bankRoll < 0).
  let out;
  for (let i = 0; i < 20; i++) {
    const speed = Math.min(3.2, (i + 1) * 0.22);
    out = stepLocomotionMomentum(mom, speed, 0, 1.4, dt);
  }
  assert.ok(out.bankRoll < -0.04);
  assert.ok(out.leanPitch > 0.01);

  // Brake briskly to a halt -> hip compression settle dips below zero, then recovers to zero.
  let minHipDrop = 0;
  for (let i = 0; i < 30; i++) {
    const speed = Math.max(0, 3.2 - (i + 1) * 0.45);
    out = stepLocomotionMomentum(mom, speed, 0, 0, dt);
    minHipDrop = Math.min(minHipDrop, out.hipDrop);
  }
  assert.ok(minHipDrop < -0.008);

  for (let i = 0; i < 90; i++) out = stepLocomotionMomentum(mom, 0, 0, 0, dt);
  assert.ok(Math.abs(out.bankRoll) < 1e-3);
  assert.ok(Math.abs(out.hipDrop) < 2e-3);

  resetMomentumState(mom);
  assert.equal(mom.initialized, false);
});

test('biped stride drives alternating pivot steps in place and adapts to uphill and downhill slopes', () => {
  const solve = createBipedStride({ rig, foot, pace, ground: () => 0 });
  const pivoter = walker();
  pivoter.spin = 1.6;
  const dt = 1 / 60;

  let maxLiftL = 0;
  let maxLiftR = 0;
  let maxBearing = 0;
  for (let i = 0; i < 90; i++) {
    pivoter.yaw += pivoter.spin * dt;
    const pose = solve(pivoter, dt, 1, 0, 0, 0, 0, 0, true, 0);
    maxLiftL = Math.max(maxLiftL, pivoter.feet[4]);
    maxLiftR = Math.max(maxLiftR, pivoter.feet[5]);
    maxBearing = Math.max(maxBearing, Math.abs(pose.bearing));
    assert.ok(pose.turnActive > 0.5);
  }
  assert.ok(maxLiftL > 0.03, 'left foot lifts during in-place turn');
  assert.ok(maxLiftR > 0.03, 'right foot lifts during in-place turn');
  assert.ok(maxBearing > 0.25, 'hips shift over bearing foot during pivot steps');

  // Compare flat, uphill, and downhill walking biomechanics.
  const flatWalker = walker();
  const upWalker = walker();
  const downWalker = walker();
  upWalker.slope = 0.28;
  downWalker.slope = -0.28;

  let flatHip = 0,
    downHip = 0,
    upLean = 0,
    downLean = 0;
  for (let i = 0; i < 60; i++) {
    for (const w of [flatWalker, upWalker, downWalker]) {
      w.fwd = 1.4;
      w.z += w.fwd * dt;
    }
    solve(flatWalker, dt, 1, 0, 0, 0, 0, 0, false, 0);
    flatHip = flatWalker.hip;
    const upStep = solve(upWalker, dt, 1, 0, 0, 0, 0, 0, false, 0);
    upLean = upStep.slopeLean;
    const downStep = solve(downWalker, dt, 1, 0, 0, 0, 0, 0, false, 0);
    downLean = downStep.slopeLean;
    downHip = downWalker.hip;
  }
  assert.ok(upLean > 0.08, 'uphill walking leans trunk forward');
  assert.ok(downLean < 0, 'downhill walking checks trunk back over braking heel');
  assert.ok(downHip < flatHip - 0.03, 'downhill walking absorbs impact with bent knees');
});

test('quadruped rig wheels cleanly in place, banks into fast turns, and animates living equine bearing', () => {
  const joints = Array.from({ length: 30 }, () => [0, 1.0, 0]);
  joints[1] = [0, 1.0, -0.5];
  joints[2] = [0, 1.05, 0.5];
  const legBases = [
    [10, -0.18, 0.5],
    [14, 0.18, 0.5],
    [18, -0.18, -0.5],
    [22, 0.18, -0.5],
  ];
  const feet = [];
  for (const [b, x, z] of legBases) {
    joints[b] = [x, 0.95, z];
    joints[b + 1] = [x, 0.62, z - 0.04];
    joints[b + 2] = [x, 0.32, z + 0.02];
    joints[b + 3] = [x, 0.1, z + 0.03];
    feet.push([x, 0, z + 0.04]);
  }
  const options = {
    crouch: 0.04,
    fore: { glide: 0.1, heel4: 0.4, fold4: 0.6, sink: 0.15 },
    hind: { glide: 0, paired: true, thigh: 0.55, heel3: 0.25, heel4: 0.4, fold3: 0.1, fold4: 0.6, sink: 0.15 },
    gaits: [
      {
        name: 'walk',
        falls: [0.25, 0.75, 0, 0.5],
        keys: [
          [0.1, 0.6, [0.8, 0.78], [-0.02, -0.03], [0.05, 0.05], [0.8, 0.4], 0.02],
          [1, 1.8, [0.55, 0.5], [-0.02, -0.03], [0.1, 0.1], [1.1, 0.7], 0.04],
        ],
      },
      { name: 'gallop', falls: [0.4, 0.52, 0, 0.12], keys: [[0.8, 1.8, [0.4, 0.4], [0.06, 0.06], [0.2, 0.18], [1.5, 1.1], 0.12]] },
    ],
  };
  const qRig = makeRig(joints, feet, options);
  const placement = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null };
  const dt = 1 / 60;

  // Wheeling in place lifts hooves to follow yaw without moving forward.
  let liftedSteps = 0;
  for (let i = 0; i < 45; i++) {
    placement.yaw += 1.5 * dt;
    stepRig(qRig, placement, dt);
    for (const leg of qRig.legs) if (leg.air) liftedSteps++;
  }
  assert.ok(qRig.yawRate > 0.8);
  assert.ok(liftedSteps > 4, 'wheeling mount steps hooves around turn');

  // Galloping around a curve banks torso inward.
  for (let i = 0; i < 45; i++) {
    placement.yaw += 0.9 * dt;
    placement.x += Math.sin(placement.yaw) * 5.5 * dt;
    placement.z += Math.cos(placement.yaw) * 5.5 * dt;
    stepRig(qRig, placement, dt);
  }
  assert.ok(qRig.bank < -0.03, 'galloping mount banks inward into right turn');

  const bearing = solveEquineBearing({
    timeSeconds: 4.2,
    seed: 2.3,
    still: 1,
    brisk: 0,
    run: 0,
    yawRate: 0.8,
    turnLead: 0.5,
    restWeight: 0.8,
    restSide: 1,
  });
  assert.ok(bearing.neckYaw > 0.15 && bearing.headYaw > 0.1, 'neck and head lead rein turn');
  assert.notEqual(bearing.earLeftPitch, bearing.earRightPitch, 'ears move asynchronously');
});

test('cloak billow, action curves, and collapse biomechanics remain bounded and grounded', () => {
  const cloak = createCloakState();
  let billow;
  for (let i = 0; i < 30; i++) {
    billow = stepCloakBillow(
      cloak,
      {
        basePitch: 0.08,
        yawRate: 1.5,
        sideVelocity: 0.6,
        lateralAccel: 2.2,
        headwind: 3.0,
        crosswind: 2.5,
        gust: 0.8,
        timeSeconds: i / 60,
        seed: 0.4,
      },
      1 / 60,
    );
  }
  assert.ok(billow.pitchX > 0.15);
  assert.ok(Math.abs(billow.rollZ) > 0.02);
  assert.ok(Math.abs(billow.yawY) > 0.02);

  // Leaning forward, a cape lies on the back and hangs plumb below the seat; it is not carried out behind.
  const bowing = createCloakState();
  let bowed;
  for (let i = 0; i < 90; i++) bowed = stepCloakBillow(bowing, { basePitch: 0.05, trunkLean: 0.05, waistBend: 0.45 }, 1 / 60);
  assert.ok(bowed.pitchX < 0.1, `the cape stands off a bowing back by ${bowed.pitchX.toFixed(2)}`);
  assert.ok(bowed.lowPitchX < -0.3, `its lower part hangs ${bowed.lowPitchX.toFixed(2)} from the back's line`);

  // Action curve: exact boundaries, early wind-up dip, and late overshoot settle.
  assert.ok(distalLagTime(0.5, 0.08) < 0.5);

  const gVal = new Float32Array(3),
    gVel = new Float32Array(3),
    gTgt = new Float32Array([1, -0.5, 0.4]);
  for (let i = 0; i < 60; i++) stepGestureSprings(gVal, gVel, gTgt, 3, 1 / 60, 8);
  assert.ok(Math.abs(gVal[0] - 1) < 0.05);

  // Collapse buckles knees and drops pelvis early before pitching horizontal, then settles cleanly at lie = 1.
  const early = solveCollapseBiomechanics(0.3, 1.4, 1, 0.7, {});
  assert.ok(early.trunkPitchShare < 0.2, 'torso stays mostly upright while knees buckle first');
  assert.ok(early.hipCollapseDrop < -0.35, 'hips drop downward during knee-first collapse');
  assert.ok(early.leadKneeBend > early.trailKneeBend, 'knees buckle asymmetrically');

  const settled = solveCollapseBiomechanics(1, 0, 1, 0.7, {});
  assert.equal(settled.trunkPitchShare, 1);
  assert.equal(settled.hipCollapseDrop, 0);

  const reaction = solveCollapseReaction(0.35, 0.55, 0, 0.6, {});
  assert.ok(reaction.hipSink < -0.1);
  assert.notEqual(reaction.armLeft, reaction.armRight);
});

test('a cloak under a slung sword stays on the back in a wind, and is pressed there without a snap', () => {
  const state = {
      pitchX: 0.05,
      pitchVel: 0,
      rollZ: 0,
      rollVel: 0,
      yawY: 0,
      yawVel: 0,
      lowPitchX: 0,
      lowPitchVel: 0,
      lowRollZ: 0,
      lowRollVel: 0,
    },
    wind = { basePitch: 0.05, headwind: 9, gust: 0.5 };
  let was = 0;
  for (let i = 0; i < 120; i++) was = stepCloakBillow(state, wind, 1 / 60).pitchX;
  assert.ok(was > 0.25, `free, it rises: ${was}`);
  for (let i = 0; i < 60; i++) {
    const { pitchX } = stepCloakBillow(state, { ...wind, slung: true }, 1 / 60);
    assert.ok(was - pitchX < 0.05, `${was} to ${pitchX}`);
    was = pitchX;
  }
  assert.ok(was < 0.07, `held, it does not: ${was}`);
  assert.ok(state.lowPitchX < 0.01);
});
