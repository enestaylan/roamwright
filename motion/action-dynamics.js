/**
 * Secondary biomechanical dynamics: multi-axis cloak/wind billow, anticipation and
 * proximal-to-distal follow-through for actions and gestures, living equine head/ear/tail
 * bearing, and knee-first asymmetric collapse mechanics.
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../math/scalar.js';

const MAX_DT_SECONDS = 0.05;

const _cloakOut = {
  pitchX: 0.05,
  yawY: 0,
  rollZ: 0,
  lowPitchX: 0,
  lowRollZ: 0,
};

const _equineOut = {
  neckPitch: 0,
  neckYaw: 0,
  neck2Pitch: 0,
  neck2Yaw: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  earLeftPitch: 0,
  earLeftRoll: 0,
  earRightPitch: 0,
  earRightRoll: 0,
  tailYaw0: 0,
  tailYaw1: 0,
  tailYaw2: 0,
  hipRoll: 0,
};

const _collapseOut = {
  trunkPitchShare: 0,
  hipCollapseDrop: 0,
  leadThighPitch: 0,
  trailThighPitch: 0,
  leadKneeBend: 0,
  trailKneeBend: 0,
  pelvisTwist: 0,
  bodyRoll: 0,
  impactBounce: 0,
};

const _reactionOut = {
  armLeft: 0,
  armRight: 0,
  foreLeft: -0.2,
  foreRight: -0.2,
  outLeft: 0,
  outRight: 0,
  trunkLean: 0,
  trunkTwist: 0,
  headNod: 0,
  headTurn: 0,
  hipSink: 0,
  staggerSpeed: 0,
  weight: 0,
};

/**
 * Creates a reusable multi-axis spring state for cloak and hanging garment billow.
 */
export function createCloakState() {
  return {
    pitchX: 0.05,
    pitchVel: 0,
    yawY: 0,
    yawVel: 0,
    rollZ: 0,
    rollVel: 0,
    lowPitchX: 0,
    lowPitchVel: 0,
    lowRollZ: 0,
    lowRollVel: 0,
  };
}

/**
 * Resets a multi-axis cloak state to calm vertical drape.
 */
export function resetCloakState(state) {
  state.pitchX = 0.05;
  state.pitchVel = 0;
  state.yawY = 0;
  state.yawVel = 0;
  state.rollZ = 0;
  state.rollVel = 0;
  state.lowPitchX = 0;
  state.lowPitchVel = 0;
  state.lowRollZ = 0;
  state.lowRollVel = 0;
}

/**
 * Advances 3-axis spring physics for an upper cloak (`pitchX`, `yawY`, `rollZ`) and its
 * lower hem (`lowPitchX`, `lowRollZ`), driven by forward/side motion, turn spin, and local wind.
 */
