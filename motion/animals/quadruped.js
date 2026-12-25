/**
 * A four-legged body in motion: the skeleton a hound and a horse share, and what moves it. A foot is planted in the world and stays
 * where it was put while the body passes over it; when its turn comes it is lifted, carried to where it will next be needed and set
 * down again. Each leg is then solved back from its foot to its shoulder or hip (`quadruped-legs.js`), so no paw or hoof slides, on a
 * slope, in a turn, or while the pace changes. Which foot's turn it is comes from the gait (`quadruped-gaits.js`): the order and timing
 * of the four footfalls, chosen by the speed against the leg's length. The body's rise and fall, its rocking, its banking into turns,
 * its sway over the feet that carry it, and the flexing of its back follow from which feet those are. Bones: 0 root, 1 hips, 2 chest,
 * 3-4 neck, 5 head, 6 jaw, 7-8 ears (left, right), 9 lip, then four to a leg (upper, lower, cannon or pastern, foot) for the fore left,
 * fore right, hind left and hind right, 26-28 the tail, 29 the crest (the tips of hackles or a mane). A creature drawn with one skin
 * (geometry/animals/creature-skin.js) has more: the ribs, which breathe; a third to its neck; a shoulder blade each side, which its foreleg
 * hangs from; five along the crest that hang its mane, one its forelock, and a fourth to its tail. A canine's skeleton, that of the clawed beasts
 * on it, and those of the horses and the cattle have four more on their heads: the eyeballs and the upper lids.
 * @module
 */

import * as THREE from 'three';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { skinAboutMesh } from '../bodies/skin-about-mesh.js';
import { DUTY, FLEX, FOLD, LIFT, STRIDE, createGaitState, footPhase, girdleRise, stepGait } from './quadruped-gaits.js';
import { slope, solveLeg } from './quadruped-legs.js';
import { footHeight, footOnward } from '../bodies/foot-swing.js';
import { createTrunk, swayTrunk } from './trunk-sway.js';
import { GRAVITY } from '../physics/free-fall.js';

/**
 * The skeleton of a beast on four legs, by numbers. `BONE` names the bones ("L" is the left side), `LEGS` holds the first bone of each
 * leg (fore left, fore right, hind left, hind right), `QUADRUPED_BONES` is how many a beast with all of them has and `MANE_BONES` how many hang
 * its mane. `EYE_BONES` is how many more a head has whose eyes and lids move.
 */
