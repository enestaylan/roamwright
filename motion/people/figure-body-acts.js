/**
 * One-shot actions which use the legs or put a palm on a moving part of the body.
 * @module
 */

import { Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const target = new Vector3(),
  wrist = new Vector3(),
  palm = new Vector3(0, -0.068, 0.012);

function cover(actor, reachArm, weight, ears) {
  const bone = ears ? actor.head : actor.pelvis;
  if (!bone) return;
  bone.updateWorldMatrix(true, false);
  for (let side = -1; side <= 1; side += 2) {
    const left = side < 0,
      arm = left ? actor.armL : actor.armR,
      fore = left ? actor.foreL : actor.foreR,
      hand = left ? actor.handL : actor.handR;
    if (!hand) continue;
    arm.parent.updateWorldMatrix(true, false);
    target.set(side * (ears ? 0.11 : 0.15), ears ? 0.145 : 0.035, ears ? 0 : 0.055).applyMatrix4(bone.matrixWorld);
    reachArm(arm, fore, hand, wrist, palm, target, side, weight);
  }
}

const LAID = { down: 0.42, arm: 0.05, chest: 0.13, below: 0.11, reach: 0.62 }; // how far down the upper arm a hand is laid (a share of it), how
// far an arm's and a chest's skin is from their middle, how far below the shoulders on a chest, and how far off it may be aimed
const shoulder = new Vector3(),
  elbow = new Vector3(),
  other = new Vector3();
/** The palm laid on the one it is held out to (`act.on`): on the chest of one who faces the doer, or on the nearer upper arm. */
function layOn(actor, reachArm, weight) {
  const on = actor.act.on;
  if (!on?.active || !on.armL || !on.foreL || !actor.handR || weight <= 0) return;
  actor.armR.updateWorldMatrix(true, false);
  on.foreL.updateWorldMatrix(true, false);
  on.foreR.updateWorldMatrix(true, false);
  const size = on.group.scale.y;
  shoulder.setFromMatrixPosition(on.armL.matrixWorld);
  other.setFromMatrixPosition(on.armR.matrixWorld);
  const dx = actor.x - on.x,
    dz = actor.z - on.z,
    apart = Math.hypot(dx, dz) || 1,
    // how far the line of the shoulders points at the doer: 0 for one face to face, 1 for one side-on
    across = other.x - shoulder.x,
    along = other.z - shoulder.z,
    aside = (across * dx + along * dz) / (apart * (Math.hypot(across, along) || 1));
  if (Math.abs(aside) > 0.6) {
    const right = aside > 0;
    if (right) shoulder.copy(other);
    elbow.setFromMatrixPosition((right ? on.foreR : on.foreL).matrixWorld);
    target.lerpVectors(shoulder, elbow, LAID.down);
    target.x += (dx / apart) * LAID.arm * size;
    target.z += (dz / apart) * LAID.arm * size;
  } else {
    target.addVectors(shoulder, other).multiplyScalar(0.5);
    target.y -= LAID.below * size;
    target.x += (dx / apart) * LAID.chest * size;
    target.z += (dz / apart) * LAID.chest * size;
  }
  shoulder.setFromMatrixPosition(actor.armR.matrixWorld);
  const beyond = target.distanceTo(shoulder) / actor.group.scale.y - LAID.reach;
  reachArm(actor.armR, actor.foreR, actor.handR, wrist, palm, target, 1, weight * (1 - sstep(0, 0.15, beyond)));
}

// The boot leaves the stirrup before the knee opens. A planted or seated figure can use the same leg motion.
function kick(actor, reachArm, weight, seconds) {
  const lift = sstep(0, 0.34, seconds) * (1 - sstep(0.67, 1.1, seconds)),
    extension = sstep(0.29, 0.49, seconds) * (1 - sstep(0.54, 0.83, seconds));
  actor.legR.rotation.x = lerp(actor.legR.rotation.x, -1.42, lift);
  actor.legR.rotation.z = lerp(actor.legR.rotation.z, 0.94, lift);
  actor.shinR.rotation.x = lerp(actor.shinR.rotation.x, 1.78 - 1.69 * extension, lift);
  actor.footR.rotation.x = lerp(actor.footR.rotation.x, -0.22, lift);
}

// A running leap over something low across the way (a fallen bough, spears thrust out shin-high): off the last stride, up
// off the ground with the lead knee drawn high before the body and the trailing heel folded up behind, and down onto the feet
// again. LEAP: when the feet leave the ground and come down (seconds into the act) and how high the body goes (metres, for a
// figure of the usual height); the feet clear about twice that.
const LEAP = { off: 0.12, down: 0.62, height: 0.3, lead: [-1.25, 0.9], trail: [-0.35, 1.9] };
function leap(actor, reachArm, weight, seconds) {
  const flight = clamp((seconds - LEAP.off) / (LEAP.down - LEAP.off), 0, 1),
    tuck = sstep(LEAP.off - 0.04, LEAP.off + 0.1, seconds) * (1 - sstep(LEAP.down - 0.12, LEAP.down + 0.02, seconds));
  actor.group.position.y += LEAP.height * Math.sin(Math.PI * flight) * actor.group.scale.y;
  actor.legR.rotation.x = lerp(actor.legR.rotation.x, LEAP.lead[0], tuck);
  actor.shinR.rotation.x = lerp(actor.shinR.rotation.x, LEAP.lead[1], tuck);
  actor.legL.rotation.x = lerp(actor.legL.rotation.x, LEAP.trail[0], tuck);
  actor.shinL.rotation.x = lerp(actor.shinL.rotation.x, LEAP.trail[1], tuck);
}

/**
 * Builds the named acts using the figure's usual timed arm and torso tracks. Contact is solved after body placement.
 *
 * @param {Function} defineAct Makes an act from its tracks (`motion/people/figure-acts.js`).
 */
export function bodyActs(defineAct) {
  const hips = { la: 0.08, ra: 0.08, fl: -1.05, fr: -1.05, lz: -0.45, rz: 0.45 },
    stretched = { sink: 0.16, lean: 0.17, nod: -0.05 },
    onBelly = { ra: 0.12, fr: -1.62, ry: -0.95, rz: 0.12, lean: -0.05 },
    offBelly = { ...onBelly, fr: -1.4, ry: -0.7 },
    ears = { la: -1.1, ra: -1.1, fl: -2.24, fr: -2.24, shrug: 0.7, nod: 0.12 };
  return {
    coverEars: {
      ...defineAct(
        8,
        'both',
        [
          [0.065, ears],
          [0.94, ears],
        ],
        null,
        null,
        null,
        'flat',
      ),
      contact: (actor, reach, weight) => cover(actor, reach, weight, true),
    },
    handsOnHips: {
      ...defineAct(9, 'both', [
        [0.08, hips],
        [0.92, hips],
      ]),
      contact: (actor, reach, weight) => cover(actor, reach, weight, false),
    },
    // A rider stands in the stirrups to stretch or to see farther: the hips leave the saddle and the legs straighten under them.
    riseInStirrups: defineAct(5, 'none', [
      [0.17, stretched],
      [0.8, stretched],
    ]),
    // a flat open palm put out to stay or steady another, held there, and drawn back: low before the chest, the elbow out and the
    // hand come in to the middle, so on another a pace off it lies on their chest, or on their near upper arm if they stand
    // side-on, never at their face
    stay: {
      ...defineAct(
        5.4,
        'right',
        [
          [0.2, { ra: -0.92, fr: -1.2, ry: -0.95, rz: 0.1, lean: 0.06 }],
          [0.85, { ra: -0.9, fr: -1.22, ry: -0.95, rz: 0.1, lean: 0.05 }],
        ],
        null,
        null,
        null,
        'flat',
      ),
      contact: layOn,
    },
    // Someone well fed pats their belly.
    patBelly: defineAct(2, 'right', [
      [0.27, onBelly],
      [0.4, offBelly],
      [0.52, onBelly],
      [0.65, offBelly],
      [0.78, onBelly],
    ]),
    pullCord: defineAct(1.45, 'right', [
      [0.22, { ra: -1.02, fr: -0.36, twist: 0.16, lean: 0.12, sink: -0.03, weight: -0.6 }],
      [0.48, { ra: 0.12, fr: -1.68, twist: -0.22, lean: -0.1, sink: -0.05, weight: 0.7 }],
      [0.69, { ra: 0.05, fr: -1.48, twist: -0.1, lean: -0.05, weight: 0.4 }],
    ]),
    castOffCloak: defineAct(1.8, 'both', [
      [0.24, { la: -0.63, ra: -0.74, fl: -2.1, fr: -2.2, ly: 0.65, ry: -0.65, nod: 0.11 }],
      [0.58, { la: -0.25, ra: -0.4, fl: -0.64, fr: -0.48, lz: -0.94, rz: 1.25, twist: 0.29 }],
      [0.78, { la: 0.01, ra: 0.14, fl: -0.4, fr: -0.3, lz: -0.44, rz: 0.75 }],
    ]),
    kick: {
      ...defineAct(1.1, 'none', [
        [0.12, { shift: -0.03, weight: -0.95 }], // the leg that stands takes the weight before the other is free to go
        [0.28, { shift: -0.07, lean: -0.04, twist: -0.12, weight: -1 }],
        [0.52, { shift: -0.12, lean: -0.12, twist: 0.12, sink: -0.02, weight: -1 }],
      ]),
      contact: kick,
      blow: true,
    },
    // the arm across from the lead knee goes forward with it, the other back, the trunk pitched into the leap
    leap: {
      ...defineAct(0.8, 'both', [
        [0.12, { la: -0.3, fl: -0.7, ra: 0.3, fr: -0.7, lean: 0.22, sink: -0.07 }],
        [0.42, { la: -1.05, fl: -0.45, ra: 0.55, fr: -0.35, lean: 0.32, nod: 0.1 }],
        [0.8, { la: -0.35, fl: -0.8, ra: 0.2, fr: -0.8, lean: 0.18, sink: -0.06 }],
      ]),
      contact: leap,
      blow: true, // sprung from the ground, as quick as one
    },
  };
}
