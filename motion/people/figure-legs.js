/**
 * The legs and the hips of a person's figure: a figure on its feet strides from hip to planted sole (figure-locomotion.js),
 * takes alternating pivot steps when turning in place, shifts its weight from one leg to the other where it stands, or buckles
 * asymmetrically through its knees when collapsing; one seated, kneeling or climbing bends its knees as its pose has solved
 * them (figure-seat.js); the hips go over the bearing foot, and the trunk turns with the shoulders against the leading leg.
 * Each step reads and writes the frame's work record (figure-pose.js). Angles are radians, lengths figure units.
 *
 * @level part
 * @module
 */
import { Euler } from 'three';
import { solveCollapseBiomechanics } from '../bodies/action-dynamics.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { releaseCrawl } from './figure-crawl.js';
import { FIGURE_ACTS } from './figure-acts.js';
import { HIPS_TURN } from './figure-act-moments.js';
import { BEND, LEAN, LL, LR, SHIFT, SINK, STEP_L, STEP_R, TWIST, WEIGHT } from './gesture-parts.js';
import { HIPS as HIP, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { sitAstride } from './figure-astride.js';
import { standingWeight } from './standing-weight.js';
import { POSE_HIPS, POSE_LIE, POSE_THIGH_L, POSE_THIGH_R, POSE_TRUNK } from '../bodies/figure-pose-table.js';

const DEAD_KNEE = 1.48, // how much a dead leg drawn up bends at the knee, for each radian at the hip,
  FREE_SHIN = 1.95, // and the free leg of one who stands with the weight on the other
  KNEE_FOLDS = 2.25, // radians the knee that gives first folds to at most in a fall,
  TRAILING_FOLDS = 2.15; // and the other

const POSTURE_RATE = 4.5, // how fast a figure settles into or out of a seat, a kneel or a climb, a second
  RELAX_RATE = 7, // and how fast the legs of one lying down relax, or gather to get up
  ACTS_ON_BOTH = 0.3, // how much of its lean onto one leg a stander keeps while it does something: that is done from both
  SQUAT = 0.36, // figure units: the lowest an act takes the hips, as a stander stoops to the ground; who crouches is near it already
  MAX_STANCE = 0.56; // a pose plants a foot at most this far ahead of or behind the hips, in figure units
const _thigh = new Euler();
// Where a pose that swings a leg by `angle` plants its foot, forward of the hips, in figure units.
const plantedAt = angle => clamp(-HIP * Math.sin(angle), -MAX_STANCE, MAX_STANCE);
/**
 * The legs of a world's people.
 * @param {object} options
 * @param {function(object): {momentum: object}} options.motionOf - An actor's steering and momentum (figure-locomotion.js).
 * @param {Function} options.stride - The stride solver (figure-locomotion.js: stride).
 * @param {function(object): object} options.gaitOf - An actor's own gait (figure-locomotion.js: gaitOf).
 * @param {{kneeOf: Function, freeKnees: Function}} options.seat - The seat's knees (figure-seat.js).
 * @returns {{startStride: Function, legs: Function, beastLegs: Function}} startStride(a, work, dt, t): the stride of a figure on
 *   its feet, as far as it is on them, and how far it is seated and its legs do not stand; legs(a, work): the hips, thighs,
 *   knees, feet and toes; beastlegs(a, work): a beast's two swinging legs.
 */
function createFigureLegs({ motionOf, stride, gaitOf, seat }) {
  const { crossedLeg, freeKnees, kneeOf, placedSeat } = seat;
  const _collapse = {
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

  // The stride of a figure on its feet, as far as it is on them: how fast it goes, how far towards a run, the swing of its
  // legs, and the lean it takes into its pace. Also how far it is seated, and how far its legs do not stand.
  function startStride(a, work, dt, t) {
    const { act, blow, onFeet } = work,
      gesture = work.gesture ?? work.spent,
      pose = a.cur,
      state = motionOf(a),
      mom = state.momentum,
      upright = !work.sitting && !work.kneeling && pose[POSE_LIE] < 0.02 && pose[POSE_HIPS] > -0.1,
      standing = (a.standing += ((upright && !work.walking && Math.abs(a.spin) < 0.25 ? 1 : 0) - a.standing) * Math.min(1, dt * 3));
    if (state.crawling) {
      releaseCrawl(a);
      state.crawling = false;
    }
    // standing people shift their weight from one leg to the other, each in their own time: 1 with it on the right leg
    work.weight =
      standing > 0.01
        ? clamp(
            standingWeight(t, a.seed) * (a.act ? ACTS_ON_BOTH : 1) + (act ? act[WEIGHT] : 0) + (blow ? blow.weight * blow.w : 0),
            -1,
            1,
          ) * standing
        : 0;
    work.style = gaitOf(a); // its own way of walking, which the arms and the head take too
    work.stoop = work.style.stoop * onFeet * (1 - pose[POSE_LIE]);
    work.upright = work.style.upright * standing * onFeet;
    work.lead = state.lead; // how far the head goes ahead into a turn: the chest takes a share, the feet come last
    const off = work.sitting || work.kneeling || work.legsFree ? 1 : 0;
    work.legsOff = a.legsOff += (off - a.legsOff) * Math.min(1, dt * (off ? POSTURE_RATE : 12));
    let sink =
      (gesture ? gesture[SINK] : 0) +
      (act ? act[SINK] : 0) +
      (blow ? blow.sink * blow.w : 0) +
      mom.hipDrop * onFeet +
      work.change.lift +
      STANDS_TALL * work.upright;
    work.shift =
      (gesture ? gesture[SHIFT] : 0) +
      (act ? act[SHIFT] : 0) +
      (blow ? blow.shift * blow.w : 0) +
      (work.transition ? work.transition.hipShift : 0) +
      work.change.hips -
      STOOP_BACK * work.stoop;
    work.rise += work.change.lift;
    work.seated = a.seated += ((work.sitting ? 1 : 0) - a.seated) * Math.min(1, dt * POSTURE_RATE);
    work.lean += mom.leanPitch * onFeet;
    if (act) {
      // the hips come down with the lean as well as with the act's own stoop
      const rests = HIP * Math.cos(pose[POSE_TRUNK]) + pose[POSE_HIPS],
        stoops = HIP * Math.cos(pose[POSE_TRUNK] + work.lean) + pose[POSE_HIPS] + sink;
      sink += Math.max(0, Math.min(rests, SQUAT) - stoops);
    }
    const ahead = STAGGER * (((a.seed * 5.7) % 1) - 0.5); // each stands with a foot of their own ahead
    const under = a.y;
    const gait = (work.gait =
      onFeet > 0.01
        ? stride(
            a,
            dt,
            work.size,
            pose[POSE_TRUNK] + work.lean,
            pose[POSE_HIPS] + sink,
            work.shift,
            work.change.on && a.feet ? a.feet[0] : plantedAt(pose[POSE_THIGH_L]) + ahead + a.footing + (act ? act[STEP_L] : 0),
            work.change.on && a.feet ? a.feet[1] : plantedAt(pose[POSE_THIGH_R]) - ahead + a.footing + (act ? act[STEP_R] : 0),
            work.grounded && !work.kneeling,
            -work.weight,
          )
        : null);
    if (gait && a.fixY === null) a.y = lerp(under, a.y, onFeet); // the feet have the height as far as they bear the body
    work.go = gait ? gait.go * onFeet : 0;
    work.run = gait ? gait.run * onFeet : 0;
    work.swing = gait ? gait.swing * onFeet : 0;
    work.armSwing = gait ? gait.arms * onFeet : 0;
    work.elbowSwing = gait ? gait.elbows * onFeet : 0;
    work.armReach = gait ? gait.armReach : 0;
    if (gait) work.weight = -gait.bearing * (1 - gait.go) * onFeet; // where it really is: brought over for a step, or a stander's own
    work.tip = gait ? gait.lean * onFeet : 0;
    work.lean += work.tip;
    work.cloak += work.go * (0.09 + Math.min(0.42, a.speed * 0.07)) + (gait ? gait.turnActive * onFeet * 0.06 : 0);
  }
  const SPINE_TWIST = 0.55, // the share of a pose's, a gesture's or a blow's turn of the trunk that the chest makes over the hips
    CHEST_LEAD = 0.35, // the share of the head's lead into a turn that the chest takes over the hips
    SHOULDER_TURN = [0.08, 0.13], // radians the shoulders turn against the hips with the arm that comes forward, walking and running
    SHOULDERS_LEVEL = [0.9, 0.7], // how much of the hips' list the chest undoes, standing (the shoulders tip towards the leg that bears) and walking, so that the shoulders tip the other way and the head stays over the feet
    SHOULDERS_BACK = 0.05, // radians the shoulders turn against the hips of someone resting on one leg: an estimate
    AFOOT = 0.5, // how far on its feet the stride has a figure's legs, which nothing then eases: a foot has its place on the ground
    FOOT_BENDS = [-0.8, 1.2], // as far as an ankle bends, toes up and toes down, radians
    STOOP_BACK = 0.12, // figure units the hips go back for each radian the back is bent, for the whole to stay over the feet: an estimate
    STANDS_TALL = 0.03, // figure units the hips of one who holds himself upright are higher, as far as the leg that bears reaches
    SET_BACK = 0.075, // and radians his shoulders are set back over them: both estimates
    KNEEL_FOOT = -0.12, // the foot behind a knee on the ground stands on its toes, which bend flat under it
    KNEEL_TOES = -1.0,
    LYING_FOOT = 0.4, // the feet of someone lying fall forward
    FREE_FOOT = 0.3, // and a climber's or a crawler's hang a little
    // someone curled up on the side: the thighs drawn up to the belly and the knees folded, the upper leg further than the one it lies on,
    // both let down toward the ground (`aside`)
    CURL = { thigh: [-1.62, -1.38], knee: [1.95, 1.72], back: 0.5, aside: 0.2 },
    KNEE_FOLD = 1.6, // the most a knee bends under a raised thigh, and by how much more than the thigh
    KNEE_FOLLOW = 1.05,
    WEIGHT_SHIFT = 0.033, // how far a standing figure tips across, which carries its hips twice as far (6 cm), as it rests on one leg; and how much the free knee relaxes
    FREE_KNEE = 0.06, // besides what the hip that drops on its side bends it
    // Left to themselves people stand with the heels 17 cm apart and 14 degrees between the feet (McIlroy and Maki 1997,
    // Clinical Biomechanics 12, 66), and one foot a little ahead; and walk with the toes out about as far.
    TOES_OUT = 0.12, // radians each foot points out,
    FREE_TOES = 0.2, // the more so the one that is free,
    STAGGER = 0.08, // and figure units one is ahead of the other, at the most
    APART = [-0.015, 0.05], // radians each leg stands further out than its hip: the narrowest stander's, and how much more the widest's
    PLANTED = 0.03, // and how much more one who holds himself upright: an estimate
    STEP_SWAY = 0.015, // how far the hips go over the bearing foot in a walk
    STEP_NARROW = 0.045, // radians each leg comes in under a walker, the feet landing close to the line they walk (a stander's stay apart)
    ROBED_KNEES = 0.03, // how far apart a seated figure's knees go, in a robe and not
    SEATED_KNEES = 0.085;
  // A foot's turn at the ankle when its owner is not on their feet: flat on the floor before a seat or planted before a knee
  // on the ground (`level`: the turn that levels the sole under this shin), up on its toes behind that knee (the
  // right one), fallen forward lying down.
  // How far a knee bends for the heel to come back to the hip's own height under a thigh raised `thigh` (less is raised).
  const heelDown = thigh => (thigh < 0 ? -thigh + Math.asin(Math.min(1, (THIGH * Math.sin(-thigh)) / SHANK)) : 0);
  function restingFoot(a, work, level, lie, left) {
    const kneel = work.kneeling ? work.legsOff - work.seated : 0,
      free = work.legsFree ? work.legsOff : 0,
      hanging = a.pose === 'suspended' || a.pose === 'bound' || a.pose === 'crucified' ? 0.54 : FREE_FOOT;
    return work.seated * level + kneel * (left ? level : KNEEL_FOOT) + free * hanging + sstep(0.3, 0.8, lie) * LYING_FOOT;
  }
  // The legs stand, crouch and stride from hip to planted sole; the trunk turns a little with each step.
  function legs(a, work) {
    const { gait, onFeet, legsOff, seated } = work,
      pose = a.cur,
      lie = pose[POSE_LIE],
      recumbent = sstep(0.25, 0.85, lie),
      side = a.seed >= 0.5 ? 1 : -1;
    let thighL = work.thighL,
      thighR = work.thighR,
      shinL = clamp(-thighL, 0, KNEE_FOLD) * KNEE_FOLLOW,
      shinR = clamp(-thighR, 0, KNEE_FOLD) * KNEE_FOLLOW,
      recumbentSplay = 0;
    // A hand reaching from one knee flexes the spine. Pitching the whole rig here
    // drives the planted foot underground and lifts the trailing shin.
    const kneels = work.kneeling || (a.low === 'up' && a.wasLow === 'kneel'), // or is getting up from it, and gives the bend back by degrees
      slope = work.groundConform?.mode === 1 ? work.groundConform.crawlPitch : 0, // what a crawler has left of the ground's slope is the whole body's
      hinge = kneels ? (work.lean + slope) * Math.max(0, legsOff - seated) : 0;
    work.lean -= hinge;
    if (!work.legsFree && !a.mount && recumbent < 1) {
      // the legs a seat or a knee on the ground holds stay where they are as the body over them leans
      const kept = work.lean * (1 - recumbent);
      thighL -= kept;
      thighR -= kept;
    }
    const resting = (a.support || a.pose) === 'lie' ? 1 : 0;
    a.atRest = recumbent > 0.01 && a.atRest >= 0 ? a.atRest + (resting - a.atRest) * Math.min(1, work.dt * RELAX_RATE) : resting;
    if (recumbent > 0.01) {
      if (a.pose === 'dead') {
        const drawn = (0.36 + 0.28 * a.seed) * recumbent;
        if (a.fall < 0) {
          // Face-down: keep thighs flat against the floor and let one lower leg relax gently upward instead of driving a knee into the ground.
          if (side > 0) shinR += drawn * 0.45;
          else shinL += drawn * 0.45;
          recumbentSplay = 0.14 * recumbent;
        } else {
          if (side > 0) {
            thighR -= drawn;
            shinR += drawn * DEAD_KNEE;
          } else {
            thighL -= drawn;
            shinL += drawn * DEAD_KNEE;
          }
          recumbentSplay = 0.22 * recumbent;
        }
        work.twist += 0.14 * side * recumbent;
      } else if (a.atRest > 0.001) {
        const drawn = 0.3 * recumbent * a.atRest;
        if (work.grounded) {
          thighR -= drawn;
          shinR += drawn * 1.42;
        }
        recumbentSplay = (work.grounded ? 0.14 : 0.07) * recumbent * a.atRest;
      }
      if (a.fall >= 0) {
        // on the back, a knee drawn up sets its heel on the ground again: the shin comes down as far as the thigh went up
        shinL = lerp(shinL, Math.max(shinL, heelDown(thighL)), recumbent);
        shinR = lerp(shinR, Math.max(shinR, heelDown(thighR)), recumbent);
      }
    }
    if (work.curl > 0) {
      const left = side > 0 ? 0 : 1; // the left leg is on top where the body rolls onto its right (figure-body-place.js)
      thighL = lerp(thighL, CURL.thigh[left], work.curl);
      thighR = lerp(thighR, CURL.thigh[1 - left], work.curl);
      shinL = lerp(shinL, CURL.knee[left], work.curl);
      shinR = lerp(shinR, CURL.knee[1 - left], work.curl);
      recumbentSplay *= 1 - work.curl;
    }
    a.afoot = !!gait && onFeet > AFOOT;
    if (gait) {
      thighL = lerp(thighL, gait.thighL, onFeet);
      thighR = lerp(thighR, gait.thighR, onFeet);
      shinL = lerp(shinL, gait.kneeL, onFeet);
      shinR = lerp(shinR, gait.kneeR, onFeet);
      work.rise = lerp(work.rise, gait.rise, onFeet);
    }
    if (work.legsFree) {
      // a climber's and a crawler's legs: the thigh as the gesture has it, the knee bent under it
      if (work.gesture) {
        thighL += work.gesture[LL];
        thighR += work.gesture[LR];
      }
      freeKnees(a, thighL, thighR);
    }
    const activeLegsOff = legsOff * (1 - sstep(0.08, 0.5, lie));
    if (activeLegsOff > 0.01) {
      shinL = lerp(shinL, kneeOf(a, true), activeLegsOff);
      shinR = lerp(shinR, kneeOf(a, false), activeLegsOff);
    }
    // Knee-first asymmetric buckling while falling or rising between upright and recumbent postures.
    if (lie > 0.01 && (lie < 0.999 || Math.abs(a.poseSpeed[POSE_LIE]) > 0.02)) {
      const col = solveCollapseBiomechanics(lie, a.poseSpeed[POSE_LIE], a.fall, a.seed, _collapse);
      if (side > 0) {
        thighR += col.leadThighPitch;
        shinR = clamp(shinR + col.leadKneeBend, 0, KNEE_FOLDS);
        thighL += col.trailThighPitch;
        shinL = clamp(shinL + col.trailKneeBend + col.impactBounce * 0.55, 0, TRAILING_FOLDS);
      } else {
        thighL += col.leadThighPitch;
        shinL = clamp(shinL + col.leadKneeBend, 0, KNEE_FOLDS);
        thighR += col.trailThighPitch;
        shinR = clamp(shinR + col.trailKneeBend + col.impactBounce * 0.55, 0, TRAILING_FOLDS);
      }
      work.twist += col.pelvisTwist;
    }
    let across = -STEP_SWAY * work.style.sway * (gait ? gait.bearing * gait.sway * gait.go * onFeet : 0); // the hips go over the foot that bears the weight
    const weight = work.weight;
    if (weight) {
      // the weight on one leg: the hips across over it, the free knee relaxed
      const relax = Math.abs(weight) * FREE_KNEE * (1 - 0.8 * work.upright);
      across += WEIGHT_SHIFT * weight;
      if (weight > 0) {
        thighL -= relax;
        shinL += relax * FREE_SHIN;
      } else {
        thighR -= relax;
        shinR += relax * FREE_SHIN;
      }
    }
    // the trunk turns in two parts: the shoulders against the hips in a stride (the shoulder of the arm that comes forward goes
    // forward with it, the hip of the leg that leads with that), and of a turn the pose makes the chest takes the larger share; the
    // legs undo the whole trunk's turn below it, the head the shoulders' above (figure-head.js)
    const shoulderTurn = -work.armSwing * lerp(SHOULDER_TURN[0], SHOULDER_TURN[1], work.run) * work.style.arms,
      hipsLead = (work.act ? work.act[HIPS_TURN] - work.act[TWIST] : 0) + (work.blow ? work.blow.lead * work.blow.w : 0), // a stroke comes round from the hips
      spine = work.twist * SPINE_TWIST - hipsLead * (1 - SPINE_TWIST),
      twist = work.twist - spine,
      hipTurn = gait ? gait.turn * onFeet : 0,
      list = gait ? gait.list * onFeet : 0,
      legsOut = -2.07 * across,
      kneesOut =
        seated * (a.robe ? ROBED_KNEES : SEATED_KNEES) -
        work.go * STEP_NARROW * work.style.narrow +
        (1 - work.go) * onFeet * (APART[0] + APART[1] * ((a.seed * 3.3) % 1) + PLANTED * work.upright);
    const back = -SHOULDERS_BACK * weight * (1 - work.go);
    work.bodyTwist = work.twist + shoulderTurn + back;
    const level = list * lerp(SHOULDERS_LEVEL[0], SHOULDERS_LEVEL[1], work.go);
    work.tilt = across - level;
    const { hips } = work.change, // carried level, though the figure they are in is tipped
      tipped = pose[POSE_TRUNK] + work.lean;
    a.root.position.set(across * 1.93, -a.lx * Math.abs(across) + hips * Math.sin(tipped), work.shift - hips + hips * Math.cos(tipped));
    a.root.rotation.z = across;
    a.root.rotation.y = twist;
    a.pelvis.rotation.set(0, hipTurn, list);
    // With the pelvis fixed, a floor reach also needs the chest over the planted thigh.
    // Keep the reaching forearm directed down while the shoulder comes forward.
    const fold = work.kneeling && work.act && a.act?.A === FIGURE_ACTS.reachDown ? Math.max(0, legsOff - seated) * work.act[LEAN] * 2.1 : 0;
    work.armR -= fold;
    work.bend =
      work.stoop -
      SET_BACK * work.upright +
      fold +
      hinge +
      work.curl * CURL.back +
      (gait ? gait.nod * onFeet : 0) +
      ((work.gesture ?? work.spent)?.[BEND] ?? 0) +
      (work.act ? work.act[BEND] : 0) +
      work.change.bend; // how far the trunk is bent forward at the waist: the chest takes it with the breath (figure-head.js)
    a.chest.rotation.y = spine + shoulderTurn + back + work.lead * CHEST_LEAD;
    a.chest.rotation.z = -level;
    // each leg's joint goes where the hips' turn and list carry it (as the stride solved the legs)
    const jointZ = a.lx * Math.sin(hipTurn),
      jointY = a.lx * Math.sin(list);
    a.legL.position.set(-a.lx, HIP - jointY, jointZ);
    a.legR.position.set(a.lx, HIP + jointY, -jointZ);
    // the trunk's turn comes off before the thigh is lifted, so the feet stay where they were planted and point where they did
    const curled = side * work.curl * CURL.aside,
      outL = legsOut - kneesOut - recumbentSplay + curled + (gait ? gait.lateralL * onFeet : 0),
      outR = legsOut + kneesOut + recumbentSplay + curled + (gait ? gait.lateralR * onFeet : 0);
    a.legL.quaternion.setFromEuler(_thigh.set(thighL, -twist, outL, 'YXZ'));
    a.legR.quaternion.setFromEuler(_thigh.set(thighR, -twist, outR, 'YXZ'));
    // the feet: each sole as the stride has it (flat on the ground, on its heel, up on its toes), or as the pose leaves it
    const trunk = pose[POSE_TRUNK] + work.lean;
    let footL = restingFoot(a, work, -(trunk + thighL + shinL), lie, true),
      footR = restingFoot(a, work, -(trunk + thighR + shinR), lie, false);
    if (gait) {
      footL = lerp(footL, gait.soleL - thighL - shinL, onFeet);
      footR = lerp(footR, gait.soleR - thighR - shinR, onFeet);
    }
    const bankRoll = !a.mount ? motionOf(a).momentum.bankRoll * onFeet : 0,
      roll = (gait ? gait.roll : 0) - bankRoll; // flat across the ground too, even when the body banks into a turn
    const out = TOES_OUT * onFeet;
    a.footL.rotation.set(
      clamp(footL, FOOT_BENDS[0], FOOT_BENDS[1]),
      -out - FREE_TOES * Math.max(0, weight) * onFeet,
      (roll - across - outL) * onFeet,
    );
    a.footR.rotation.set(
      clamp(footR, FOOT_BENDS[0], FOOT_BENDS[1]),
      out + FREE_TOES * Math.max(0, -weight) * onFeet,
      (roll - across - outR) * onFeet,
    );
    a.toesL.rotation.x = gait ? gait.toesL * onFeet : 0;
    a.toesR.rotation.x = (gait ? gait.toesR * onFeet : 0) + (work.kneeling ? (legsOff - seated) * KNEEL_TOES : 0);
    a.shinL.rotation.set(shinL, 0, 0);
    a.shinR.rotation.set(shinR, 0, 0);
    if (a.mount) {
      if (work.act) work.rise += Math.max(0, work.act[SINK]) * seated; // out of the saddle, standing in the stirrups
      sitAstride(a, work, seated, trunk);
    }
    const crossSeat = !a.mount && seated > 0.01 && placedSeat(a);
    if (crossSeat && crossSeat.cross) crossLegs(a, seated);
  }
  // A cross-legged sitter's legs, as far as it is seated: its thighs out over the seat and its shins crossed before it.
  function crossLegs(a, seated) {
    for (const left of [true, false]) {
      const leg = crossedLeg(a, left),
        thigh = left ? a.legL : a.legR,
        foot = left ? a.footL : a.footR;
      thigh.rotation.set(
        lerp(thigh.rotation.x, leg.x, seated),
        lerp(thigh.rotation.y, leg.y, seated),
        lerp(thigh.rotation.z, leg.z, seated),
      );
      (left ? a.shinL : a.shinR).rotation.x = lerp((left ? a.shinL : a.shinR).rotation.x, leg.knee, seated);
      foot.rotation.set(lerp(foot.rotation.x, leg.foot, seated), 0, foot.rotation.z * (1 - seated));
    }
  }
  // A beast's legs (not one's on a skeleton of its own) swing as its walk has them.
  function beastLegs(a, work) {
    if (!a.legL) return;
    a.legL.rotation.x = work.thighL;
    a.legR.rotation.x = work.thighR;
  }

  return { beastLegs, legs, startStride };
}

export { createFigureLegs };
