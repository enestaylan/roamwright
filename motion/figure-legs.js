/**
 * The legs and the hips of a person's figure: a figure on its feet strides from hip to planted sole (figure-locomotion.js),
 * takes alternating pivot steps when turning in place, shifts its weight from one leg to the other where it stands, or buckles
 * asymmetrically through its knees when collapsing; one seated, kneeling or climbing bends its knees as its pose has solved
 * them (figure-seat.js); the hips go over the bearing foot, and the trunk turns with the shoulders against the leading leg.
 * Each step reads and writes the frame's work record (figure-pose.js). Angles are radians, lengths figure units.
 * @module
 */
import { solveCollapseBiomechanics } from './action-dynamics.js';
import { clamp, lerp, sstep } from '../math/scalar.js';
import { BEND, LL, LR, SHIFT, SINK } from './figure-gestures.js';
import { HIPS as HIP, SHANK, THIGH } from './figure-bones.js';
import { HIPS, LIE, THIGH_L, THIGH_R, TRUNK } from './figure-pose-table.js';

const POSTURE_RATE = 4.5, // how fast a figure settles into or out of a seat, a kneel or a climb, a second
  MAX_STANCE = 0.56; // a pose plants a foot at most this far ahead of or behind the hips, in figure units
// Where a pose that swings a leg by `angle` plants its foot, forward of the hips, in figure units.
const plantedAt = angle => clamp(-HIP * Math.sin(angle), -MAX_STANCE, MAX_STANCE);
/**
 * The legs of a world's people.
 * @param {object} options
 * @param {function(object): {momentum: object}} options.motionOf - An actor's steering and momentum (figure-locomotion.js).
 * @param {Function} options.stride - The stride solver (figure-locomotion.js: stride).
 * @param {{kneeOf: Function, freeKnees: Function}} options.seat - The seat's knees (figure-seat.js).
 * @returns {{startStride: Function, legs: Function, beastLegs: Function}} startStride(a, w, dt, t): the stride of a figure on
 *   its feet, as far as it is on them, and how far it is seated and its legs do not stand; legs(a, w): the hips, thighs,
 *   knees, feet and toes; beastLegs(a, w): a beast's two swinging legs.
 */
