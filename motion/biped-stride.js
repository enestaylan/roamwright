/**
 * Stateful foot placement and leg poses for bipeds moving over sampled ground.
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../math/scalar.js';
import { ankleOffset, solePitch, solveBipedLeg } from './biped-leg.js';

const TURN_CYCLES_PER_RADIAN = 0.56;
const TURN_DUTY = 0.58;

/**
 * Create a stride solver for a rig and motion profile. The ground callback takes
 * world X/Z coordinates and returns the surface height. Pass elapsed seconds to
 * the solver on each update. It stores foot contacts on the actor and reuses the
 * returned pose, so copy any values needed after the next call.
 */
export function createBipedStride({ rig, foot, pace, ground }) {
  const reach = rig.thigh + rig.shin - 0.0005;
  const _leg = [0, 0],
    _ankle = [0, 0];
  // What the legs do this frame, filled by stride(): thigh and knee angles, how far the figure's origin rides above the ground,
  // the measure of the stride the arms and trunk swing to, the hips' own turn (to the right is less) and list (the left side
  // down is more), each sole's pitch against the trunk the legs are solved in (toes down is more), how far its toes bend up to
  // stay on the ground, the roll both soles take on cross-slopes, plus pivot-step and slope-adaptation diagnostics.
  const step = {
    thighL: 0,
    kneeL: 0,
    thighR: 0,
    kneeR: 0,
    rise: 0,
    swing: 0,
    arms: 0,
    go: 0,
    run: 0,
    bearing: 0,
    lean: 0,
    turn: 0,
    list: 0,
    soleL: 0,
    soleR: 0,
    toesL: 0,
    toesR: 0,
    roll: 0,
    turnStepPhase: 0,
    turnActive: 0,
    slopeLean: 0,
    kneeAbsorb: 0,
  };

  // One foot (0 the left, 1 the right) at share u of its stride, kept in actor.feet as how far forward of the middle it is and how
  // high. Striding, a foot on the ground stays where it was set down, so it is carried back as the body goes forward, and a foot
  // in the air swings from where it left the ground to where it will land; `drift` makes it leave and meet the ground moving as
  // the ground does. Turning in place (`turnGo > 0.02` while not striding), the feet alternate distinct pivot steps. Standing still,
  // a foot that is not where the pose wants it steps there (`mayStep`: one foot at a time).
  function footAt(
    actor,
    i,
    u,
    duty,
    landing,
    drift,
    lift,
    gone,
    striding,
    stance,
    mayStep,
    turnGo,
    uTurn,
    pivotTarget,
    pivotLift,
    deltaSeconds,
  ) {
    const feet = actor.feet;
    let air = 0;
    if (striding) {
      const back = gone < 0;
      if (u < duty) {
        feet[i] -= gone;
        feet[i + 2] = feet[i];
      } else {
        const s = back ? 1 - (u - duty) / (1 - duty) : (u - duty) / (1 - duty),
          s2 = s * s,
          s3 = s2 * s;
        feet[i] = feet[i + 2] + (landing - feet[i + 2]) * (3 * s2 - 2 * s3) + drift * (2 * s3 - 3 * s2 + s);
        air = lift * Math.sin(Math.PI * Math.pow(s, 0.8));
      }
    } else if (turnGo > 0.02) {
      if (uTurn < TURN_DUTY) {
        feet[i] += (stance - feet[i]) * Math.min(1, deltaSeconds * 3.2);
        feet[i + 2] = feet[i];
      } else {
        const s = (uTurn - TURN_DUTY) / (1 - TURN_DUTY),
          eased = s * s * (3 - 2 * s);
        feet[i] = lerp(feet[i + 2], pivotTarget, eased);
        air = pivotLift * Math.sin(Math.PI * Math.pow(s, 0.82));
      }
    } else {
      const off = stance - feet[i];
      if (mayStep) feet[i] += clamp(off, -foot.settleSpeed * deltaSeconds, foot.settleSpeed * deltaSeconds);
      air = mayStep ? Math.min(foot.settleLift, Math.abs(off) * 0.45) : 0;
      feet[i + 2] = feet[i];
    }
    feet[i + 4] += (air - feet[i + 4]) * Math.min(1, deltaSeconds * 22);
  }
  const fraction = x => ((x % 1) + 1) % 1;
  const GROUND_KEPT = 0.04, // metres a foot's spot may move before the ground under it is looked up again
    GROUND_FRESH = 30; // and lookups it is kept for at most, so that a floor raised under someone standing still is found
  // The ground at (x, z) under foot k (0 left, 1 right; 2 and 3 under their toes) of actor a, looked up again only once the foot
  // has moved (or now and then): a planted or standing foot keeps its height, and no number is made for the garbage each frame
  // (a.footGround: x, z, y and the lookups since, a spot). A foot in soft ground (a.sinkIn, metres: snow, mud) treads that far
  // under its surface, so that the legs go down into it rather than walking on top.
  function groundUnder(actor, k, x, z) {
    const g = actor.footGround || (actor.footGround = new Float64Array(16).fill(NaN)),
      i = k * 4;
    if (!(Math.abs(x - g[i]) <= GROUND_KEPT && Math.abs(z - g[i + 1]) <= GROUND_KEPT && g[i + 3] < GROUND_FRESH)) {
      g[i] = x;
      g[i + 1] = z;
      g[i + 2] = ground(x, z) - (actor.sinkIn || 0);
      g[i + 3] = 0;
    }
    g[i + 3]++;
    return g[i + 2];
  }
  // A step's length on a stair: one tread, as far as actor a is on one (kept with the feet: how far on a stair, its tread in
  // metres, and the seconds since an edge of it was seen); `len` otherwise, the walk's own, which a stair's is never longer than.
  function treadStep(actor, len, h) {
    const feet = actor.feet;
    return feet && feet[13] > 0.01 ? lerp(len, Math.min(len, feet[14] / h), feet[13]) : len;
  }
  // Notes a step's edge of `riser` metres seen under a foot: on a climb or a descent it is a stair's, whose tread is the riser
  // over the slope walked.
  function stairSeen(actor, riser) {
    const steep = Math.abs(actor.slope),
      feet = actor.feet;
    if (steep < foot.stairSlope) return;
    feet[14] += (clamp(riser / steep, foot.treadRange[0], foot.treadRange[1]) - feet[14]) * 0.25;
    feet[15] = foot.stairMemory;
  }
  // The legs of someone on their feet this frame, written into `step`. lean: the trunk's lean forward; sink: how far the pose
  // lowers the hips; hipZ: how far it shifts them forward; stanceL, stanceR: where the pose plants each foot, forward of the
  // middle; free: standing on open ground (the ground under each foot is then looked up, and a.y set between them); list: how
  // far the hips list as their owner stands with the weight on one leg (the left side down is more).
  function stride(actor, deltaSeconds, h, lean, sink, hipZ, stanceL, stanceR, free, list, strideScale = 1, liftScale = 1, hipScale = 1) {
    const v = actor.fwd / h,
      speed = Math.abs(v),
      absSpin = Math.abs(actor.spin || 0),
      slopeVal = actor.slope || 0,
      uphill = clamp(slopeVal, 0, 0.65),
      downhill = clamp(-slopeVal, 0, 0.65),
      go = sstep(0.06, 0.5, speed), // how much of a forward/backward stride the legs take
      run = sstep(pace.runFrom, pace.runFull, speed),
      sideShuffle = 0.45 * sstep(0.15, 0.7, actor.side / h),
      shuffle = Math.max(go, sideShuffle),
      striding = shuffle > 0.02,
      turnGo = striding ? 0 : (1 - go) * sstep(0.2, 1.25, absSpin), // alternating pivot footsteps when turning on the spot
      slopeStrideFactor = 1 - 0.44 * clamp(uphill * 2.3, 0, 1) - 0.34 * clamp(downhill * 2.1, 0, 1),
      len = treadStep(actor, Math.min(pace.maxStep, pace.baseStep + pace.stepGain * speed) * strideScale * slopeStrideFactor, h),
      duty = lerp(pace.walkDuty, pace.runDuty, run),
      sweep = 2 * len * duty * go,
      lift = (lerp(pace.walkLift, pace.runLift, run) * liftScale + uphill * len * 0.56 + downhill * len * 0.16) * shuffle,
      // Uphill climbers lean forward into the grade; downhill walkers stay upright/checked back over braking heels.
      slopeLean = go * (clamp(uphill * 0.46, 0, 0.22) - clamp(downhill * 0.18, 0, 0.08)),
      tip = run * go * pace.runLean + slopeLean;
    // each foot: where it is forward of the middle, where it left the ground, how high it is, its sole's pitch in the stride
    // and the pitch of the ground it stands on; then the roll of both, and the ground each foot goes by (metres),
    // stair blend/tread/memory (13..15), and pivot-turn step phase + active flag (16..17).
    if (!actor.feet) actor.feet = [stanceL, stanceR, stanceL, stanceR, 0, 0, 0, 0, 0, 0, 0, NaN, NaN, 0, 0.3, 0, 0, 0];
    const feet = actor.feet;
    if (striding && !actor.striding) {
      // Setting off from a stand, the first step is half a step: one foot is in the middle of its time on the ground, where it
      // stands under the body, and the other in the middle of its swing. Were the standing foot at the start of its time on the
      // ground instead, it would stay planted for a whole step's worth of the body's travel from under the hips, not from ahead
      // of them, and the figure would set off in a lunge a metre long with its hips dropped to reach it.
      const swinging = actor.seed > 0.5 ? 0 : 1;
      actor.phase = TAU * (duty / 2 + (swinging === 0 ? 0.5 : 0));
      feet[swinging + 2] = 2 * feet[swinging]; // the swing is half done: it left the ground as far behind where it is as it will land ahead
    }
    actor.striding = striding;

    const turningNow = turnGo > 0.02 ? 1 : 0;
    if (turningNow && !feet[17]) {
      feet[16] = fraction(TURN_DUTY - 0.46 + (actor.seed > 0.5 ? 0.5 : 0));
    }
    feet[17] = turningNow;
    if (turningNow) {
      feet[16] = fraction(feet[16] + absSpin * deltaSeconds * TURN_CYCLES_PER_RADIAN);
    }

    actor.phase += striding ? (Math.PI * deltaSeconds * (v + (1 - go) * (actor.side / h) * 1.4)) / len : deltaSeconds * pace.idleRate;
    lean += tip;
    const uL = fraction(actor.phase / TAU),
      uR = fraction(uL + 0.5),
      uTurnL = feet[16],
      uTurnR = fraction(uTurnL + 0.5),
      spinSign = (actor.spin || 0) >= 0 ? 1 : -1,
      pivotLift = (0.048 + 0.028 * turnGo) * liftScale * turnGo,
      pivotTargetL = stanceL + 0.055 * spinSign * turnGo * strideScale,
      pivotTargetR = stanceR - 0.045 * spinSign * turnGo * strideScale,
      sinL = Math.sin(lean),
      cosL = Math.cos(lean),
      hipAt = rig.hipHeight * sinL + hipZ, // the hips forward of the point between the feet; a stride is taken under them
      // a walker's foot is planted as far ahead of the hips as it will leave the ground behind them; a runner's lands nearer
      // under them, the knee still bent, and pushes off further behind (`runLanding`: the share of the foot's time on the ground
      // spent ahead of the hips at a full run), so the leg never reaches out straight before the foot comes down
      plantAhead = lerp(0.5, pace.runLanding ?? 0.5, run),
      landing = hipAt * go + (v < 0 ? -sweep : sweep) * plantAhead,
      // the swinging foot is drawn back to meet the ground moving as the ground does; over a run's long flight that pull, at
      // full strength, first throws the foot far out ahead of where it lands (`runRetract`: the share of it kept at a full run)
      drift = (((v < 0 ? sweep : -sweep) * (1 - duty)) / duty) * lerp(1, pace.runRetract ?? 1, run),
      gone = (actor.fwd * deltaSeconds) / h,
      leftFirst = Math.abs(stanceL - feet[0]) >= Math.abs(stanceR - feet[1]); // of two feet out of place, the one further out steps first
    footAt(
      actor,
      0,
      uL,
      duty,
      landing,
      drift,
      lift,
      gone,
      striding,
      stanceL,
      leftFirst || Math.abs(stanceR - feet[1]) < 0.03,
      turnGo,
      uTurnL,
      pivotTargetL,
      pivotLift,
      deltaSeconds,
    );
    footAt(
      actor,
      1,
      uR,
      duty,
      landing,
      drift,
      lift,
      gone,
      striding,
      stanceR,
      !leftFirst || Math.abs(stanceL - feet[0]) < 0.03,
      turnGo,
      uTurnR,
      pivotTargetR,
      pivotLift,
      deltaSeconds,
    );
    // the hips turn with the leg that leads and drop on the side of the one in the air, which carries each leg's joint forward
    // or back and up or down: the legs are solved from where their joints then are, so the feet stay where they are planted
    const pivotTurn = (clamp((actor.spin || 0) * 0.04, -0.085, 0.085) + Math.cos(TAU * uTurnL) * 0.035) * turnGo * hipScale,
      pivotList = -Math.cos(TAU * (uTurnL - TURN_DUTY / 2)) * turnGo * pace.hipDrop * 0.78 * hipScale,
      pivotBearing = Math.cos(TAU * (uTurnL - TURN_DUTY / 2)) * turnGo * 0.85,
      turn = Math.cos(TAU * uL) * go * lerp(pace.hipTurn[0], pace.hipTurn[1], run) * hipScale + pivotTurn,
      listed = list * (1 - turnGo) - Math.cos(TAU * (uL - duty / 2)) * go * pace.hipDrop * hipScale + pivotList,
      jointZ = actor.lx * Math.sin(turn), // the left leg's joint forward of the hips' middle, and the right one's behind it
      jointY = actor.lx * Math.sin(listed), // the right leg's joint above the hips' middle, and the left one's below it
      zL = feet[0],
      zR = feet[1],
      airL = feet[4],
      airR = feet[5],
      soleEase = Math.min(1, deltaSeconds * foot.response),
      roll = go * (v < 0 ? foot.reverseRoll : 1),
      // Downhill increases dorsiflexed heel braking and tempers toe vaulting; uphill drives off the ball of the foot.
      downhillFactor = clamp(downhill * 2.4, 0, 1),
      uphillFactor = clamp(uphill * 2.4, 0, 1),
      strike = roll * lerp(foot.heelStrike[0], foot.heelStrike[1], run) * (1 + 0.55 * downhillFactor - 0.3 * uphillFactor),
      push = roll * lerp(foot.pushOff[0], foot.pushOff[1], run) * (1 + 0.35 * uphillFactor - 0.32 * downhillFactor);
    // each sole rolls from heel to toe through its stride
    feet[6] += ((striding ? solePitch(foot, uL, duty, v < 0, strike, push) : 0) - feet[6]) * soleEase;
    feet[7] += ((striding ? solePitch(foot, uR, duty, v < 0, strike, push) : 0) - feet[7]) * soleEase;
    let groundL = 0,
      groundR = 0,
      over = 0,
      slopeL = 0,
      slopeR = 0,
      across = 0;
    if (free) {
      const cy = Math.cos(actor.yaw),
        sy = Math.sin(actor.yaw),
        wide = actor.lx * h,
        ahead = foot.sampleAhead * h,
        xL = actor.x - cy * wide + sy * zL * h,
        xR = actor.x + cy * wide + sy * zR * h,
        atL = actor.z + sy * wide + cy * zL * h,
        atR = actor.z - sy * wide + cy * zR * h,
        gL = groundUnder(actor, 0, xL, atL),
        gR = groundUnder(actor, 1, xR, atR);
      // the ground each foot goes by follows what is under it: at once under a foot that stands, over a moment under one in the
      // air, so that a step's edge crossed in mid-stride (a stair, a kerb) carries the foot and the hips up to it instead of
      // jerking them there, and the foot is lifted higher to clear it
      if (!(Math.abs(gL - feet[11]) < foot.snapHeight)) feet[11] = gL;
      if (!(Math.abs(gR - feet[12]) < foot.snapHeight)) feet[12] = gR;
      feet[11] += (gL - feet[11]) * Math.min(1, deltaSeconds * foot.groundResponse[airL < 0.004 ? 0 : 1]);
      feet[12] += (gR - feet[12]) * Math.min(1, deltaSeconds * foot.groundResponse[airR < 0.004 ? 0 : 1]);
      actor.y = (feet[11] + feet[12]) / 2;
      groundL = clamp((feet[11] - actor.y) / h, -0.3, 0.3);
      groundR = -groundL;
      const activeLift = Math.max(lift, pivotLift);
      over = activeLift > 0.01 ? Math.min(foot.stepClearance[1], (Math.abs(gL - gR) / h) * foot.stepClearance[0]) / activeLift : 0;
      // a planted sole lies along the ground under it: the slope from the ankle's line to the toes, unless that is a step's
      // edge; a foot in the air keeps the slope it left
      slopeL = feet[8];
      slopeR = feet[9];
      if (airL < 0.01) {
        const grade = (groundUnder(actor, 2, xL + sy * ahead, atL + cy * ahead) - gL) / ahead;
        slopeL = Math.abs(grade) < foot.edgeSlope ? -Math.atan(grade) : 0;
        if (!slopeL && grade) stairSeen(actor, Math.abs(grade) * ahead);
      }
      if (airR < 0.01) {
        const grade = (groundUnder(actor, 3, xR + sy * ahead, atR + cy * ahead) - gR) / ahead;
        slopeR = Math.abs(grade) < foot.edgeSlope ? -Math.atan(grade) : 0;
        if (!slopeR && grade) stairSeen(actor, Math.abs(grade) * ahead);
      }
      across = Math.abs(gR - gL) < foot.edgeSlope * 2 * wide ? Math.atan((gR - gL) / (2 * wide)) : 0;
    }
    feet[15] = Math.max(0, feet[15] - deltaSeconds);
    feet[13] += ((feet[15] > 0 && striding ? 1 : 0) - feet[13]) * Math.min(1, deltaSeconds * foot.stairResponse);
    feet[8] += (clamp(slopeL, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[8]) * soleEase;
    feet[9] += (clamp(slopeR, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[9]) * soleEase;
    feet[10] += (clamp(across, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[10]) * soleEase;
    // where each ankle then is: forward of the middle, and above the ground
    ankleOffset(_ankle, rig, feet[6], feet[8]);
    const ankleZL = zL + _ankle[0],
      ankleYL = groundL + airL * (1 + over) + _ankle[1];
    ankleOffset(_ankle, rig, feet[7], feet[9]);
    const ankleZR = zR + _ankle[0],
      ankleYR = groundR + airR * (1 + over) + _ankle[1];
    // Downhill walking flexes the supporting knee to absorb descent rather than vaulting over locked legs.
    const stancePulse = 0.5 * (1 - Math.cos(2 * TAU * (uL - duty / 2))),
      kneeAbsorb = go * (downhillFactor * (0.075 + 0.032 * stancePulse) + uphillFactor * 0.036);
    // the hips ride as high as the pose asks and the planted legs allow
    let hip = rig.hipHeight * cosL + sink - kneeAbsorb + run * go * (pace.runDip - pace.runBob * Math.cos(2 * TAU * (uL - duty / 2)));
    if (airL < 0.004) hip = Math.min(hip, ankleYL + jointY + Math.sqrt(Math.max(0.05, reach * reach - (ankleZL - hipAt - jointZ) ** 2)));
    if (airR < 0.004) hip = Math.min(hip, ankleYR - jointY + Math.sqrt(Math.max(0.05, reach * reach - (ankleZR - hipAt + jointZ) ** 2)));
    actor.hip = Number.isNaN(actor.hip) ? hip : actor.hip + (hip - actor.hip) * Math.min(1, deltaSeconds * pace.hipResponse);
    // each leg from the hip to its ankle, in the leaning trunk's own frame
    let z = ankleZL - hipAt - jointZ,
      y = ankleYL - actor.hip + jointY;
    solveBipedLeg(_leg, rig, z * cosL - y * sinL, y * cosL + z * sinL, 0.3);
    step.thighL = _leg[0];
    step.kneeL = _leg[1];
    z = ankleZR - hipAt + jointZ;
    y = ankleYR - actor.hip - jointY;
    solveBipedLeg(_leg, rig, z * cosL - y * sinL, y * cosL + z * sinL, 0.3);
    step.thighR = _leg[0];
    step.kneeR = _leg[1];
    step.soleL = feet[6] + feet[8] - lean; // against the leaning trunk the legs are solved in
    step.soleR = feet[7] + feet[9] - lean;
    step.toesL = -Math.max(0, feet[6]) * sstep(foot.toeReleaseHeight, 0, airL); // the toes stay on the ground while the heel rises
    step.toesR = -Math.max(0, feet[7]) * sstep(foot.toeReleaseHeight, 0, airR);
    step.roll = feet[10];
    step.rise = actor.hip - rig.hipHeight * cosL;
    step.swing = Math.cos(TAU * uL) * go + Math.cos(TAU * uTurnL) * turnGo * 0.35; // 1 as the left foot lands ahead, -1 as the right does
    step.arms = Math.cos(TAU * (uL - pace.armLag)) * go + Math.cos(TAU * (uTurnL - pace.armLag)) * turnGo * 0.26;
    step.bearing = Math.cos(TAU * (uL - duty / 2)) * go * (1 - run) + pivotBearing; // 1 with the weight over the left foot, -1 over the right
    step.go = go;
    step.run = run * go;
    step.lean = tip;
    step.turn = turn;
    step.list = listed;
    step.turnStepPhase = uTurnL;
    step.turnActive = turnGo;
    step.slopeLean = slopeLean;
    step.kneeAbsorb = kneeAbsorb;
    return step;
  }
  return stride;
}
