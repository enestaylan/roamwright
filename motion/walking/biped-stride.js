/**
 * Stateful foot placement and leg poses for bipeds moving over sampled ground.
 *
 * @level part
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { ankleOffset, bentLegLength, heelRise, solveBipedLeg } from './biped-leg.js';
import { TURN_DUTY, footPhase, leftAside, sideStep } from './biped-foot-phase.js';
import { SETTLE_FROM, footNow, footWay, holdFeet, moveFoot, newFeet, outOfPlace } from './biped-foot-path.js';
import { createFootGround } from './biped-foot-ground.js';
import { createFootWeight } from './biped-foot-weight.js';
import { PLAIN_GAIT } from './gait-styles.js';
import { carryBody, shareStride, unevenLegs } from './uneven-gait.js';
import { createHumanStride, gaitSpeed } from './human-gait.js';
import { acrossOf } from '../bodies/body-side.js';

const EVEN_HIPS = 0.75; // how much less the hips of one who holds himself upright drop on the side that is free: an estimate
const SETS_OFF = 0.045; // metres a standing body is shifted before it takes a step for it
const TURN_CYCLES_PER_RADIAN = 0.56,
  TURN_CYCLES = 3.2; // a second at the most: the quickest feet still take a tenth of a second to a step
const AIRBORNE = 0.004, // figure units off the ground at which a foot is in the air
  SIDELONG = 0.4; // how much of a step to the side there is in one, of its way ahead, for the foot on that side to go first
const LEAST_LIFT = 0.5, // of the walk's own lift, in the slowest step: any lower and the swinging foot drags over the ground
  SIDE_LIFT = 0.04, // figure units a foot is lifted in a step to the side
  SWING_HIGH = 0.045, // how high a walker's swinging foot is about its middle, by which a step's edge raises it
  HEEL_OFF = 0.5, // the share of its time on the ground after which a foot's heel may rise
  NOD = [0.018, 0.035], // radians a walker's and a runner's trunk nods each way with each step, a walker's furthest forward soon after the
  NODS_AT = 0.05, // landing and a runner's furthest back (Thorstensson and others 1984, Acta Physiologica Scandinavica 121, 9)
  UPRIGHT = 0.72, // of their full height the hips ride at, at the least, while the legs bear the body: lower, it kneels, sits or falls
  LEAST_DROP = 0.36, // figure units a lifted ankle stays below its hip
  OVERREACH = [0.68, 0.8], // figure units from the hips at which a planted foot is lifted before its time, walking and running
  ROLLS = 60, // a second, how closely a striding sole keeps to the roll of its stride
  HIPS_RISE = 3.2, // figure units a second the legs lift the hips at most, and let them down
  HIPS_FALL = 6,
  STANDS = 0.03, // metres a second under which a body has stopped, whatever its eased speed still says,
  STALLS = 0.12, // once it has for so many seconds: held up for a frame or two in a walk, it goes on with its step
  HEEL_TURNS = [13, 16], // radians a second a heel comes up with at the most, walking and running
  FOLDS = 0.85, // the least share of its measured bend a knee has in the air, until so far through its swing
  FOLDS_TO = [0.45, 0.7],
  BRISK_ARMS = 0.2, // how much further the arms go in a brisk walk than at an easy one
  APART = 0.1, // figure units one foot is ahead of the other for someone to set off from there, and not from a stand
  COMES_IN = 5, // a second, how fast the trunk and arms take up a stride or a run, and leave it: the feet are there at once
  LEANS_IN = 10, // and into a hill: at once throws the head, and slower the feet come late over the treads of a stair
  SIDEWAYS_COUNTS = 1.44, // how much more ground covered to the side counts for the stride than ahead, both squared
  SLOWING = 2.2; // how much of the pace a slowing body will have lost as its foot lands, for each share it lags its eased speed

// `was` brought on towards `to`; one first seen in the middle of a stride is already there.
const eased = (was, to, deltaSeconds, rate = COMES_IN) => (was === undefined ? to : was + (to - was) * Math.min(1, rate * deltaSeconds));

/**
 * Create a stride solver for a rig and motion profile. The ground callback takes world X/Z coordinates and returns the surface height. Pass
 * elapsed seconds to the solver on each update, and what the body really covered in them (`moved`): a planted foot stays on its spot of the
 * ground by that, and not by the speeds, which are eased and lag behind a start, a blow or a push. It stores foot contacts on the actor and
 * reuses the returned pose, so copy any values needed after the next call.
 * @param {object} options
 * @param {object} options.pace How the figure moves: its strides and how quickly its body follows.
 */