function createFigureLegs({ motionOf, stride, seat }) {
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
  function startStride(a, w, dt, t) {
    const { gesture, act, blow, onFeet } = w,
      pose = a.cur,
      mom = motionOf(a).momentum,
      upright = !w.sitting && !w.kneeling && pose[LIE] < 0.02 && pose[HIPS] > -0.1,
      standing = (a.standing += ((upright && !w.walking && Math.abs(a.spin) < 0.25 ? 1 : 0) - a.standing) * Math.min(1, dt * 3));
    // standing people shift their weight from one leg to the other, slowly and each in their own time: 1 with it on the right leg
    if (standing > 0.01) {
      const sway = clamp(Math.sin(t * a.weightRate + a.seed * 40) * 2.2, -1, 1);
      w.weight = sway * (1.5 - 0.5 * sway * sway) * standing;
    } else w.weight = 0;
    w.legsOff = a.legsOff += ((w.sitting || w.kneeling || w.legsFree ? 1 : 0) - a.legsOff) * Math.min(1, dt * POSTURE_RATE);
    const sink = (gesture ? gesture[SINK] : 0) + (act ? act[SINK] : 0) + (blow ? blow.sink * blow.w : 0) + mom.hipDrop * onFeet;
    w.shift =
      (gesture ? gesture[SHIFT] : 0) +
      (act ? act[SHIFT] : 0) +
      (blow ? blow.shift * blow.w : 0) +
      (w.transition ? w.transition.hipShift : 0);
    w.seated = a.seated += ((w.sitting ? 1 : 0) - a.seated) * Math.min(1, dt * POSTURE_RATE);
    w.lean += mom.leanPitch * onFeet;
    const gait = (w.gait =
      onFeet > 0.01
        ? stride(
            a,
            dt,
            w.size,
            pose[TRUNK] + w.lean,
            pose[HIPS] + sink,
            w.shift,
            plantedAt(pose[THIGH_L]),
            plantedAt(pose[THIGH_R]),
            w.grounded && !w.kneeling,
            STAND_LIST * w.weight,
          )
        : null);
    w.go = gait ? gait.go * onFeet : 0;
    w.run = gait ? gait.run * onFeet : 0;
    w.swing = gait ? gait.swing * onFeet : 0;
    w.armSwing = gait ? gait.arms * onFeet : 0;
    w.tip = gait ? gait.lean * onFeet : 0;
    w.lean += w.tip;
    w.cloak += w.go * (0.09 + Math.min(0.42, a.speed * 0.07)) + (gait ? gait.turnActive * onFeet * 0.06 : 0);
  }
  const STAND_LIST = 0.055, // radians the hips list toward the free leg of someone standing with the weight on the other
    SPINE_TWIST = 0.55, // the share of a pose's, a gesture's or a blow's turn of the trunk that the chest makes over the hips
    SHOULDER_TURN = [0.08, 0.13], // radians the shoulders turn against the hips with the arm that comes forward, walking and running
    SHOULDERS_LEVEL = 0.7, // how much of the hips' list the chest undoes, so that the shoulders tip the other way and the head stays over the feet
    FOOT_BENDS = [-0.8, 1.2], // as far as an ankle bends, toes up and toes down, radians
    STIRRUP = -0.1, // a rider's soles, heels a little down
    KNEEL_FOOT = -0.12, // the foot behind a knee on the ground stands on its toes, which bend flat under it
    KNEEL_TOES = -1.0,
    LYING_FOOT = 0.4, // the feet of someone lying fall forward
    FREE_FOOT = 0.3, // and a climber's or a crawler's hang a little
    KNEE_FOLD = 1.6, // the most a knee bends under a raised thigh, and by how much more than the thigh
    KNEE_FOLLOW = 1.05,
    WEIGHT_SHIFT = 0.027, // how far the hips go across as a standing figure shifts its weight, and how much the free knee relaxes
    FREE_KNEE = 0.115,
    STEP_SWAY = 0.012, // how far the hips go over the bearing foot in a walk
    FEET_STAY = 1, // how much of the trunk's turn the legs undo
    ROBED_KNEES = 0.03, // how far apart a seated figure's knees go, in a robe and not
    SEATED_KNEES = 0.085,
    ASTRIDE = 0.55; // how far a rider's legs go out round the horse's barrel
  // A foot's turn at the ankle when its owner is not on their feet: flat on the floor before a seat or planted before a knee
  // on the ground (`level`: the turn that levels the sole under this shin), in a stirrup, up on its toes behind that knee (the
  // right one), fallen forward lying down.
  // How far a knee bends for the heel to come back to the hip's own height under a thigh raised `thigh` (less is raised).
  const heelDown = thigh => (thigh < 0 ? -thigh + Math.asin(Math.min(1, (THIGH * Math.sin(-thigh)) / SHANK)) : 0);
  function restingFoot(a, w, level, lie, left) {
    const kneel = w.kneeling ? w.legsOff - w.seated : 0,
      free = w.legsFree ? w.legsOff : 0,
      hanging = a.pose === 'suspended' || a.pose === 'bound' || a.pose === 'crucified' ? 0.54 : FREE_FOOT;
    return (
      w.seated * (level + (a.mount ? STIRRUP : 0)) +
      kneel * (left ? level : KNEEL_FOOT) +
      free * hanging +
      sstep(0.3, 0.8, lie) * LYING_FOOT
    );
  }
  // The legs stand, crouch and stride from hip to planted sole; the trunk turns a little with each step.
  function legs(a, w) {
    const { gait, onFeet, legsOff, seated } = w,
      pose = a.cur,
      lie = pose[LIE],
      recumbent = sstep(0.25, 0.85, lie),
      side = a.seed >= 0.5 ? 1 : -1;
    let thighL = w.thighL,
      thighR = w.thighR,
      shinL = clamp(-thighL, 0, KNEE_FOLD) * KNEE_FOLLOW,
      shinR = clamp(-thighR, 0, KNEE_FOLD) * KNEE_FOLLOW,
      recumbentSplay = 0;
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
            shinR += drawn * 1.48;
          } else {
            thighL -= drawn;
            shinL += drawn * 1.48;
          }
          recumbentSplay = 0.22 * recumbent;
        }
        w.twist += 0.14 * side * recumbent;
      } else if (a.pose === 'lie' && w.grounded) {
        const drawn = 0.3 * recumbent;
        thighR -= drawn;
        shinR += drawn * 1.42;
        recumbentSplay = 0.14 * recumbent;
      } else if (a.pose === 'lie') {
        recumbentSplay = 0.07 * recumbent;
      }
      if (a.fall >= 0) {
        // on the back, a knee drawn up sets its heel on the ground again: the shin comes down as far as the thigh went up
        shinL = lerp(shinL, Math.max(shinL, heelDown(thighL)), recumbent);
        shinR = lerp(shinR, Math.max(shinR, heelDown(thighR)), recumbent);
      }
    }
    if (gait) {
      thighL = lerp(thighL, gait.thighL, onFeet);
      thighR = lerp(thighR, gait.thighR, onFeet);
      shinL = lerp(shinL, gait.kneeL, onFeet);
      shinR = lerp(shinR, gait.kneeR, onFeet);
      w.rise = lerp(w.rise, gait.rise, onFeet);
    }
    if (w.legsFree) {
      // a climber's and a crawler's legs: the thigh as the gesture has it, the knee bent under it
      if (w.gesture) {
        thighL += w.gesture[LL];
        thighR += w.gesture[LR];
      }
      freeKnees(a, thighL, thighR);
    }
    const activeLegsOff = legsOff * (1 - sstep(0.08, 0.5, lie));
    if (activeLegsOff > 0.01) {
      shinL = lerp(shinL, kneeOf(a, true), activeLegsOff);
      shinR = lerp(shinR, kneeOf(a, false), activeLegsOff);
    }
    // Knee-first asymmetric buckling while falling or rising between upright and recumbent postures.
    if (lie > 0.01 && (lie < 0.999 || Math.abs(a.poseSpeed[LIE]) > 0.02)) {
      const col = solveCollapseBiomechanics(lie, a.poseSpeed[LIE], a.fall, a.seed, _collapse);
      if (side > 0) {
        thighR += col.leadThighPitch;
        shinR = clamp(shinR + col.leadKneeBend, 0, 2.25);
        thighL += col.trailThighPitch;
        shinL = clamp(shinL + col.trailKneeBend + col.impactBounce * 0.55, 0, 2.15);
      } else {
        thighL += col.leadThighPitch;
        shinL = clamp(shinL + col.leadKneeBend, 0, 2.25);
        thighR += col.trailThighPitch;
        shinR = clamp(shinR + col.trailKneeBend + col.impactBounce * 0.55, 0, 2.15);
      }
      w.twist += col.pelvisTwist;
    }
    let across = -STEP_SWAY * (gait ? gait.bearing * onFeet : 0); // the hips go over the foot that bears the weight
    const weight = w.weight;
    if (weight) {
      // the weight on one leg: the hips across over it, the free knee relaxed
      const relax = Math.abs(weight) * FREE_KNEE;
      across += WEIGHT_SHIFT * weight;
      if (weight > 0) {
        thighL -= relax;
        shinL += relax * 1.95;
      } else {
        thighR -= relax;
        shinR += relax * 1.95;
      }
    }
    // the trunk turns in two parts: the shoulders against the hips in a stride (the shoulder of the arm that comes forward goes
    // forward with it, the hip of the leg that leads with that), and of a turn the pose makes the chest takes the larger share; the
    // legs undo the whole trunk's turn below it, the head the shoulders' above (figure-head.js)
    const shoulderTurn = -w.armSwing * lerp(SHOULDER_TURN[0], SHOULDER_TURN[1], w.run) * (a.robe ? 0.75 : 1),
      spine = w.twist * SPINE_TWIST,
      twist = w.twist - spine,
      hipTurn = gait ? gait.turn * onFeet : 0,
      list = gait ? gait.list * onFeet : 0,
      legsOut = -2.07 * across,
      kneesOut = seated * (a.robe ? ROBED_KNEES : SEATED_KNEES);
    w.bodyTwist = w.twist + shoulderTurn;
    w.tilt = across - list * SHOULDERS_LEVEL;
    a.root.position.set(across * 1.93, -a.lx * Math.abs(across), w.shift);
    a.root.rotation.z = across;
    a.root.rotation.y = twist;
    a.pelvis.rotation.set(0, hipTurn, list);
    w.bend = (w.gesture ? w.gesture[BEND] : 0) + (w.act ? w.act[BEND] : 0); // how far the trunk is bent forward at the waist: the chest takes it with the breath (figure-head.js)
    a.chest.rotation.y = spine + shoulderTurn;
    a.chest.rotation.z = -list * SHOULDERS_LEVEL;
    // each leg's joint goes where the hips' turn and list carry it (as the stride solved the legs)
    const jointZ = a.lx * Math.sin(hipTurn),
      jointY = a.lx * Math.sin(list);
    a.legL.position.set(-a.lx, HIP - jointY, jointZ);
    a.legR.position.set(a.lx, HIP + jointY, -jointZ);
    a.legL.rotation.y = a.legR.rotation.y = -twist * FEET_STAY; // the feet stay pointing where they were planted
    a.legL.rotation.x = thighL;
    a.legR.rotation.x = thighR;
    a.legL.rotation.z = legsOut - kneesOut - recumbentSplay;
    a.legR.rotation.z = legsOut + kneesOut + recumbentSplay;
    if (a.mount) {
      a.legL.rotation.z -= ASTRIDE;
      a.legR.rotation.z += ASTRIDE;
    }
    // the feet: each sole as the stride has it (flat on the ground, on its heel, up on its toes), or as the pose leaves it
    const trunk = pose[TRUNK] + w.lean;
    let footL = restingFoot(a, w, -(trunk + thighL + shinL), lie, true),
      footR = restingFoot(a, w, -(trunk + thighR + shinR), lie, false);
    if (gait) {
      footL = lerp(footL, gait.soleL - thighL - shinL, onFeet);
      footR = lerp(footR, gait.soleR - thighR - shinR, onFeet);
    }
    const bankRoll = !a.mount ? motionOf(a).momentum.bankRoll * onFeet : 0,
      roll = (gait ? gait.roll : 0) - bankRoll; // flat across the ground too, even when the body banks into a turn
    a.footL.rotation.set(clamp(footL, FOOT_BENDS[0], FOOT_BENDS[1]), 0, (roll - across - a.legL.rotation.z) * onFeet);
    a.footR.rotation.set(clamp(footR, FOOT_BENDS[0], FOOT_BENDS[1]), 0, (roll - across - a.legR.rotation.z) * onFeet);
    a.toesL.rotation.x = gait ? gait.toesL * onFeet : 0;
    a.toesR.rotation.x = (gait ? gait.toesR * onFeet : 0) + (w.kneeling ? (legsOff - seated) * KNEEL_TOES : 0);
    a.shinL.rotation.x = shinL;
    a.shinR.rotation.x = shinR;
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
  function beastLegs(a, w) {
    if (!a.legL) return;
    a.legL.rotation.x = w.thighL;
    a.legR.rotation.x = w.thighR;
  }

  return { beastLegs, legs, startStride };
}

export { createFigureLegs };