export function stepCloakBillow(state, params, dt, out = _cloakOut) {
  const stepDt = clamp(dt, 0, MAX_DT_SECONDS);
  const recumbent = clamp(params.lie ?? 0, 0, 1);
  const upright = 1 - Math.min(1, recumbent * 2.5);
  const seated = params.seated ?? 0;
  const kneeling = params.kneeling ?? 0;
  const trunkLean = params.trunkLean ?? 0;
  const waistBend = params.waistBend ?? 0;
  const yawRate = params.yawRate ?? 0;
  const sideSigned = params.sideVelocity ?? 0;
  const forwardAccel = params.forwardAccel ?? 0;
  const lateralAccel = params.lateralAccel ?? 0;
  const headwind = (params.headwind ?? 0) * upright;
  const crosswind = (params.crosswind ?? 0) * upright;
  const gust = clamp(params.gust ?? 0, 0, 1) * upright;
  const timeSeconds = params.timeSeconds ?? 0;
  const seed = params.seed ?? 0.5;

  const flutterA = Math.sin(timeSeconds * 3.1 + seed * 19.7);
  const flutterB = Math.sin(timeSeconds * 4.7 + seed * 37.3);
  const windLift = Math.max(0, headwind) * 0.045 + Math.abs(crosswind) * 0.018 + gust * (0.022 + 0.016 * flutterA);

  // A cape hangs from the shoulders by its own weight. Over a back that leans forward it lies on the back, and what hangs
  // below the seat falls plumb from there; behind a back that leans away it hangs clear by as much. It is never carried out
  // behind by a forward lean: so drawn, a bowing or kneeling figure's cape stood out behind it like a board.
  const forward = Math.max(0, trunkLean + waistBend);
  const backward = Math.max(0, -trunkLean);
  const basePitch = params.basePitch ?? 0.05;
  const restPitch = basePitch + backward * 0.9 - recumbent * 0.05 + seated * 0.1 + kneeling * 0.03 + windLift;
  const pitchPush = clamp(forwardAccel * 0.045, -0.35, 0.45) * 60 * upright;
  state.pitchVel += (60 * (restPitch - state.pitchX) - 5.2 * state.pitchVel + pitchPush) * stepDt;
  state.pitchX = clamp(state.pitchX + state.pitchVel * stepDt, 0, 1.15);

  // Lateral roll: crosswind, side-stepping, and centrifugal turn throw swing the cloak across the back.
  const restRoll = upright * clamp(crosswind * 0.048 - sideSigned * 0.055 + gust * 0.024 * flutterB, -0.26, 0.26);
  const rollPush = clamp(-lateralAccel * 0.055 - yawRate * 0.04, -0.45, 0.45) * 48 * upright;
  state.rollVel += (48 * (restRoll - state.rollZ) - 4.8 * state.rollVel + rollPush) * stepDt;
  state.rollZ = clamp(state.rollZ + state.rollVel * stepDt, -0.28, 0.28);

  // Yaw wrap: heavy cloth lags behind shoulder spins, wrapping slightly around the torso.
  const restYaw = upright * clamp(-yawRate * 0.055 + crosswind * 0.016, -0.2, 0.2);
  state.yawVel += (52 * (restYaw - state.yawY) - 5.6 * state.yawVel) * stepDt;
  state.yawY = clamp(state.yawY + state.yawVel * stepDt, -0.22, 0.22);

  // Lower hem trails the upper cape with secondary whip and gust ripple.
  // below the seat: folded back along the calves of someone kneeling or over a seat, and otherwise swung forward to hang plumb
  // by as much as the back above it leans forward of what the cape itself is carried out by its motion
  const plumb = clamp(forward - Math.max(0, basePitch - 0.05), 0, 0.75) * upright * (1 - Math.min(1, seated + kneeling));
  const lowRestPitch =
    seated * 0.5 +
    kneeling * 0.82 -
    plumb +
    upright * (Math.max(0, headwind) * 0.032 + gust * (0.028 + 0.022 * flutterB) + Math.abs(yawRate) * 0.035);
  state.lowPitchVel += (54 * (lowRestPitch - state.lowPitchX) - 4.6 * state.lowPitchVel) * stepDt;
  state.lowPitchX = clamp(state.lowPitchX + state.lowPitchVel * stepDt, -0.75, 0.95);

  const lowRestRoll = state.rollZ * 0.55 + upright * (crosswind * 0.025 + gust * 0.026 * flutterA);
  const lowRollPush = clamp(-yawRate * 0.05, -0.35, 0.35) * 38 * upright;
  state.lowRollVel += (38 * (lowRestRoll - state.lowRollZ) - 4.0 * state.lowRollVel + lowRollPush) * stepDt;
  state.lowRollZ = clamp(state.lowRollZ + state.lowRollVel * stepDt, -0.24, 0.24);

  out.pitchX = state.pitchX;
  out.yawY = state.yawY;
  out.rollZ = state.rollZ;
  out.lowPitchX = state.lowPitchX;
  out.lowRollZ = state.lowRollZ;
  return out;
}

/**
 * Evaluates a C1-continuous segment curve on `[t0, t1]` with optional subtle wind-up
 * `anticipation` near `t0` and damped peak `overshoot` settling back to `1` at `t1`.
 *
 * Returns `0` at `u <= t0` and `1` at `u >= t1` with zero slope at both boundaries.
 */