export function createBipedStride({ rig, foot, pace, ground }) {
  const reach = rig.thigh + rig.shin - 0.0005,
    human = createHumanStride(rig),
    weight = createFootWeight(),
    way = footWay(),
    footL = footNow(0),
    footR = footNow(1),
    uneven = unevenLegs(); // what each leg has of the stride, for one who limps
  const { footLevel, groundUnder, offRiser, stairSeen, treadStep } = createFootGround({ foot, ground });
  const _leg = [0, 0],
    _ankle = [0, 0],
    _body = { right: 0, walks: 0 }, // for carryBody
    _held = [0, 0, 0, 0]; // where each foot's spot of the ground now is from the body: forward (left, right), then to the side
  // What the legs do this frame, filled by stride(): thigh and knee angles, how far the figure's origin rides above the ground,
  // the measure of the stride the arms and trunk swing to, the hips' own turn (to the right is less) and list (the left side
  // down is more), each sole's pitch against the trunk the legs are solved in (toes down is more), how far its toes bend up to
  // stay on the ground, the roll both soles take on cross-slopes, plus pivot-step and slope-adaptation diagnostics.
  const step = {
    lateralL: 0,
    lateralR: 0,
    thighL: 0,
    kneeL: 0,
    thighR: 0,
    kneeR: 0,
    rise: 0,
    swing: 0,
    arms: 0,
    elbows: 0,
    armReach: 0,
    sway: 1,
    nod: 0,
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

  const fraction = x => ((x % 1) + 1) % 1;
  // The sole of foot i, its pitch at share u of its stride, as it was measured: toes up as the heel lands, by the share `strike`,
  // flat, then up on the toes by the share `push`. What a foot had beyond that as it left the ground (`lifts`) it loses in the air:
  // one that lifts flat, as in the first step from a stand, comes to its stride's pitch and does not whip its heel up (`most`, for
  // a foot that was on the ground a frame ago: as far as a heel turns in a frame, and beyond that it is flat).
  function soleAt(feet, i, u, duty, back, strike, push, most) {
    const planted = u < duty,
      s = planted ? u / duty : (u - duty) / (1 - duty),
      pitch = planted ? human.stood(back ? 1 - s : s) : human.sole(back ? 1 - s : s),
      own = pitch * (pitch < 0 ? strike : push);
    if (planted) feet[26 + i] = 0;
    else if (most && own - feet[6 + i] > most) feet[26 + i] = feet[6 + i] - own;
    return planted ? own : own + feet[26 + i] * sstep(0.35, 0, s);
  }
  // How far the toes of foot i have come up over their tips at share u of its stride, by the share `push`: never further than its sole.
  const toesAt = (feet, i, u, duty, push) =>
    Math.min(push * (u < duty ? human.tips(u / duty) : human.trails((u - duty) / (1 - duty))), Math.max(0, feet[6 + i]));
  // How high over its ankle a leg `leg` long carries its hip, which stands `over2` (squared) from the ankle over the ground.
  const overLeg = (leg, over2) => Math.sqrt(Math.max(0.05, leg * leg - over2));
  // How high a bearing leg carries the hips at share s of its time on the ground: its knee gives and straightens as it was
  // measured until the body is over the foot, and from there the hips go on as they were measured, the heel rising for it.
  function carries(s, back, forward, aside, pitch, slope, toes, ground, ride, folds) {
    const at = back ? 1 - s : s,
      past = sstep(0.35, 0.6, at);
    ankleOffset(_ankle, rig, pitch, slope, toes);
    const z = forward + _ankle[0],
      bent = past < 1 ? _ankle[1] + overLeg(Math.min(reach, bentLegLength(rig, human.knee(at) * folds)), z * z + aside * aside) : 0;
    return ground + lerp(bent, ride, past);
  }
  // How far the leg left behind has lifted its heel: enough for the knee to bend as it was measured, but turning no faster than
  // to `most` this frame, the knee straighter for it; and never less than a straight leg needs to reach the ground.
  function heelOff(most, pitch, slope, forward, up, leg, toes) {
    const eager = heelRise(rig, pitch, slope, forward, up, leg, toes);
    return eager <= most ? eager : Math.max(most, heelRise(rig, pitch, slope, forward, up, reach, toes));
  }
  // A foot is lifted no nearer to the hip than a bent leg folds: hips that ride low, as in a crouch, take lower steps.
  // (`stood`: where the ankle would be planted, which hips lower still than that, of someone sitting on the ground, come down to)
  const underHip = (y, stood) => Math.min(y, -Math.min(LEAST_DROP, -stood));
  // (`share`: how much of its bend the knee has, a stiff one next to none)
  // By what share the way from the hip to the ankle of a leg `s` through its swing is shortened, for its knee to bend no less
  // than so much of what was measured: a foot left far behind would trail on a straight leg and then whip forward.
  function foldedIn(s, z, y, share) {
    if (!(s > 0) || s > FOLDS_TO[1]) return 1;
    const folds = share * FOLDS * human.folds(s) * sstep(0, 0.15, s) * sstep(FOLDS_TO[1], FOLDS_TO[0], s);
    return Math.min(1, bentLegLength(rig, folds) / Math.sqrt(z * z + y * y));
  }
  // The legs of someone on their feet this frame, written into `step`. lean: the trunk's lean forward; sink: how far the pose
  // lowers the hips; hipZ: how far it shifts them forward; stanceL, stanceR: where the pose plants each foot, forward of the
  // middle; free: standing on open ground (the ground under each foot is then looked up, and a.y set between them); rests:
  // the weight a stander has on the left leg rather than the right (1 to -1); gait: the walker's own
  // (gait-styles.js), whose stride, lift, hips, heel and lean it takes; intends: about to set off, and to shift the weight for it. Lateral speed is signed in metres per second. moved:
  // what the body covered since the last call, `{ ahead, aside, turned }` in metres and radians; by its speeds without it.
  function stride(
    actor,
    deltaSeconds,
    size,
    lean,
    sink,
    hipZ,
    stanceL,
    stanceR,
    free,
    rests,
    gait = PLAIN_GAIT,
    lateralSpeed = 0,
    moved = null,
    intends = false,
  ) {
    const { stride: strideScale, lift: liftScale, hips: hipScale } = gait;
    const v = actor.fwd / size,
      speed = Math.abs(v),
      lateral = lateralSpeed / size,
      // Advance time in one direction even while backing diagonally. A lateral
      // step is shorter, so the support changes sooner on a sidestep.
      acrossSpeed = actor.side / size,
      rate = acrossSpeed > 0.001 ? Math.sqrt(v * v + SIDEWAYS_COUNTS * acrossSpeed * acrossSpeed) : speed,
      turned = moved ? moved.turned / deltaSeconds : 0, // a body turned by a fight or a hold steps round as one that turns itself
      mirror = acrossOf(actor),
      ownSpin = mirror * (actor.spin || 0),
      spin = Math.abs(turned) > Math.abs(ownSpin) ? turned : ownSpin,
      absSpin = Math.abs(spin),
      slopeVal = actor.slope || 0,
      uphill = clamp(slopeVal, 0, 0.65),
      downhill = clamp(-slopeVal, 0, 0.65),
      go = sstep(0.06, 0.5, speed), // how much of a forward/backward stride the legs take
      run = sstep(pace.runFrom, pace.runFull, speed * Math.sqrt(size)), // a child runs from a lower speed than a grown body, but not as much lower as it is smaller
      sideShuffle = 0.78 * sstep(0.09, 0.72, acrossSpeed),
      shuffle = Math.max(go, sideShuffle),
      went = moved ? (Math.abs(moved.ahead) + Math.abs(moved.aside)) / size : Infinity,
      stalled = (actor.stalled = went >= STANDS * deltaSeconds ? 0 : (actor.stalled || 0) + deltaSeconds),
      striding = shuffle > 0.02 && (actor.striding ? stalled < STALLS : !stalled && (actor.shifted || 0) + went > SETS_OFF),
      turnGo = striding ? 0 : (1 - go) * sstep(0.2, 1.25, absSpin), // alternating pivot footsteps when turning on the spot
      pacing = gaitSpeed(speed * size, size),
      slopeStrideFactor = 1 - 0.44 * clamp(uphill * 2.3, 0, 1) - 0.34 * clamp(downhill * 2.1, 0, 1),
      gain = (pace.stepGain + pace.runGain * run) * Math.sqrt(size), // the root: short and tall step alike, against their legs, at one `gaitSpeed`
      len = treadStep(
        actor,
        Math.min(pace.maxStep, pace.baseStep + gain * Math.max(speed, 0.29 * acrossSpeed)) * strideScale * slopeStrideFactor,
        size,
      ),
      { stance: duty, landing: plantAhead } = human.set(pacing, run),
      walks = go * (1 - run),
      { legs } = shareStride(uneven, gait, mirror, duty, walks),
      [{ duty: dutyL }, { duty: dutyR }] = legs,
      halfStep = rate > 0 ? (len * duty) / rate : 0,
      sweep = 2 * halfStep * speed * go, // how far the body goes over a foot that stands: a leg that stands less goes less far
      reaches = clamp((2 * len) / human.stride, 0.3, 1.25), // how long the stride is against the measured one of this speed
      lift = liftScale * Math.min(1, reaches) * Math.max(go, LEAST_LIFT * shuffle),
      over = (SIDE_LIFT * (1 - go) * liftScale + uphill * len * 0.56 + downhill * len * 0.16) * shuffle,
      // Uphill climbers lean forward into the grade; downhill walkers stay upright/checked back over braking heels.
      // It comes on over the first steps, not all at once as the body sets off, which would throw the head forward.
      slopeLean = (actor.hillLean = eased(
        actor.hillLean,
        go * (clamp(uphill * 0.46, 0, 0.22) - clamp(downhill * 0.18, 0, 0.08)),
        deltaSeconds,
        LEANS_IN,
      )),
      runs = (actor.runs = eased(actor.runs, run, deltaSeconds)), // how far the trunk and arms have come into the run
      tip = runs * go * pace.runLean + go * gait.lean + slopeLean;
    const feet = (actor.feet ??= newFeet(stanceL, stanceR, rests)),
      liftsL = feet[22] > 0 ? 0 : HEEL_TURNS[1] * deltaSeconds, // radians a heel turns in this frame, of a foot on the ground until now
      liftsR = feet[23] > 0 ? 0 : HEEL_TURNS[1] * deltaSeconds,
      ahead = (moved ? moved.ahead : actor.fwd * deltaSeconds) / size,
      aside = (moved ? moved.aside : lateralSpeed * deltaSeconds) / size;
    holdFeet(_held, actor, ahead, aside, moved ? moved.turned : 0);
    actor.shifted = striding || went < STANDS * deltaSeconds ? 0 : (actor.shifted || 0) + went;
    if (striding && !actor.striding) {
      // Setting off from a stand, the first step is half a step: the foot that bears stands under the body, in the middle of its
      // time on the ground, and the other lifts from beside it to land with the stride. Were the standing foot at the start of its
      // time on the ground instead, the figure would set off in a lunge a metre long with its hips dropped to reach it.
      // With the feet apart it is the one behind that steps, and the one ahead stands as early in its time as it is far ahead.
      const apart = (_held[0] - _held[1]) * (v < 0 ? -1 : 1),
        parted = go > sideShuffle && actor.hip > rig.hipHeight * UPRIGHT && Math.abs(apart) > APART,
        swinging = parted ? (apart > 0 ? 1 : 0) : sideShuffle > go * SIDELONG ? (lateral < 0 ? 0 : 1) : weight.swings(feet, actor.seed),
        early = parted ? clamp(((v < 0 ? -1 : 1) * _held[1 - swinging]) / Math.max(0.1, 2 * len), 0, duty / 2 - 1e-3) : 0,
        stands = duty / 2 - early;
      actor.phase = TAU * (stands + (swinging === 0 ? 0.5 : 0));
      feet[22 + swinging] = stands + 0.5 >= duty ? 1e-6 : 0;
      feet[23 - swinging] = 0;
    }
    actor.striding = striding;
    // The stride's place jumps to that of the first step as a body sets off, so what swings to it comes in from nothing.
    const swings = (actor.swings = eased(actor.swings, striding ? 1 : 0, deltaSeconds)),
      swung = go * swings;

    const turningNow = turnGo > 0.02 ? 1 : 0;
    if (turningNow && !feet[17]) {
      // a foot still in the air from a stride goes on in the turn's first step, from where it is
      const up = feet[4] > AIRBORNE ? 0 : feet[5] > AIRBORNE ? 1 : -1;
      feet[16] = fraction(up < 0 ? TURN_DUTY - 0.46 + (actor.seed > 0.5 ? 0.5 : 0) : TURN_DUTY + (up ? 0.5 : 0));
      feet.copyWithin(2, 0, 2);
    }
    feet[17] = turningNow;
    if (turningNow) {
      // the feet step the sooner for one the body has turned away from
      const left = leftAside(0, _held[2]) || leftAside(1, _held[3]);
      feet[16] = fraction(feet[16] + (left ? TURN_CYCLES : Math.min(TURN_CYCLES, absSpin * TURN_CYCLES_PER_RADIAN)) * deltaSeconds);
    }

    // The legs keep up with a body that sets off faster than its eased speed tells, and finish the step of one that has stopped.
    const covered = Math.max(deltaSeconds * rate, Math.sqrt(ahead * ahead + SIDEWAYS_COUNTS * aside * aside));
    actor.phase += striding ? (Math.PI * covered) / len : deltaSeconds * pace.idleRate;
    lean += tip;
    const overreach = lerp(OVERREACH[0], OVERREACH[1], run),
      cycle = fraction(actor.phase / TAU),
      gone = striding ? Math.max(1e-6, covered / (2 * len)) : 0; // the share of a stride gone in this frame, none for a stander
    footL.duty = dutyL;
    footR.duty = dutyR;
    footL.share = cycle;
    footR.share = fraction(cycle + uneven.ahead);
    const phaseL = (footL.share = footPhase(feet, _held, footL, gone, overreach)),
      phaseR = (footR.share = footPhase(feet, _held, footR, gone, overreach)),
      uTurnL = feet[16],
      uTurnR = fraction(uTurnL + 0.5),
      spinSign = spin >= 0 ? 1 : -1,
      pivotLift = (0.03 + 0.025 * turnGo) * liftScale * turnGo,
      sinL = Math.sin(lean),
      cosL = Math.cos(lean),
      hipAt = rig.hipHeight * sinL + hipZ, // the hips forward of the point between the feet; a stride is taken under them
      // a body coming to a halt takes a shorter step for it: the pace it has left when the foot comes down, by how much slower
      // than its eased speed it already goes
      left = v ? clamp(1 - (1 - ahead / (deltaSeconds * v || v)) * SLOWING, 0, 1) : 1,
      // (both feet as far ahead: one who limps leaves the lame leg sooner, and does not set it down nearer)
      landing = hipAt * go + (((v < 0 ? -sweep : sweep) * uneven.both) / duty) * plantAhead * left,
      onward = go > 0.02 ? Math.sign(v) : 0,
      settles = !striding && !turningNow,
      // one foot is lifted at a time, and only when the weight is on the other
      steps = settles
        ? weight.settles(
            feet,
            outOfPlace(feet, 0, stanceL),
            outOfPlace(feet, 1, stanceR),
            SETTLE_FROM,
            !(actor.hip < rig.hipHeight * UPRIGHT),
          )
        : ((weight.wants = 0), -1);
    // a foot that lifts to go forward is set down clear of a step's edge
    for (let i = 0; i < 2; i++) {
      const u = i ? phaseR : phaseL,
        stands = i ? dutyR : dutyL;
      if (!(gone > 0 && u >= stands && (i ? liftsR : liftsL))) continue;
      feet[30 + i] = 0;
      if (!free || onward <= 0) continue;
      const sin = Math.sin(actor.yaw),
        cos = Math.cos(actor.yaw),
        on = (landing + (1 - u) * 2 * len) * size, // where it would come down from where the body is now
        out = mirror * (i ? actor.lx + feet[19] : feet[18] - actor.lx) * size;
      feet[30 + i] = offRiser(actor.x + sin * on + cos * out, actor.z + cos * on - sin * out, sin, cos, size) / size;
    }
    way.gone = gone;
    way.back = v < 0;
    way.onward = onward;
    way.landing = landing + feet[30];
    way.whole = onward > 0 ? dutyL * 2 * len : 0;
    way.lift = lift * legs[0].lift;
    way.over = over;
    way.turnGo = turnGo;
    way.pivotLift = pivotLift;
    way.settleSpeed = foot.settleSpeed;
    way.settleLift = foot.settleLift;
    way.dt = deltaSeconds;
    footL.stance = stanceL;
    footL.maySettle = steps === 0;
    footL.turn = turningNow ? uTurnL : -1;
    footL.pivot = stanceL + 0.055 * spinSign * turnGo * strideScale;
    moveFoot(feet, _held, human, way, footL);
    way.landing = landing + feet[31];
    way.lift = lift * legs[1].lift;
    footR.stance = stanceR;
    footR.maySettle = steps === 1;
    footR.turn = turningNow ? uTurnR : -1;
    footR.pivot = stanceR - 0.045 * spinSign * turnGo * strideScale;
    moveFoot(feet, _held, human, way, footR);
    _body.right = phaseR;
    _body.walks = walks;
    carryBody(uneven, gait, mirror, phaseL, _body);
    // the hips turn with the leg that leads and drop on the side of the one in the air, which carries each leg's joint forward
    // or back and up or down: the legs are solved from where their joints then are, so the feet stay where they are planted
    const pivotTurn = (clamp(spin * 0.04, -0.085, 0.085) + Math.cos(TAU * uTurnL) * 0.035) * turnGo * hipScale,
      pivotList = -Math.cos(TAU * (uTurnL - TURN_DUTY / 2)) * turnGo * pace.hipDrop * 0.78 * hipScale,
      pivotBearing = Math.cos(TAU * (uTurnL - TURN_DUTY / 2)) * turnGo * 0.85,
      brisk = sstep(0.2, 0.65, pacing), // the hips turn and drop the more, and go the less from side to side, the faster the walk
      // the weight goes over the foot that bears: with the stride, before a step, or as a stander shifts it
      intending = intends && !striding,
      bear = weight.goes(
        feet,
        striding
          ? Math.cos(TAU * (phaseL - duty / 2)) * shuffle * (1 - run)
          : turningNow
            ? pivotBearing
            : steps >= 0 || weight.wants
              ? weight.wants
              : intending
                ? weight.bearing(feet, actor.seed)
                : rests,
        striding || turningNow,
        actor.act && actor.act.t > 0 ? actor.act.A.bears : 0,
        intending || weight.wants !== 0,
        deltaSeconds,
      ),
      turn =
        Math.cos(TAU * cycle) * swung * lerp(pace.hipTurn[0] * lerp(0.7, 1.2, brisk), pace.hipTurn[1], run) * hipScale +
        pivotTurn -
        pace.standTurn * bear * (1 - shuffle) * (1 - turnGo),
      listed =
        -pace.standList * (1 - EVEN_HIPS * gait.upright) * bear * (1 - shuffle) * (1 - turnGo) -
        Math.cos(TAU * (cycle - pace.hipDropAt)) * shuffle * swings * pace.hipDrop * lerp(lerp(0.6, 1.25, brisk), 1, run) * hipScale +
        pivotList +
        uneven.hike,
      jointZ = actor.lx * Math.sin(turn), // the left leg's joint forward of the hips' middle, and the right one's behind it
      jointY = actor.lx * Math.sin(listed), // the right leg's joint above the hips' middle, and the left one's below it
      sideways = sideShuffle > 0 || feet[18] !== 0 || feet[19] !== 0 || _held[2] !== 0 || _held[3] !== 0,
      cross = lateral * halfStep * sstep(0.09, 0.46, acrossSpeed),
      dxL = (sideways ? sideStep(feet, _held, footL, cross, striding) : 0) + legs[0].out,
      dxR = (sideways ? sideStep(feet, _held, footR, cross, striding) : 0) + legs[1].out,
      alongL = feet[0],
      alongR = feet[1],
      airL = feet[4],
      airR = feet[5],
      soleEase = Math.min(1, deltaSeconds * foot.response),
      rollEase = Math.min(1, deltaSeconds * (striding ? ROLLS : foot.response)),
      roll = go * (v < 0 ? foot.reverseRoll : 1),
      // Downhill increases dorsiflexed heel braking and tempers toe vaulting; uphill drives off the ball of the foot.
      downhillFactor = clamp(downhill * 2.4, 0, 1),
      uphillFactor = clamp(uphill * 2.4, 0, 1),
      strike = roll * reaches * gait.heel * (1 + 0.55 * downhillFactor - 0.3 * uphillFactor),
      push = roll * reaches * (1 + 0.35 * uphillFactor - 0.32 * downhillFactor);
    // each sole rolls from heel to toe through its stride
    const wasL = feet[6],
      wasR = feet[7];
    feet[6] +=
      ((striding ? soleAt(feet, 0, phaseL, dutyL, v < 0, strike * legs[0].roll, push * legs[0].roll, liftsL) : 0) - feet[6]) * rollEase;
    feet[7] +=
      ((striding ? soleAt(feet, 1, phaseR, dutyR, v < 0, strike * legs[1].roll, push * legs[1].roll, liftsR) : 0) - feet[7]) * rollEase;
    const tips = striding && v > 0 ? push : 0;
    feet[28] += ((tips ? toesAt(feet, 0, phaseL, dutyL, tips * legs[0].roll) : 0) - feet[28]) * rollEase;
    feet[29] += ((tips ? toesAt(feet, 1, phaseR, dutyR, tips * legs[1].roll) : 0) - feet[29]) * rollEase;
    let groundL = 0,
      groundR = 0,
      higher = 0,
      slopeL = 0,
      slopeR = 0,
      across = 0;
    if (free) {
      const cy = Math.cos(actor.yaw),
        sy = Math.sin(actor.yaw),
        wideL = mirror * (actor.lx - dxL) * size,
        wideR = mirror * (actor.lx + dxR) * size,
        between = Math.abs(wideL + wideR),
        ahead = foot.sampleAhead * size,
        atXL = actor.x - cy * wideL + sy * alongL * size,
        atXR = actor.x + cy * wideR + sy * alongR * size,
        atL = actor.z + sy * wideL + cy * alongL * size,
        atR = actor.z - sy * wideR + cy * alongR * size,
        underL = groundUnder(actor, 0, atXL, atL),
        underR = groundUnder(actor, 1, atXR, atR);
      // the ground each foot goes by follows what is under it: at once under a foot that stands, over a moment under one in the
      // air, so that a step's edge crossed in mid-stride (a stair, a kerb) carries the foot and the hips up to it instead of
      // jerking them there, and the foot is lifted higher to clear it
      feet[11] = footLevel(feet[11], underL, airL, deltaSeconds, Math.abs(v));
      feet[12] = footLevel(feet[12], underR, airR, deltaSeconds, Math.abs(v));
      actor.y = (feet[11] + feet[12]) / 2;
      groundL = clamp((feet[11] - actor.y) / size, -0.3, 0.3);
      groundR = -groundL;
      const activeLift = Math.max(lift * SWING_HIGH + over, pivotLift);
      // a slope walked without stairs has one foot higher than the other anyway, and its foot has nothing to clear
      const edge = Math.abs((underL - underR) / size - slopeVal * (alongL - alongR) * (1 - Math.min(1, feet[13] + (feet[15] > 0 ? 1 : 0))));
      higher = activeLift > 0.01 ? Math.min(foot.stepClearance[1], edge * foot.stepClearance[0]) / activeLift : 0;
      // a planted sole lies along the ground under it: the slope from the ankle's line to the toes, unless that is a step's
      // edge; a foot in the air keeps the slope it left
      slopeL = feet[8];
      slopeR = feet[9];
      if (airL < 0.01) {
        const grade = (groundUnder(actor, 2, atXL + sy * ahead, atL + cy * ahead) - underL) / ahead;
        slopeL = Math.abs(grade) < foot.edgeSlope ? -Math.atan(grade) : 0;
        if (!slopeL && grade) stairSeen(actor, Math.abs(grade) * ahead);
      }
      if (airR < 0.01) {
        const grade = (groundUnder(actor, 3, atXR + sy * ahead, atR + cy * ahead) - underR) / ahead;
        slopeR = Math.abs(grade) < foot.edgeSlope ? -Math.atan(grade) : 0;
        if (!slopeR && grade) stairSeen(actor, Math.abs(grade) * ahead);
      }
      across = Math.abs(underR - underL) < foot.edgeSlope * between ? Math.atan((underR - underL) / between) : 0;
    }
    feet[15] = Math.max(0, feet[15] - deltaSeconds);
    feet[13] += ((feet[15] > 0 && striding ? 1 : 0) - feet[13]) * Math.min(1, deltaSeconds * foot.stairResponse);
    feet[8] += (clamp(slopeL, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[8]) * soleEase;
    feet[9] += (clamp(slopeR, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[9]) * soleEase;
    feet[10] += (clamp(across, -foot.maxSlopeAngle, foot.maxSlopeAngle) - feet[10]) * soleEase;
    // Downhill walking flexes the supporting knee to absorb descent rather than vaulting over locked legs.
    const stancePulse = 0.5 * (1 - Math.cos(2 * TAU * (phaseL - duty / 2))),
      kneeAbsorb =
        sideShuffle * (0.042 + 0.028 * stancePulse) + go * (downhillFactor * (0.045 + 0.02 * stancePulse) + uphillFactor * 0.036);
    // the hips ride as high as the pose asks and the planted legs allow; striding, as high as the bearing leg carries them, its knee
    // bent as it was measured: highest as the body passes over the foot, lowest as the weight goes from one foot to the other.
    // A foot that has just pushed off no longer holds the hips down
    const bearsL = airL < 0.004 && !(feet[22] > 0),
      bearsR = airR < 0.004 && !(feet[23] > 0);
    sink += uneven.vault - uneven.dips; // the body goes over a stiff leg's other foot, and down onto a short or a weak one
    let hip = rig.hipHeight * cosL + sink - kneeAbsorb;
    if (go > 0.01) {
      const ride = rig.hipHeight + human.hips(fraction(2 * cycle), reaches), // as measured, over the ground of the foot that bears,
        climbs = (onward > 0 ? uphill : 0) * (1 - Math.min(1, feet[13] + (feet[15] > 0 ? 1 : 0))), // and up a slope with the body as it goes on over that foot
        upL = ride - climbs * alongL,
        upR = ride - climbs * alongR,
        onL = bearsL
          ? carries(phaseL / dutyL, v < 0, alongL - hipAt - jointZ, dxL, feet[6], feet[8], feet[28], groundL + jointY, upL, legs[0].folds)
          : 0,
        onR = bearsR
          ? carries(phaseR / dutyR, v < 0, alongR - hipAt + jointZ, dxR, feet[7], feet[9], feet[29], groundR - jointY, upR, legs[1].folds)
          : 0,
        bothL = Math.max(0.02, dutyR - uneven.ahead), // the share of a stride both feet stand as the left one lands, and the right
        bothR = Math.max(0.02, dutyL + uneven.ahead - 1),
        carried =
          bearsL && bearsR
            ? phaseL < phaseR
              ? lerp(onR, onL, sstep(0, bothL, phaseL))
              : lerp(onL, onR, sstep(0, bothR, phaseR))
            : bearsL
              ? onL
              : bearsR
                ? onR
                : ride; // in flight
      hip = Math.min(hip, lerp(hip, carried + rig.hipHeight * (cosL - 1) + sink - kneeAbsorb, swung));
      // the leg left behind lifts its heel to reach the ground
      if (striding && onward > 0) {
        const most = lerp(HEEL_TURNS[0], HEEL_TURNS[1], run) * deltaSeconds;
        for (let i = 0; i < 2; i++) {
          const u = i ? phaseR : phaseL,
            side = i ? -1 : 1,
            stands = legs[i].duty;
          if (!(i ? bearsR : bearsL) || u <= stands * HEEL_OFF) continue;
          const own = feet[6 + i],
            leg = bentLegLength(rig, human.knee(u / stands) * legs[i].folds),
            level = hip - side * jointY - (i ? groundR : groundL);
          feet[6 + i] = heelOff((i ? wasR : wasL) + most, own, feet[8 + i], hipAt + side * jointZ - feet[i], level, leg, feet[28 + i]);
          feet[26 + i] = feet[6 + i] - own;
        }
      }
    }
    // nor does a foot left behind as the body halts pull the hips down: its heel stays up until it steps home
    if (go <= 0.01 || !striding) {
      if (bearsL && stanceL - alongL > SETTLE_FROM)
        feet[26] = feet[6] = heelRise(rig, feet[6], feet[8], hipAt + jointZ - alongL, hip - jointY - groundL, reach);
      if (bearsR && stanceR - alongR > SETTLE_FROM)
        feet[27] = feet[7] = heelRise(rig, feet[7], feet[9], hipAt - jointZ - alongR, hip + jointY - groundR, reach);
    }
    // where each ankle then is: forward of the middle, and above the ground
    ankleOffset(_ankle, rig, feet[6], feet[8], feet[28]);
    const ankleZL = alongL + _ankle[0],
      standsL = groundL + _ankle[1],
      ankleYL = groundL + airL * (1 + higher) + _ankle[1];
    ankleOffset(_ankle, rig, feet[7], feet[9], feet[29]);
    const ankleZR = alongR + _ankle[0],
      standsR = groundR + _ankle[1],
      ankleYR = groundR + airR * (1 + higher) + _ankle[1];
    const dzL = ankleZL - hipAt - jointZ,
      dzR = ankleZR - hipAt + jointZ;
    if (bearsL) hip = Math.min(hip, ankleYL + jointY + overLeg(reach, dzL * dzL + dxL * dxL));
    if (bearsR) hip = Math.min(hip, ankleYR - jointY + overLeg(reach, dzR * dzR + dxR * dxR));
    actor.hip = Number.isNaN(actor.hip)
      ? hip
      : actor.hip +
        clamp(
          (hip - actor.hip) * Math.min(1, deltaSeconds * lerp(pace.hipResponse[0], pace.hipResponse[1], run)),
          -HIPS_FALL * deltaSeconds,
          HIPS_RISE * deltaSeconds,
        );
    // each leg from the hip to its ankle, in the leaning trunk's own frame; one just off the ground is drawn in as its knee folds
    let z = ankleZL - hipAt - jointZ,
      y = underHip(ankleYL - actor.hip + jointY, standsL - actor.hip + jointY),
      drawn = foldedIn(feet[22], z, y, legs[0].folds);
    z *= drawn;
    y *= drawn;
    const downL = -(y * cosL + z * sinL);
    step.lateralL = dxL ? Math.atan2(dxL, Math.max(0.2, downL)) : 0;
    solveBipedLeg(_leg, rig, z * cosL - y * sinL, dxL ? -Math.sqrt(downL * downL + dxL * dxL) : -downL, 0.3);
    step.thighL = _leg[0];
    step.kneeL = _leg[1];
    z = ankleZR - hipAt + jointZ;
    y = underHip(ankleYR - actor.hip - jointY, standsR - actor.hip - jointY);
    drawn = foldedIn(feet[23], z, y, legs[1].folds);
    z *= drawn;
    y *= drawn;
    const downR = -(y * cosL + z * sinL);
    step.lateralR = dxR ? Math.atan2(dxR, Math.max(0.2, downR)) : 0;
    solveBipedLeg(_leg, rig, z * cosL - y * sinL, dxR ? -Math.sqrt(downR * downR + dxR * dxR) : -downR, 0.3);
    step.thighR = _leg[0];
    step.kneeR = _leg[1];
    step.soleL = feet[6] + feet[8] - lean; // against the leaning trunk the legs are solved in
    step.soleR = feet[7] + feet[9] - lean;
    step.toesL = -Math.max(0, feet[6] - feet[28]) * sstep(foot.toeReleaseHeight, 0, airL); // the toes stay on the ground while the heel rises
    step.toesR = -Math.max(0, feet[7] - feet[29]) * sstep(foot.toeReleaseHeight, 0, airR);
    step.roll = feet[10];
    step.rise = actor.hip - rig.hipHeight * cosL;
    step.swing = Math.cos(TAU * cycle) * (v < 0 ? -swung : swung) + Math.cos(TAU * uTurnL) * turnGo * 0.35; // 1 as the left foot lands ahead, -1 as the right does
    // The trunk and the arms go by the body's own place in the stride: a foot's jumps on when it is lifted before its time, and would throw them.
    // A sideways push still needs a small counter-swing for balance.
    const armTravel = swings * ((v < 0 ? -go : go) + (1 - go) * sideShuffle * 0.32);
    step.arms = Math.cos(TAU * (cycle - pace.armLag)) * armTravel + Math.cos(TAU * (uTurnL - pace.armLag)) * turnGo * 0.26;
    step.elbows = Math.cos(TAU * (cycle - pace.elbowLag)) * armTravel + Math.cos(TAU * (uTurnL - pace.elbowLag)) * turnGo * 0.26; // the forearm swings after the arm
    step.armReach = lerp(pace.armReach[0] * (sstep(-0.1, 0.42, pacing) + BRISK_ARMS * sstep(0.4, 0.7, pacing)), pace.armReach[1], runs); // radians each way
    step.sway = lerp(2, 1.1, brisk);
    step.nod = Math.cos(2 * TAU * (cycle - NODS_AT)) * swung * lerp(NOD[0], -NOD[1], runs); // a walker's trunk goes on as each foot lands
    step.bearing = bear; // 1 with the weight over the left foot, -1 over the right
    step.go = go;
    step.run = runs * go;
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