const BONE = {
    ...{ root: 0, hips: 1, chest: 2, neck: 3, neck2: 4, head: 5, jaw: 6, earL: 7, earR: 8, lip: 9, tail: 26, crest: 29 },
    ...{ ribs: 30, neck3: 31, scapulaL: 32, scapula: 33, mane: 34, forelock: 39, tail4: 40 },
    ...{ eyeL: 41, eyeR: 42, lidL: 43, lidR: 44 },
    tongue: 39, // a beast without a forelock has a tongue that can hang out on that bone
  },
  MANE_BONES = 5,
  QUADRUPED_BONES = 41, // how many a creature with all of them has
  EYE_BONES = 4,
  LEGS = [10, 14, 18, 22],
  PARENT = [
    -1, 0, 0, 2, 3, 4, 5, 5, 5, 5, 2, 10, 11, 12, 2, 14, 15, 16, 1, 18, 19, 20, 1, 22, 23, 24, 1, 26, 27, 2, 2, 4, 2, 2, 2, 3, 4, 31, 31, 5,
    28, 5, 5, 5, 5,
  ],
  THIRD_NECK = { [BONE.head]: BONE.neck3 }, // where a neck of three bones hangs its head
  IDLE_STEP = 0.24, // seconds a foot takes to shift while the beast stands
  TURN_STEP = 0.16, // seconds a foot takes to pivot while wheeling on the spot
  IDLE_FOLD = 0.6, // radians its wrist folds in such a step
  IDLE_LIFT = 0.07, // and how high it goes, in leg lengths
  HALTS = 0.35, // how far through such a step a foot is at the most that was in the air as the beast came to a stand,
  HALT_WAY = 0.3, // and how far it goes in the time of one, in leg lengths: from further off it takes longer
  STANDS_AFTER = 0.05, // seconds a body does not go on, after which its feet stop too, whatever pace is left in its stride
  SWAY = 0.012, // how far a trunk goes over to the side whose feet bear it, in leg lengths, where its kind does not say,
  SWAY_EASE = 10, // and how soon, per second
  IDLE_SLACK = 0.14, // how far a standing foot may be from its place, in leg lengths, before it shifts
  LATE = 0.03, // how far past the end of its way over the ground a foot stays down at the most, in leg lengths
  ALOFT = 1 - 1e-6, // how far through its step a foot can be before its beat
  WAITS = 0.55, // how far through its step one that left the ground too soon waits,
  DESCENDS = 0.75, // and from where on it is too low for that and comes down whatever its beat,
  LANDS = 0.9, // to stand from here
  SOON = 0.7, // how far through its step a foot's stride has to want it, for it to come down with its beat
  SKIMS = 0.35, // while no less of its step is left to it than this share of what is left of its time in the air,
  HEELS = 16, // per second: how soon a heel goes up or down at the most, whatever its foot was at,
  HEEL_OFF = 0.32, // the time before a foot leaves the ground at which its heel comes up, against the time its step takes,
  LATEST = 0.35, // but no more than this share of its time on the ground, in a quick gait,
  PICKED = 0.3, // how far up the heel goes of a foot that is picked up flat, not pushed off,
  HEEL_TOP = 0.28, // how far into that step the heel is highest,
  HEEL_DOWN = 0.85, // and how far into it the heel is down again;
  AT_LIFT = sstep(-HEEL_OFF, HEEL_TOP, 0), // how far the heel is up as the foot leaves
  FLICKS = 0.88, // so far into it a foot flung back is straight again, before the joints over it are,
  TOE_UP = 0.62, // and from here on its toe comes up, to land on its heel:
  FLAT = 0.16, // it is flat this far through its time on the ground
  BEARS = 0.32, // the share of that time in which it comes to bear its whole weight, and in which it gives it up
  SWINGS = 18, // radians a second a leg's bones turn at the most on a leg a metre long, standing,
  SWINGS_FASTER = 1.9, // and how many more for each metre a second it goes: just past what a gallop asks of them;
  SWINGS_FLAT_OUT = 0.8, // flat out, a small animal's foot is down so soon that its leg turns by this share more
  LOADING = 40, // per second: how soon a foot comes to bear its whole weight at the most
  LANDING = 12, // per second: how soon a foot in the air makes for another landing place when the pace or the way changes
  CATCH_UP = 10, // per second: how soon a foot that was late off the ground is where its stride wants it
  REACH = 0.4, // how far over or under its girdle's ground a foot can find its own, in leg lengths,
  STEPS_UP = 5, // and how much of that in a second
  ASTRIDE = 0.25, // how far, in leg lengths, a girdle goes from the one of its feet that is nearest its body's own height towards the other
  SWING = 1.7, // the longest a foot is carried in a step, against the time the leg's length would swing by itself, √(h/g): however slow the walk
  LEAN = 0.055, // how far a body leans into a turn for each m/s² of it, radians: a runner leans by some half of what would balance it,
  LEAN_MOST = 0.24, // its feet reaching outward for the rest
  TURN_SLACK = 0.052; // tighter foot slack while wheeling in place so cannons never twist across each other

// How far the heel of a carried foot is up `s` through its step: it goes on up as the foot leaves; a foot picked up flat begins gently and goes less far.
const heelAloft = (left, scale) => {
  const begun = Math.min(1, left / AT_LIFT),
    goes = (sstep(-HEEL_OFF, HEEL_TOP, scale) - AT_LIFT) / (1 - AT_LIFT);
  return left + (lerp(PICKED, 1, begun) - left) * lerp(sstep(0, HEEL_TOP, scale), goes, begun);
};

// How far the heel had been up as the foot left, for it to be so far up now.
function heelLeft(heel, scale) {
  const now = Math.min(1, heel / Math.max(0.05, 1 - sstep(HEEL_TOP, HEEL_DOWN, scale)));
  let low = 0,
    high = 1;
  for (let i = 0; i < 12; i++) {
    const left = (low + high) / 2;
    if (heelAloft(left, scale) < now) low = left;
    else high = left;
  }
  return low;
}

/**
 * The skeleton and the state of one beast. joints: where each bone's joint is at rest; feet: where each foot meets the ground;
 * options: its kind's gaits and the habits of its legs; hung: the bones that hang from another than is usual, `{ [bone]: parent }`.
 *
 * @returns {object} The rig: `bones`, `legs` and what they keep from frame to frame.
 */