export function actionSegmentCurve(u, t0, t1, anticipation = 0, overshoot = 0) {
  const span = t1 - t0;
  if (span <= 1e-6) return u >= t1 ? 1 : 0;
  const t = clamp((u - t0) / span, 0, 1);
  if (t <= 0 || t >= 1) return t;

  const base = t * t * (3 - 2 * t);
  // Early counter-dip peaks around t ~ 0.16 and vanishes smoothly before mid-stroke.
  const windUp = anticipation > 0 ? -anticipation * 16 * t * t * Math.pow(1 - t, 3) * (1 - clamp(t * 2.2, 0, 1)) : 0;
  // Late follow-through peaks around t ~ 0.80 and settles cleanly to 0 at t = 1 with zero slope.
  const follow = overshoot > 0 ? overshoot * 27 * Math.pow(t, 3) * (1 - t) * (1 - t) * 1.4 : 0;
  return base + windUp + follow;
}

/**
 * Shifts normalized time `u` backward slightly for distal joints (elbow, forearm twist, wrist)
 * while keeping `0` and `1` anchored so shoulders lead elbows and wrists in an organic whip.
 */
export function distalLagTime(u, lagAmount) {
  const clampedU = clamp(u, 0, 1);
  if (lagAmount <= 0 || clampedU <= 0 || clampedU >= 1) return clampedU;
  const envelope = Math.sin(Math.PI * clampedU);
  return clamp(clampedU - lagAmount * envelope, 0, 1);
}

/**
 * Advances an array of gesture channels using second-order spring-dampers with per-channel
 * frequency scales (proximal trunk/shoulders crisp, distal forearms/wrists trailing with slight
 * follow-through). Zero allocations per call.
 */
export function stepGestureSprings(values, velocities, targets, count, dt, baseFrequency, channelScale = null) {
  const stepDt = clamp(dt, 0, MAX_DT_SECONDS);
  if (stepDt <= 0) return values;

  const dampingRatio = 0.82; // slight organic follow-through (~1.2% overshoot) without oscillation
  for (let i = 0; i < count; i++) {
    const freq = Math.min(24, baseFrequency * (channelScale ? channelScale[i] : 1));
    const stiffness = freq * freq;
    const damping = 2 * dampingRatio * freq;
    const vel = velocities[i] + (stiffness * (targets[i] - values[i]) - damping * velocities[i]) * stepDt;
    velocities[i] = vel;
    values[i] += vel * stepDt;
  }
  return values;
}

/**
 * Computes neck-led rein steering and living idle equine behaviors (asynchronous ear swivels
 * and flicks, phase-lagged tail swish, subtle breathing head nod, and resting hip weight sway).
 */
