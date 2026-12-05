/** One-shot actions which use the legs or put a palm on a moving part of the body. */
import { Vector3 } from 'three';
import { lerp, sstep } from '../math/scalar.js';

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

// The boot leaves the stirrup before the knee opens. A planted or seated figure can use the same leg motion.
function kick(actor, reachArm, weight, seconds) {
  const lift = sstep(0, 0.34, seconds) * (1 - sstep(0.67, 1.1, seconds)),
    extension = sstep(0.29, 0.49, seconds) * (1 - sstep(0.54, 0.83, seconds));
  actor.legR.rotation.x = lerp(actor.legR.rotation.x, -1.42, lift);
  actor.legR.rotation.z = lerp(actor.legR.rotation.z, 0.94, lift);
  actor.shinR.rotation.x = lerp(actor.shinR.rotation.x, 1.78 - 1.69 * extension, lift);
  actor.footR.rotation.x = lerp(actor.footR.rotation.x, -0.22, lift);
}

/** Builds the named acts using the figure's usual timed arm and torso tracks. Contact is solved after body placement. */
export function bodyActs(defineAct) {
  const hips = { la: 0.08, ra: 0.08, fl: -1.05, fr: -1.05, lz: -0.45, rz: 0.45 },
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
    pullCord: defineAct(1.45, 'right', [
      [0.22, { ra: -1.02, fr: -0.36, lean: 0.12 }],
      [0.48, { ra: 0.12, fr: -1.68, twist: -0.19, lean: -0.08 }],
      [0.69, { ra: 0.05, fr: -1.48, lean: -0.04 }],
    ]),
    castOffCloak: defineAct(1.8, 'both', [
      [0.24, { la: -0.63, ra: -0.74, fl: -2.1, fr: -2.2, ly: 0.65, ry: -0.65, nod: 0.11 }],
      [0.58, { la: -0.25, ra: -0.4, fl: -0.64, fr: -0.48, lz: -0.94, rz: 1.25, twist: 0.29 }],
      [0.78, { la: 0.01, ra: 0.14, fl: -0.4, fr: -0.3, lz: -0.44, rz: 0.75 }],
    ]),
    kick: {
      ...defineAct(1.1, 'none', [
        [0.28, { shift: -0.07, lean: -0.04 }],
        [0.52, { shift: -0.12, lean: -0.1 }],
      ]),
      contact: kick,
    },
  };
}