function makeRig(joints, feet, options, hung = {}) {
  const bones = joints.map(() => new THREE.Bone());
  for (let i = 0; i < bones.length; i++) {
    const parentIndex = hung[i] ?? (joints[BONE.neck3] && THIRD_NECK[i]) ?? PARENT[i];
    if (parentIndex < 0) bones[i].position.set(joints[i][0], joints[i][1], joints[i][2]);
    else {
      bones[i].position.set(
        joints[i][0] - joints[parentIndex][0],
        joints[i][1] - joints[parentIndex][1],
        joints[i][2] - joints[parentIndex][2],
      );
      bones[parentIndex].add(bones[i]);
    }
  }
  const legs = LEGS.map((legBone, k) => {
    const girdle = joints[k > 1 ? BONE.hips : BONE.chest],
      pts = [joints[legBone], joints[legBone + 1], joints[legBone + 2], joints[legBone + 3], feet[k]],
      len = [],
      rest = [];
    for (let i = 0; i < 4; i++) {
      len.push(Math.hypot(pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]));
      rest.push(slope(pts[i][1], pts[i][2], pts[i + 1][1], pts[i + 1][2]));
    }
    return {
      bone: legBone,
      hind: k > 1,
      habit: k > 1 ? options.hind : options.fore,
      px: joints[legBone][0],
      py: joints[legBone][1] - girdle[1], // the pivot from its girdle's joint
      pz: joints[legBone][2] - girdle[2],
      fx: feet[k][0], // the foot's own place under the body
      fz: feet[k][2],
      len,
      rest,
      line: slope(joints[legBone][1], joints[legBone][2], joints[legBone + 3][1], joints[legBone + 3][2]), // the whole leg's slope at rest
      air: 0, // 1 while the foot is being carried
      slow: 1, // how much longer than another its step takes,
      tall: 1, // how much higher it goes
      fold: IDLE_FOLD, // and how far its wrist folds in it, radians
      s: 0, // how far through its step,
      up: 0, // and how high in it, 1 at the top
      now: [0, 0, 0, 0], // the slopes of its bones as they were last posed
      gives: 0, // how far its shoulder has come down for it
      gx: 0, // where it is to land, in the world
      gz: 0,
      wx: 0, // where it is planted, or was lifted from, in the world
      wz: 0,
      x: feet[k][0], // where it is now, in the body's frame
      y: 0,
      z: feet[k][2],
      high: null, // the height of the ground under it, in the world,
      floor: 0, // and against its body's place
      stance: 0.5, // how far through its time on the ground
      heel: 0, // how far its heel is up, 0 to 1,
      left: 0, // and was when it left the ground
      flick: 0, // how far the foot is flung back in its step, a little before the joints over it are folded,
      toe: 0, // and how far its toe is up as it comes down on its heel
      load: 0, // how much weight it bears, 0 to 1
    };
  });
  return {
    bones,
    legs,
    o: options,
    joints,
    leg: joints[LEGS[2]][1], // the hip's height: the length everything is measured against
    span: joints[LEGS[0]][2] - joints[LEGS[2]][2], // from hip to shoulder
    ph: options.phase ?? Math.random(),
    beat: 0, // the quarter of the stride its hooves last struck in
    v: 0,
    u: 0, // its speed against its leg's length
    px: null,
    pz: 0,
    pyaw: null,
    yawRate: 0,
    bank: 0,
    wait: 0,
    ground: [0, 0], // the height of the ground under the fore and hind girdles
    pitch: 0,
    y: 0,
    aside: 0, // how far the trunk is to the side, over the feet that bear it
    trunk: createTrunk(),
    moving: false,
    stopped: 0, // seconds its body has not gone on,
    stood: 0, // and since it came to a stand
    gait: createGaitState(options.gaits),
    stride: 0, // how far one stride carries it at its pace, before its own size
  };
}

const AHEAD = new THREE.Vector3(0, 0, 1),
  ACROSS = new THREE.Vector3(1, 0, 0),
  _joint = new THREE.Vector3(),
  _pivot = new THREE.Vector3(),
  _girdle = new THREE.Quaternion(),
  _hung = { pivot: _pivot, girdle: _girdle, high: 0, quickest: Infinity }, // how the leg being solved hangs
  _turn = new THREE.Quaternion();