export function solveEquineBearing(params, out = _equineOut) {
  const timeSeconds = params.timeSeconds ?? 0;
  const seed = params.seed ?? 1;
  const still = clamp(params.still ?? 1, 0, 1);
  const brisk = clamp(params.brisk ?? 0, 0, 1);
  const run = clamp(params.run ?? 0, 0, 1);
  const stridePhase = params.stridePhase ?? 0;
  const yawRate = params.yawRate ?? 0;
  const turnLead = params.turnLead ?? 0;
  const restWeight = clamp(params.restWeight ?? 0, 0, 1);
  const restSide = params.restSide ?? 1;

  // Inside rein flexes the poll and neck into a turn ahead of the horse's shoulders.
  const reinTurn = clamp(turnLead * 0.55 + yawRate * 0.24, -0.58, 0.58);
  const idleLook = still * (0.22 * Math.sin(timeSeconds * 0.17 + seed * 2) + 0.08 * Math.sin(timeSeconds * 0.41 + seed * 3.7));
  const combinedYaw = reinTurn + idleLook * (1 - Math.min(1, Math.abs(reinTurn) * 2));

  // Gentle breathing nod + occasional brisk head toss when standing.
  const breathNod = still * 0.028 * Math.sin(timeSeconds * 0.95 + seed * 1.7);
  const tossTrigger = sstep(0.982, 1, Math.sin(timeSeconds * 0.23 + seed * 5));
  const headToss = tossTrigger * Math.sin(timeSeconds * 10.5) * 0.11 * still;

  out.neckPitch = breathNod * 0.55;
  out.neck2Pitch = breathNod * 0.45 + headToss;
  out.headPitch = -breathNod * 0.7 - headToss + Math.abs(reinTurn) * 0.08;
  out.neckYaw = combinedYaw * 0.42;
  out.neck2Yaw = combinedYaw * 0.36;
  out.headYaw = combinedYaw * 0.32;
  out.headRoll = clamp(-reinTurn * 0.18, -0.14, 0.14);

  // Asynchronous left/right ear listening swivels plus sharp independent fly-flicks.
  const listenL = still * 0.16 * Math.sin(timeSeconds * 0.47 + seed * 4.1);
  const listenR = still * 0.16 * Math.sin(timeSeconds * 0.53 + seed * 6.3 + 1.2);
  const flickL = sstep(0.88, 1, Math.sin(timeSeconds * 0.63 + seed * 7)) * 0.78;
  const flickR = sstep(0.88, 1, Math.sin(timeSeconds * 0.57 + seed * 11 + 0.8)) * 0.78;
  const turnEarL = reinTurn < 0 ? -reinTurn * 0.28 : 0;
  const turnEarR = reinTurn > 0 ? reinTurn * 0.28 : 0;

  out.earLeftPitch = -flickL - turnEarL + listenL;
  out.earLeftRoll = 0.28 * flickL + 0.1 * Math.max(0, listenL);
  out.earRightPitch = -flickR - turnEarR + listenR;
  out.earRightRoll = -0.28 * flickR - 0.1 * Math.max(0, listenR);

  // Phase-lagged three-segment tail wave (fly-swishes at rest, cadenced sway on the move).
  const swishEnv = sstep(0.74, 1, Math.sin(timeSeconds * 0.43 + seed)) * still;
  const tailWave = p =>
    swishEnv * Math.sin(timeSeconds * 6.8 + seed - p) * 0.48 +
    still * 0.045 * Math.sin(timeSeconds * 0.85 + seed * 2.3 - p * 0.6) +
    brisk * (1 - 0.5 * run) * 0.085 * Math.sin(stridePhase * TAU * 2 - p * 0.55);

  out.tailYaw0 = tailWave(0) * 0.42;
  out.tailYaw1 = tailWave(0.55) * 0.78;
  out.tailYaw2 = tailWave(1.1);

  // Subtle pelvic drop toward the rested hind leg when standing at ease.
  out.hipRoll = restWeight * restSide * 0.032 * still;
  return out;
}

/**
 * Solves knee-first asymmetric buckling and post-impact secondary limb settle as `lie`
 * progresses from `0` (upright) to `1` (recumbent on the ground).
 *
 * Instead of tipping rigidly around the ankles like a board (`trunkPitchShare = lie`), the
 * knees buckle and the pelvis drops downward first (`lie < 0.5`), followed by accelerating
 * torso fall and a brief damped limb rebound when reaching the ground (`lie -> 1`).
 * When fully settled at `lie === 1` (`|lieSpeed| ~ 0`), `trunkPitchShare === 1` and
 * `hipCollapseDrop === 0` so resting corpses and sleepers lie cleanly on the surface.
 */