const _free = { dy: 0, dz: 0, pitch: 0, roll: 0, flip: 0, hips: 0, chest: 0, legs: null };

// Diagonal leg partner index (fore-left <-> hind-right, fore-right <-> hind-left) so wheeling steps never lift two hooves on one side.
const DIAGONAL_PARTNER = [3, 2, 1, 0];

/**
 * Moves a beast's body and legs forward by deltaSeconds. The placement describes where it stands: { x, y, z, yaw, s: its size, ground:
 * (x, z) => height, or null on a floor }. The optional pose describes its posture: { dy, dz, pitch, roll, hips, chest } shift and turn
 * the body (a crouch, a sit), and legs[k], where given, takes a foot off the ground to a place of its own: { y, z, a3, a4, w } in the
 * body's frame (a leap, a beast lying down). flip (0 to 1) turns the body over about its root onto its back, the legs going with it:
 * they are solved as if it stood, so the feet the legs hold go up over it (a beast thrown on its back); dy lowers it to lie on its
 * back.
 *
 * @param {object} rig The beast's rig ({@link makeRig}).
 */
function stepRig(rig, placement, deltaSeconds, pose = _free) {
  const scale = placement.s,
    sin = Math.sin(placement.yaw),
    cos = Math.cos(placement.yaw),
    legLength = rig.leg,
    jumped = rig.px === null || Math.hypot(placement.x - rig.px, placement.z - rig.pz) > 3 * legLength * scale, // put down somewhere else: the feet go with it
    fwd = jumped ? 0 : ((placement.x - rig.px) * sin + (placement.z - rig.pz) * cos) / scale,
    gone = Math.abs(fwd),
    dir = fwd < 0 ? -1 : 1;
  let yawDelta = jumped || rig.pyaw === null ? 0 : placement.yaw - rig.pyaw;
  yawDelta -= Math.round(yawDelta / TAU) * TAU;
  rig.px = placement.x;
  rig.pz = placement.z;
  rig.pyaw = placement.yaw;
  if (deltaSeconds > 1e-4) {
    rig.v += (gone / deltaSeconds - rig.v) * Math.min(1, deltaSeconds * 8);
    rig.yawRate += ((jumped ? 0 : yawDelta / deltaSeconds) - rig.yawRate) * Math.min(1, deltaSeconds * 10);
  } else if (jumped) {
    rig.yawRate = 0;
  }
  const u = (rig.v * scale) / Math.sqrt(GRAVITY * legLength * scale),
    walked = rig.moving,
    stopped = !jumped && gone < 1e-6 * legLength ? rig.stopped + deltaSeconds : 0, // seconds
    moving = u > 0.035 && stopped < STANDS_AFTER,
    halts = walked && !moving && !jumped,
    absYawRate = Math.abs(rig.yawRate),
    wheeling = !moving && absYawRate > 0.38,
    // which gait, and its numbers here; the stride of the frame before tells how much of one it has gone
    now = stepGait(rig.gait, u, rig.stride ? gone / rig.stride : 0, moving ? rig.yawRate : 0, jumped || !walked),
    stride = now[STRIDE] * legLength,
    longest = SWING * Math.sqrt((legLength * scale) / GRAVITY);
  rig.u = u;
  rig.moving = moving;
  rig.stopped = stopped;
  rig.stood = moving ? 0 : rig.stood + deltaSeconds;
  rig.stride = stride;
  if (moving) rig.ph = (rig.ph + gone / stride) % 1;
  rig.wait -= deltaSeconds;

  const lively = sstep(0.03, 0.2, u),
    slackLimit = (wheeling ? TURN_SLACK : IDLE_SLACK) * legLength,
    stepDuration = wheeling ? TURN_STEP : IDLE_STEP,
    leadYaw = wheeling ? placement.yaw + clamp(rig.yawRate * 0.11, -0.24, 0.24) : placement.yaw,
    leadSin = wheeling ? Math.sin(leadYaw) : sin,
    leadCos = wheeling ? Math.cos(leadYaw) : cos;

  // Which standing foot is furthest from its place when the beast is at rest or wheeling on the spot.
  let worst = -1,
    worstBy = slackLimit,
    carried = 0,
    airMask = 0;
  for (let k = 0; k < 4; k++) {
    if (rig.legs[k].air) {
      carried++;
      airMask |= 1 << k;
    }
  }
  for (let k = 0; k < 4; k++) {
    const leg = rig.legs[k],
      girdle = k >> 1,
      duty = now[DUTY + girdle],
      travel = duty * stride,
      place = leg.fz + (leg.habit.behind ?? 0) * legLength * lively, // the middle of its way over the ground
      held = pose.legs && pose.legs[k] ? pose.legs[k].w : 0;
    if (jumped || held > 0.5) {
      // not on the ground of its own accord: when it comes back it is under the body
      leg.air = 0;
      leg.wx = placement.x + (leg.fx * cos + leg.fz * sin) * scale;
      leg.wz = placement.z + (-leg.fx * sin + leg.fz * cos) * scale;
    }
    if (halts && leg.air) {
      // it goes on to where it will stand from where it is, not from where its stride had lifted it
      leg.gx = placement.x + (leg.fx * cos + leg.fz * sin) * scale;
      leg.gz = placement.z + (-leg.fx * sin + leg.fz * cos) * scale;
      const { up, heel } = leg;
      leg.s = clamp(leg.s, 0.02, HALTS); // (only just off the ground, it has gone a little)
      leg.up = footHeight(leg.s);
      leg.tall = clamp(leg.lift / (IDLE_LIFT * legLength * leg.up), 0.2, 3);
      leg.fold *= up / leg.up;
      leg.left = heelLeft(heel, leg.s);
      leg.slow = Math.max(1, Math.hypot(leg.x - leg.fx, leg.z - leg.fz) / (HALT_WAY * legLength));
      const already = footOnward(leg.s);
      leg.wx = (placement.x + (leg.x * cos + leg.z * sin) * scale - leg.gx * already) / (1 - already);
      leg.wz = (placement.z + (-leg.x * sin + leg.z * cos) * scale - leg.gz * already) / (1 - already);
    }
    const lx = ((leg.wx - placement.x) * cos - (leg.wz - placement.z) * sin) / scale, // the planted (or lifted-from) point in the body's frame
      lz = ((leg.wx - placement.x) * sin + (leg.wz - placement.z) * cos) / scale,
      off = Math.sqrt((lx - leg.fx) ** 2 + (lz - leg.fz) ** 2),
      swing = (1 - duty) * stride;
    let lifted = false,
      phi = 1;
    if (moving) {
      phi = footPhase(now, k, rig.ph);
      const through = (phi - duty) / (1 - duty); // how far through its step its stride wants the foot, below 0 while it should stand
      // its turn, once the body is over it; or it is left behind by one that goes faster than its stride has come to, or that has turned away
      const past = dir * (place - lz);
      if (!leg.air && ((phi >= duty && past > 0.1 * travel) || past > travel / 2 + LATE * legLength || off > 0.75 * legLength)) {
        leg.air = 1;
        leg.s = 0;
        lifted = true;
      }
      if (leg.air) {
        const pace = gone / swing,
          on = Math.max(pace, deltaSeconds / longest),
          // behind that it goes faster, at most twice as fast; one lifted out of its turn that cannot be down and stand before its turn comes is ahead
          late = phi >= duty || 1 - leg.s > -through ? through - leg.s : 0;
        // ahead of it a foot waits, high in its step, and comes down on its beat: it would else skim the ground, waiting there
        if (late < 0 && on === pace && leg.s < DESCENDS) leg.s = Math.max(leg.s, Math.min(leg.s + on, WAITS));
        // on its way down it comes down so that it is there on its beat, with the others of that beat, however far it has got; of one that is
        // coming to a stand the beat never comes, and the foot goes down in its own time
        else if (late < on && through > SOON && on === pace) leg.s += (1 - leg.s) * Math.min(1, pace / (1 - through + pace));
        else leg.s += on + clamp(late * deltaSeconds * CATCH_UP, 0, clamp(late - on, 0, on));
        // but one all but down that has still long to go stands at once: held just over the ground until then it would be drawn along it
        if (phi >= duty && through > SOON && on === pace && 1 - leg.s > SKIMS * (1 - through)) leg.s = Math.min(leg.s, ALOFT);
        else if (leg.s > LANDS) leg.s = 1;
      }
    } else if (leg.air) leg.s += deltaSeconds / (stepDuration * leg.slow);
    else if ((!carried || (wheeling && carried === 1 && airMask === 1 << DIAGONAL_PARTNER[k])) && rig.wait <= 0 && off > worstBy) {
      worst = k;
      worstBy = off;
    }
    if (leg.air) {
      // carried from where it left the ground to where it will be wanted, both fixed in the world, so it leaves and lands still
      const left = Math.max(0, 1 - leg.s),
        // one lifted out of its turn comes down as far along its way over the ground as its stride then has it, and is in step again
        early = phi < duty ? phi + left * (1 - duty) : 0,
        tz = moving ? place + dir * (travel / 2 + left * swing - (early < duty ? early * stride : 0)) : leg.fz,
        tx = placement.x + (leg.fx * leadCos + tz * leadSin) * scale,
        tzw = placement.z + (-leg.fx * leadSin + tz * leadCos) * scale,
        // a new pace or a new way moves that place, and the foot makes for the new one from where it is
        make = lifted || wheeling ? 1 : Math.min(1, deltaSeconds * LANDING);
      leg.gx += (tx - leg.gx) * make;
      leg.gz += (tzw - leg.gz) * make;
      const e = leg.s >= 1 ? 1 : footOnward(leg.s),
        wx = lerp(leg.wx, leg.gx, e),
        wz = lerp(leg.wz, leg.gz, e);
      leg.x = ((wx - placement.x) * cos - (wz - placement.z) * sin) / scale;
      leg.z = ((wx - placement.x) * sin + (wz - placement.z) * cos) / scale;
      if (leg.s >= 1) {
        leg.air = 0;
        leg.wx = leg.gx;
        leg.wz = leg.gz;
        leg.lift = leg.up = 0;
      } else {
        leg.up = footHeight(leg.s);
        leg.lift = (moving ? now[LIFT + girdle] : wheeling ? 0.085 : IDLE_LIFT * leg.tall) * legLength * leg.up;
      }
    } else {
      leg.x = lx;
      leg.z = lz;
      leg.lift = leg.up = 0;
    }
    const wx = placement.x + (leg.x * cos + leg.z * sin) * scale,
      wz = placement.z + (-leg.x * sin + leg.z * cos) * scale;
    if (placement.ground) {
      // the ground under it, no further from where its girdle's feet stand than a leg reaches, nor found at once where it falls away in a step: a foot
      // carried over a trench or a wall hangs, or is lifted, and is not thrown there
      const from = placement.y + rig.ground[girdle] * scale,
        reach = REACH * legLength * scale,
        found = clamp(placement.ground(wx, wz), from - reach, from + reach),
        by = STEPS_UP * legLength * scale * deltaSeconds;
      leg.high = jumped || leg.high === null ? found : clamp(found, leg.high - by, leg.high + by);
      leg.floor = (leg.high - placement.y) / scale;
    } else {
      leg.high = null;
      leg.floor = 0;
    }
    leg.y = leg.floor + leg.lift;
    leg.stance = leg.air ? 1 : clamp(0.5 + (dir * (place - leg.z)) / Math.max(travel, 0.3 * legLength), 0, 1);
    // the heel comes off the ground at the end of its time there, and goes down on the way to the next; there the foot rolls on over it
    if (leg.air) {
      leg.heel = heelAloft(leg.left, leg.s) * (1 - sstep(HEEL_TOP, HEEL_DOWN, leg.s));
      leg.flick = footHeight(Math.min(1, leg.s / FLICKS));
      leg.toe = sstep(TOE_UP, 1, leg.s) * lively;
    } else {
      const rises = sstep(-HEEL_OFF, HEEL_TOP, (leg.stance - 1) * Math.max(duty / (1 - duty), HEEL_OFF / LATEST));
      leg.heel = leg.left = jumped ? rises : clamp(rises, leg.heel - deltaSeconds * HEELS, leg.heel + deltaSeconds * HEELS);
      leg.flick = 0;
      leg.toe = (1 - sstep(0, FLAT, leg.stance)) * lively;
    }
    // the foot takes the body's weight and gives it up, quickly but never at once
    const bears = leg.air ? 0 : sstep(0, BEARS, leg.stance) * sstep(1, 1 - BEARS, leg.stance);
    leg.load = jumped ? bears : clamp(bears, leg.load - deltaSeconds * LOADING, leg.load + deltaSeconds * LOADING);
  }
  if (worst >= 0) {
    const leg = rig.legs[worst];
    leg.air = 1;
    leg.s = 0;
    leg.slow = Math.max(1, worstBy / (HALT_WAY * legLength));
    leg.tall = 1;
    leg.gx = placement.x + (leg.fx * cos + leg.fz * sin) * scale;
    leg.gz = placement.z + (-leg.fx * sin + leg.fz * cos) * scale;
    if (wheeling && absYawRate > 0.7 && !carried) {
      const diag = DIAGONAL_PARTNER[worst];
      if (!rig.legs[diag].air && !(pose.legs && pose.legs[diag] && pose.legs[diag].w > 0.5)) {
        rig.legs[diag].air = 1;
        rig.legs[diag].s = 0.18;
        rig.legs[diag].slow = rig.legs[diag].tall = 1;
      }
    }
    rig.wait = wheeling ? 0.03 : IDLE_STEP * 1.5;
  }
  // the body: over the ground its own feet stand on, each girdle up and down with its stride, and to the side of the feet that bear it
  let aside = 0;
  for (let k = 0; k < 4; k++) {
    const leg = rig.legs[k];
    aside += Math.sign(leg.fx) * leg.load;
  }
  rig.aside += (aside * (rig.o.sway ?? SWAY) * legLength * lively - rig.aside) * Math.min(1, deltaSeconds * SWAY_EASE);
  for (let girdle = 0; girdle < 2; girdle++) {
    // midway between its feet, but with one in a hole it stays up on the other
    const { floor: left } = rig.legs[girdle * 2],
      { floor: right } = rig.legs[girdle * 2 + 1],
      own = Math.abs(left) < Math.abs(right) ? left : right,
      ground = own + clamp((left + right) / 2 - own, -ASTRIDE * legLength, ASTRIDE * legLength);
    rig.ground[girdle] += (ground - rig.ground[girdle]) * Math.min(1, deltaSeconds * 7);
  }
  const pull = moving ? rig.v * scale * absYawRate : 0, // metres a second squared to the inside of the turn
    targetBank = -Math.sign(rig.yawRate) * Math.min(LEAN_MOST, LEAN * pull * sstep(0.3, 1.5, pull));
  if (deltaSeconds > 1e-4) rig.bank += (targetBank - rig.bank) * Math.min(1, deltaSeconds * 5);
  else if (jumped) rig.bank = 0;
  if (Math.abs(rig.bank) < 1e-7 && targetBank === 0) rig.bank = 0;

  const foreRise = girdleRise(rig.gait, 0, rig.ph) * legLength * lively + rig.ground[0],
    hindRise = girdleRise(rig.gait, 1, rig.ph) * legLength * lively + rig.ground[1],
    pitch = -Math.atan2(foreRise - hindRise, rig.span) + pose.pitch,
    bank = rig.bank + (pose.roll || 0),
    banked = Math.abs(bank) > 1e-7,
    sinBank = banked ? Math.sin(bank) : 0,
    cosBank = banked ? Math.cos(bank) : 1,
    joints = rig.joints,
    bones = rig.bones,
    rootX = rig.aside,
    // lower at speed, to reach further, and leaning, so that the shoulder on the outside is no higher than it was
    rootY =
      joints[0][1] +
      (foreRise + hindRise) / 2 +
      pose.dy -
      (rig.o.low ?? 0) * legLength * lively -
      rig.o.crouch * legLength * sstep(0.5, 1.8, u) -
      Math.abs(Math.sin(rig.bank) * rig.legs[0].px),
    rootZ = joints[0][2] + pose.dz,
    reachOf = g => (rig.legs[g * 2].z - rig.legs[g * 2].fz + rig.legs[g * 2 + 1].z - rig.legs[g * 2 + 1].fz) / (2 * legLength),
    chest = -now[FLEX] * reachOf(0) + pose.chest,
    hips = -now[FLEX] * reachOf(1) + pose.hips;
  rig.pitch = pitch;
  rig.y = banked ? rootY * cosBank - joints[0][1] : rootY - joints[0][1];
  bones[0].position.set(rootX - rootY * sinBank, rootY * cosBank, rootZ);
  // it leans as a whole, pitched as it is, so that the legs' planes stay true; one thrown on its back turns over about its own length
  bones[0].rotation.set(pitch, bones[0].rotation.y, (banked ? bank : 0) + Math.PI * (pose.flip || 0), pose.flip ? 'XYZ' : 'ZXY');
  swayTrunk(rig, lively, Math.sign(rig.legs[0].fx), deltaSeconds);
  const { trunk } = rig,
    sinPitch = Math.sin(pitch),
    cosPitch = Math.cos(pitch);
  bones[BONE.chest].rotation.set(chest, trunk.chestYaw, trunk.chestRoll);
  bones[BONE.hips].rotation.set(hips, trunk.hipsYaw, trunk.hipsRoll);
  const tall = legLength * scale,
    quickest =
      jumped || !deltaSeconds // set down, or asked for a pose in no time: the legs are where it has them
        ? Infinity
        : ((SWINGS + SWINGS_FASTER * Math.abs(rig.v) * scale) * (1 + SWINGS_FLAT_OUT * sstep(1.8, 2.6, u)) * deltaSeconds) /
          Math.sqrt(tall);
  _hung.high = legLength;
  _hung.quickest = quickest;
  for (let k = 0; k < 4; k++) {
    const leg = rig.legs[k];
    if (!(k & 1)) {
      // the girdle's joint, for both its legs, and how the girdle is turned there
      const girdle = leg.hind ? BONE.hips : BONE.chest,
        gy = joints[girdle][1] - joints[0][1],
        gz = joints[girdle][2] - joints[0][2],
        up = rootY + gy * cosPitch - gz * sinPitch;
      _joint.set(rootX - up * sinBank, up * cosBank, rootZ + gy * sinPitch + gz * cosPitch);
      _girdle
        .setFromAxisAngle(AHEAD, banked ? bank : 0)
        .multiply(_turn.setFromAxisAngle(ACROSS, pitch))
        .multiply(bones[girdle].quaternion);
    }
    // then the leg's pivot, carried with the girdle
    const glide = leg.habit.glide * (leg.z - leg.fz), // a shoulder blade slides on the ribs with its leg's reach
      held = pose.legs && pose.legs[k] ? pose.legs[k] : null;
    bones[leg.bone].position.z = leg.pz + glide;
    _pivot
      .set(leg.px, leg.py, leg.pz + glide)
      .applyQuaternion(_girdle)
      .add(_joint);
    leg.fold = moving ? now[FOLD + (k >> 1)] : lerp(IDLE_FOLD, leg.fold, leg.air);
    solveLeg(bones, leg, _hung, held);
  }
}

/**
 * Puts a rig's skeleton under a skinned mesh: its root bone made a child of the mesh, the bones' matrices brought up to date, and
 * the mesh bound to them as they stand (the rest pose, for a rig just made).
 * @param {THREE.SkinnedMesh} mesh The beast's skin.
 * @param {{ bones: THREE.Bone[] }} rig A rig from `makeRig`.
 * @param {THREE.SkinnedMesh[]} [others=[]] Lighter skins of the same beast, beside `mesh` in its group, bound to the same bones.
 * @returns {THREE.Skeleton} The skeleton, its bones placed relative to `mesh` (`skinAboutMesh`).
 */
function bindRig(mesh, rig, others = []) {
  mesh.add(rig.bones[0]);
  rig.bones[0].updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(rig.bones);
  mesh.bind(skeleton);
  for (const other of others) other.bind(skeleton, mesh.bindMatrix);
  return skinAboutMesh(skeleton, mesh, others); // exact far from the origin (motion/bodies/skin-about-mesh.js)
}

// Keyed by bone identity rather than bone.userData: Object3D.clone() deep-copies userData,
// so storing a bone's rest position on userData would carry one bone's rest onto any clone.
const boneRestPositions = new WeakMap();

/**
 * Records a bone's current local position as its rest position if not already stored, and returns it.
 * @param {THREE.Bone} bone The bone whose rest position is remembered.
 * @returns {THREE.Vector3} The remembered rest position.
 */
function rememberBoneRest(bone) {
  let rest = boneRestPositions.get(bone);
  if (!rest) {
    rest = bone.position.clone();
    boneRestPositions.set(bone, rest);
  }
  return rest;
}

/**
 * Restores a bone's local position to its remembered rest position, if one has been recorded.
 * @param {THREE.Bone} bone The bone to restore.
 * @returns {boolean} True when a remembered rest position existed and was restored.
 */
function restoreBoneRest(bone) {
  const rest = boneRestPositions.get(bone);
  if (!rest) return false;
  bone.position.copy(rest);
  return true;
}

export { BONE, QUADRUPED_BONES, EYE_BONES, LEGS, MANE_BONES, bindRig, makeRig, rememberBoneRest, restoreBoneRest, stepRig };