export function solveCollapseBiomechanics(lie, lieSpeed, fallSign = 1, seed = 0.5, out = _collapseOut) {
  const clampedLie = clamp(lie, 0, 1);
  if (clampedLie <= 0.005) {
    out.trunkPitchShare = 0;
    out.hipCollapseDrop = 0;
    out.leadThighPitch = 0;
    out.trailThighPitch = 0;
    out.leadKneeBend = 0;
    out.trailKneeBend = 0;
    out.pelvisTwist = 0;
    out.bodyRoll = 0;
    out.impactBounce = 0;
    return out;
  }

  const side = seed >= 0.5 ? 1 : -1;
  // Delay torso horizontal rotation while the knees buckle underneath the hips, reaching 1.0 at lie = 1.
  const delayed = sstep(0.14, 1.0, clampedLie);
  out.trunkPitchShare = clampedLie >= 0.999 ? 1 : lerp(clampedLie * 0.28, 1, delayed * Math.sqrt(delayed));

  // Asymmetric buckle bell peaks around lie ~ 0.38 and vanishes cleanly to 0 at lie = 1.
  const buckleBell = clampedLie >= 0.999 ? 0 : Math.sin(Math.PI * Math.pow(clampedLie, 0.72));
  out.hipCollapseDrop = buckleBell === 0 ? 0 : -0.44 * buckleBell;

  // Lead leg gives way sharply first; trailing leg folds slightly behind it.
  const forwardBias = fallSign < 0 ? 0.85 : 1.0;
  out.leadThighPitch = -0.82 * buckleBell * forwardBias;
  out.trailThighPitch = -0.44 * buckleBell * forwardBias;
  out.leadKneeBend = 1.38 * buckleBell;
  out.trailKneeBend = 0.88 * buckleBell;
  out.pelvisTwist = 0.22 * side * buckleBell;

  // Slight cant during the buckle settling to a subtle asymmetric resting roll on the ground.
  const settledRoll = 0.075 * side * sstep(0.55, 1.0, clampedLie);
  out.bodyRoll = 0.16 * side * buckleBell + settledRoll;

  // Secondary limb bounce/settle right around ground contact when poseSpeed[LIE] is still active.
  const nearGround = sstep(0.72, 0.98, clampedLie);
  out.impactBounce = clamp(Math.abs(lieSpeed) * 0.18, 0, 0.28) * nearGround;
  return out;
}

/**
 * Computes asymmetric shock-clutch, knee-first pelvis drop, decelerating stagger, and
 * post-impact secondary arm/head settle for an actor struck down on their feet.
 */
export function solveCollapseReaction(elapsed, duration, settleElapsed, seed = 0.5, out = _reactionOut) {
  const side = seed >= 0.5 ? 1 : -1;
  if (elapsed < duration) {
    const u = clamp(elapsed / Math.max(duration, 0.05), 0, 1);
    const shock = sstep(0, 0.16, u);
    const buckle = sstep(0.22, 0.92, u);
    const fadeToDead = 1 - sstep(0.82, 1.0, u) * 0.35;

    // Dominant hand clutches inward toward chest/ribs while the off-arm reaches out to catch balance.
    if (side > 0) {
      out.armRight = lerp(-0.55, -0.85, shock) + 0.25 * buckle;
      out.foreRight = lerp(-1.55, -1.35, buckle);
      out.outRight = -0.14;
      out.armLeft = lerp(-1.65, -1.05, buckle);
      out.foreLeft = lerp(-0.45, -0.75, buckle);
      out.outLeft = -0.38;
    } else {
      out.armLeft = lerp(-0.55, -0.85, shock) + 0.25 * buckle;
      out.foreLeft = lerp(-1.55, -1.35, buckle);
      out.outLeft = 0.14;
      out.armRight = lerp(-1.65, -1.05, buckle);
      out.foreRight = lerp(-0.45, -0.75, buckle);
      out.outRight = 0.38;
    }

    out.trunkLean = lerp(-0.34, 0.18, buckle);
    out.trunkTwist = (0.34 - 0.12 * buckle) * side;
    out.headNod = lerp(-0.32, 0.22, buckle);
    out.headTurn = 0.28 * side * shock;
    out.hipSink = -0.28 * buckle;
    out.staggerSpeed = 2.4 * Math.exp(-u * 2.4) * shock;
    out.weight = shock * fadeToDead;
    return out;
  }

  // Secondary limb settle wave after transitioning into full recumbent fall.
  const settleDuration = 0.48;
  const s = clamp(settleElapsed / settleDuration, 0, 1);
  const decay = (1 - s) * (1 - s);
  const wave = Math.sin(s * Math.PI * 1.6) * decay;
  out.armLeft = -0.35 * wave;
  out.armRight = -0.25 * wave;
  out.foreLeft = -0.55 - 0.35 * wave;
  out.foreRight = -0.65 + 0.25 * wave;
  out.outLeft = -0.24 * decay;
  out.outRight = 0.24 * decay;
  out.trunkLean = 0;
  out.trunkTwist = 0.12 * side * decay;
  out.headNod = -0.14 * wave;
  out.headTurn = 0.16 * side * decay;
  out.hipSink = 0;
  out.staggerSpeed = 0;
  out.weight = 0.65 * decay;
  return out;
}
