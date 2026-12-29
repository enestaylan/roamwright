/**
 * How a person's trunk behaves between the great movements: the small shifts of one who sits still, the turn of one who listens, the
 * change from one posture to another.
 *
 * ```js
 * const drift = restingPostureDrift(seconds, 0.3, 'seated');
 * ```
 *
 * @level part
 * @need somebody who sits for long and shifts a little, or turns to who speaks
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { gatherSpeed } from '../bodies/action-dynamics.js';
import { wander } from '../bodies/wander.js';

const DRIFTS_EVERY = 4.5; // seconds from one turn of a resting body's drift to the next, roughly: an estimate

const _transitionOut = {
  trunkLean: 0,
  trunkTwist: 0,
  hipShift: 0,
  armLeftPitch: 0,
  armRightPitch: 0,
  elbowLeftBend: 0,
  elbowRightBend: 0,
  weight: 0,
};

const _driftOut = {
  trunkLean: 0,
  trunkTwist: 0,
  headNod: 0,
  headTurn: 0,
  headTilt: 0,
  handLeftUp: 0,
  handLeftForward: 0,
  handRightUp: 0,
  handRightForward: 0,
};

const _listenerOut = {
  trunkTwist: 0,
  trunkLean: 0,
  heedLean: 0, // how much of that is its heed of what it looks at, and not a start
  headNod: 0,
  headTurn: 0,
  headTilt: 0,
  shoulderShrug: 0,
  browRaise: 0,
};

const _drapeOut = {
  cloakPitch: 0,
  cloakLowPitch: 0,
  capeSpread: 0,
  capeFaceDown: 0,
  capeBackFloor: 0,
  skirtRearPitch: 0,
  seatedKneeSpread: 0,
};

/**
 * Computes transient counter-balance body mechanics while a biped rises from or lowers into
 * a chair, kneel, crouch, or recumbent ground posture.
 *
 * Humans cannot rise from a seat or the ground with a vertical spine: the trunk pitches forward
 * ("nose over toes") while a hand presses against the thigh, knee, or ground before straightening
 * at the top of the rise. Writes into `out` (or a shared scratch record) with zero allocations.
 *
 * @param {number} currentHips Current hip height offset in figure units (0 upright, negative lowered).
 * @param {number} targetHips Target hip height offset in figure units.
 * @param {number} currentLie Current recumbent blend (0 upright, 1 lying flat).
 * @param {number} targetLie Target recumbent blend.
 * @param {number} [seed=0.5] Deterministic character seed in [0, 1] choosing dominant brace side.
 * @param {object} [out] Optional output object.
 */
export function solvePostureTransition(currentHips, targetHips, currentLie, targetLie, seed = 0.5, out = _transitionOut) {
  const hipGap = targetHips - currentHips;
  const lieGap = targetLie - currentLie;
  const side = seed >= 0.5 ? 1 : -1;

  out.trunkLean = 0;
  out.trunkTwist = 0;
  out.hipShift = 0;
  out.armLeftPitch = 0;
  out.armRightPitch = 0;
  out.elbowLeftBend = 0;
  out.elbowRightBend = 0;
  out.weight = 0;

  // Rising from or settling onto the ground: roll slightly toward the bracing arm instead of hinging like a board.
  if (Math.abs(lieGap) > 0.035 && (currentLie > 0.06 || targetLie > 0.06)) {
    const mid = clamp(1 - Math.abs(currentLie - 0.45) / 0.45, 0, 1);
    const rising = lieGap < 0 ? 1 : 0.55;
    const weight = mid * sstep(0.035, 0.22, Math.abs(lieGap)) * rising;
    out.trunkLean = 0.34 * weight;
    out.trunkTwist = 0.22 * side * weight;
    out.hipShift = 0.05 * weight;
    if (side > 0) {
      out.armRightPitch = -0.62 * weight;
      out.elbowRightBend = -0.95 * weight;
      out.armLeftPitch = -0.28 * weight;
      out.elbowLeftBend = -0.55 * weight;
    } else {
      out.armLeftPitch = -0.62 * weight;
      out.elbowLeftBend = -0.95 * weight;
      out.armRightPitch = -0.28 * weight;
      out.elbowRightBend = -0.55 * weight;
    }
    out.weight = weight;
    return out;
  }

  // Rising from or lowering into a chair, kneel, or crouch while upright (not lying flat).
  const uprightShare = 1 - sstep(0.15, 0.45, Math.max(currentLie, targetLie));
  const hipTravel = Math.abs(hipGap);
  if (hipTravel > 0.025 && uprightShare > 0.01) {
    const rising = hipGap > 0;
    // Full seat/kneel hip excursion is ~0.48 figure units; peak forward counter-pitch occurs midway through the rise.
    const progress = clamp(hipTravel / 0.52, 0, 0.94);
    const bell = Math.sin(progress * Math.PI) * sstep(0.025, 0.12, hipTravel) * uprightShare;
    out.trunkLean = (rising ? 0.38 : 0.26) * bell;
    out.trunkTwist = 0.08 * side * bell;
    out.hipShift = (rising ? 0.075 : 0.04) * bell;
    // Press one hand down onto the thigh or chair arm to drive the rise.
    if (side > 0) {
      out.armRightPitch = -0.44 * bell;
      out.elbowRightBend = -0.82 * bell;
      out.armLeftPitch = -0.22 * bell;
      out.elbowLeftBend = -0.48 * bell;
    } else {
      out.armLeftPitch = -0.44 * bell;
      out.elbowLeftBend = -0.82 * bell;
      out.armRightPitch = -0.22 * bell;
      out.elbowRightBend = -0.48 * bell;
    }
    out.weight = bell;
  }
  return out;
}

// What a figure keeps of its bracing from frame to frame.
const BRACES = ['trunkLean', 'trunkTwist', 'hipShift', 'armLeftPitch', 'armRightPitch', 'elbowLeftBend', 'elbowRightBend', 'weight'];
/** How many values a figure keeps of its bracing from frame to frame (`easePostureTransition`): each brace, then how fast it goes. */
export const BRACE_PARTS = 2 * BRACES.length;
const TRUNK_BRACES = 3, // the first of them are the trunk's, which carries head and arms with it: it starts so much slower than an arm
  TRUNK_LIGHT = 0.25,
  BRACE_QUICK = 13; // radians a second of the spring that carries it over: most of the way in 0.2 s

/**
 * Carries a figure's bracing over from the last frame toward the one just solved. `solvePostureTransition` answers for the
 * whole way still to go, so the frame a new posture is asked for it is at once near its height: the hand must travel to the
 * thigh, and come away from it, as any hand does.
 *
 * @param {number[]} brace What the figure keeps, `BRACE_PARTS` numbers, all 0 at rest. Moved on in place.
 * @param {object} transition The frame's `solvePostureTransition`; takes the eased values.
 * @param {number} dt Seconds since the last frame.
 * @returns {object} `transition`.
 */
export function easePostureTransition(brace, transition, dt) {
  const parts = BRACES.length,
    step = clamp(dt, 0.001, 0.05);
  for (let i = 0; i < parts; i++) {
    const speed = brace[parts + i],
      pull = BRACE_QUICK * (BRACE_QUICK * (transition[BRACES[i]] - brace[i]) - 2 * speed);
    brace[parts + i] += gatherSpeed(pull, speed, step, i < TRUNK_BRACES ? TRUNK_LIGHT : 1) * step;
    transition[BRACES[i]] = brace[i] += brace[parts + i] * step;
  }
  return transition;
}

/**
 * Default body and hand micro-drift scale multipliers (dimensionless) by resting posture mode
 * (`seated`, `mounted`, `kneeling`, `listening`, `standing`), passed to `restingPostureDrift`.
 */
export const DRIFT_MODE_SCALES = Object.freeze({
  seated: Object.freeze({ body: 1, hand: 1 }),
  mounted: Object.freeze({ body: 0.85, hand: 0.45 }),
  kneeling: Object.freeze({ body: 0.65, hand: 0 }),
  listening: Object.freeze({ body: 0.75, hand: 0 }),
  standing: Object.freeze({ body: 0.4, hand: 0 }),
});

/**
 * Default `[torsoShare, headShare]` gaze-turn fractions (dimensionless, in `[0, 1]`) applied when a
 * listener faces a speaker in `standing`, `seated`, `kneeling`, or `disabled` postures.
 */
export const LISTENER_POSTURE_SHARES = Object.freeze({
  standing: Object.freeze([0.32, 0.42]),
  seated: Object.freeze([0.28, 0.35]),
  kneeling: Object.freeze([0.28, 0.34]),
  disabled: Object.freeze([0, 0]),
});

/**
 * Default garment drape parameters for seated, kneeling, and recumbent biped postures:
 * `supineSettle`/`proneSettle` pitch the cloak of a body lying on its back or face; cloak/cape/skirt entries are
 * hinge rotations in radians, and `kneeSpread*` entries are hip-spread angles in radians.
 */
export const DEFAULT_GARMENT_DRAPE = Object.freeze({
  supineSettle: -0.06, // on the back, the cloak lies on the ground beside the body and not in it
  proneSettle: -0.1, // face down, the cloak's pitch lays it along the back it hangs over instead of standing off it
  cloakSeated: 0.14,
  cloakKneel: 0.18,
  cloakLowSeated: 0.58,
  cloakLowKneel: 0.48,
  capeSpreadSeated: 0.14,
  capeSpreadKneel: 0.12,
  capeSpreadRecumbent: 0.24,
  capeFaceDown: -0.6, // face down, the cape's sides are laid along the back from the shoulders, not spread off it
  capeBackSeated: 0.14,
  capeBackKneel: 0.11,
  skirtSeated: Object.freeze([0.58, 0.56]),
  skirtKneel: Object.freeze([0.54, 0.58]),
  skirtStride: Object.freeze([0.08, 0.12]),
  kneeSpreadSeated: Object.freeze([0.03, 0.05]),
  kneeSpreadRecumbent: 0.04,
});

/**
 * Generates subtle, non-periodic posture micro-shifts for seated, mounted, kneeling, or listening
 * characters so long dialogue beats never freeze into rigid statues.
 *
 * @param {number} timeSeconds Elapsed time in seconds.
 * @param {number} [seed=0.5] Deterministic character seed in [0, 1].
 * @param {string | { body: number, hand: number }} [mode='seated'] Posture context name or explicit `{ body, hand }` scales.
 * @param {object} [out] Optional output object.
 * @param {Record<string, { body: number, hand: number }>} [modeScales=DRIFT_MODE_SCALES] Lookup table of body and hand drift scales by
 *   mode name.
 * @returns {object} `out`: small turns of the trunk, the head and the hands, radians.
 */
export function restingPostureDrift(timeSeconds, seed = 0.5, mode = 'seated', out = _driftOut, modeScales = DRIFT_MODE_SCALES) {
  const slow = wander(timeSeconds, seed, DRIFTS_EVERY);
  const drift = wander(timeSeconds, seed + 0.31, DRIFTS_EVERY * 1.6);
  const settle = wander(timeSeconds, seed + 0.67, DRIFTS_EVERY * 0.7);
  const cfg = typeof mode === 'object' && mode !== null ? mode : (modeScales[mode] ?? DRIFT_MODE_SCALES.seated);
  const scale = cfg.body ?? 1;
  const handScale = cfg.hand ?? 0;

  out.trunkLean = (0.026 * slow + 0.012 * settle) * scale;
  out.trunkTwist = (0.042 * drift + 0.016 * slow) * scale;
  out.headNod = (0.032 * settle - 0.018 * slow) * scale;
  out.headTurn = 0.048 * drift * scale;
  out.headTilt = 0.028 * wander(timeSeconds, seed + 0.83, DRIFTS_EVERY * 1.2) * scale;

  out.handLeftUp = 0.012 * Math.max(0, slow) * handScale;
  out.handLeftForward = 0.018 * drift * handScale;
  out.handRightUp = 0.014 * Math.max(0, -slow) * handScale;
  out.handRightForward = -0.016 * drift * handScale;
  return out;
}

/**
 * Computes anatomically natural upper-eyelid closure in [0, 1] (0 fully retracted into socket,
 * 1 completely shut).
 *
 * At neutral rest, human upper eyelids cover the top ~22-26% of the iris (`restingDrape`, for a face
 * made with its lids drawn up; one made with them at rest gives next to none), preventing
 * a wide-eyed startled stare in close-up shots; surprise/fear (`raised`) and upward gaze lift the lid,
 * while smiling cheek lift, scowling, grief, downward gaze, blinking, and sleep/death lower it.
 *
 * @param {object} params
 * @param {number} [params.restingDrape=0.36] Baseline calm lid parameter (~29% smoothstepped closure).
 * @param {number} [params.smile=0] Smile weight in [0, 1].
 * @param {number} [params.anger=0] Brow-lower / glare weight in [0, 1].
 * @param {number} [params.raised=0] Brow-raise / fear / wonder weight in [0, 1].
 * @param {number} [params.grief=0] Grief weight in [0, 1].
 * @param {number} [params.eyePitch=0] Vertical eye pitch in radians (positive = looking up).
 * @param {number} [params.blink=0] Active blink closure in [0, 1].
 * @param {number} [params.unconscious=0] Sleep, unconscious, or death closure in [0, 1].
 */
export function naturalEyelidClosure({
  restingDrape = 0.36,
  smile = 0,
  anger = 0,
  raised = 0,
  grief = 0,
  eyePitch = 0,
  blink = 0,
  unconscious = 0,
} = {}) {
  const downFollow = 0.82 * Math.max(0, -eyePitch);
  const upLift = 0.45 * Math.max(0, eyePitch);
  const awake = clamp(restingDrape + 0.22 * smile + 0.24 * anger + 0.14 * grief + downFollow - 0.28 * raised - upLift, 0.04, 0.92);
  const blinkMerged = Math.max(awake, clamp(blink, 0, 1));
  const raw = lerp(blinkMerged, 1, clamp(unconscious, 0, 1));
  return raw * raw * (3 - 2 * raw);
}

/**
 * Computes whole-body listening torso alignment (`0.28..0.42` of gaze yaw when standing or sitting idle),
 * and quick anticipatory shoulder/head recoil
 * when a nearby threat draws a weapon or lunges.
 *
 * @param {{ headYaw: number, seed: number }} listener The figure: how far its head has turned from the body's facing, in radians
 *   (the trunk goes after it), and its seed in [0, 1].
 * @param {'standing' | 'seated' | 'kneeling' | 'disabled'} posture Current idle/listening posture.
 * @param {{ threatAge: number, threatYaw: number, threat: number }} look What it looks at: seconds elapsed since a nearby weapon
 *   draw or lunge (`< 0` when none), the bearing in radians toward it, and how hard it makes them start, 0 to 1.
 * @param {typeof _listenerOut} [out] Optional output object.
 * @param {object} [postureShares] The share of the gaze the trunk takes in each posture.
 */
export function solveListenerPosture(
  { headYaw: gazeYaw, seed },
  posture,
  { threatAge, threatYaw, threat },
  out = _listenerOut,
  postureShares = LISTENER_POSTURE_SHARES,
) {
  const range = postureShares[posture];
  const share = range ? (range[0] || range[1] ? lerp(range[0], range[1], seed) : 0) : 0;

  out.trunkTwist = share > 0 ? clamp(gazeYaw * share, -0.44, 0.44) : 0;
  out.trunkLean = out.heedLean = share > 0 ? 0.018 * sstep(0.08, 0.45, Math.abs(gazeYaw)) : 0;
  out.headNod = 0;
  out.headTurn = 0;
  out.headTilt = 0;
  out.shoulderShrug = 0;
  out.browRaise = 0;

  if (threatAge >= 0 && threatAge < 0.72) {
    const recoil = threat * sstep(0, 0.085, threatAge) * (1 - sstep(0.14, 0.7, threatAge));
    const side = threatYaw > 0.05 ? 1 : threatYaw < -0.05 ? -1 : seed >= 0.5 ? 1 : -1;
    out.shoulderShrug = 0.38 * recoil;
    out.trunkLean -= 0.095 * recoil;
    out.trunkTwist -= 0.11 * side * recoil;
    out.headNod -= 0.06 * recoil;
    out.headTurn = -0.085 * side * recoil;
    out.browRaise = 0.36 * recoil;
  }

  return out;
}

/**
 * Computes outward and backward garment drape clearances for cloaks, capes, tunics, and robes
 * when sitting, kneeling, walking, or lying recumbent so cloth rests over benches, stone rims,
 * and ground instead of clipping vertically through seats or sinking beneath a supine back.
 *
 * @param {object} wearer
 * @param {number} wearer.seated Seated blend in [0, 1].
 * @param {number} wearer.kneeling Kneeling blend in [0, 1].
 * @param {number} wearer.lie Recumbent blend in [0, 1] (`0` upright, `1` lying flat).
 * @param {number} wearer.fall `1` supine on back, `-1` prone face-down.
 * @param {number} wearer.go Locomotion blend in [0, 1].
 * @param {boolean} wearer.robe Whether the wearer has a floor-length robe or gown.
 * @param {typeof _drapeOut} [out] Optional output object.
 */
export function solveGarmentDrape(
  { seated, kneeling, lie, fall: fallSign, go: walkAmount, robe },
  out = _drapeOut,
  drape = DEFAULT_GARMENT_DRAPE,
) {
  const recumbent = sstep(0.18, 0.85, clamp(lie, 0, 1));
  const upright = 1 - recumbent;
  const seatW = clamp(seated, 0, 1) * upright;
  const kneelW = clamp(kneeling, 0, 1) * upright;
  const strideW = clamp(walkAmount, 0, 1) * upright;
  const garmentIndex = robe ? 1 : 0;

  const supineSettle =
    fallSign >= 0 ? (drape.supineSettle ?? DEFAULT_GARMENT_DRAPE.supineSettle) : (drape.proneSettle ?? DEFAULT_GARMENT_DRAPE.proneSettle);
  const cloakSeated = drape.cloakSeated ?? DEFAULT_GARMENT_DRAPE.cloakSeated;
  const cloakKneel = drape.cloakKneel ?? DEFAULT_GARMENT_DRAPE.cloakKneel;
  const cloakLowSeated = drape.cloakLowSeated ?? DEFAULT_GARMENT_DRAPE.cloakLowSeated;
  const cloakLowKneel = drape.cloakLowKneel ?? DEFAULT_GARMENT_DRAPE.cloakLowKneel;
  const capeSpreadSeated = drape.capeSpreadSeated ?? DEFAULT_GARMENT_DRAPE.capeSpreadSeated;
  const capeSpreadKneel = drape.capeSpreadKneel ?? DEFAULT_GARMENT_DRAPE.capeSpreadKneel;
  const capeSpreadRecumbent = fallSign >= 0 ? (drape.capeSpreadRecumbent ?? DEFAULT_GARMENT_DRAPE.capeSpreadRecumbent) : 0;
  const capeBackSeated = drape.capeBackSeated ?? DEFAULT_GARMENT_DRAPE.capeBackSeated;
  const capeBackKneel = drape.capeBackKneel ?? DEFAULT_GARMENT_DRAPE.capeBackKneel;
  const skirtSeated = drape.skirtSeated ?? DEFAULT_GARMENT_DRAPE.skirtSeated;
  const skirtKneel = drape.skirtKneel ?? DEFAULT_GARMENT_DRAPE.skirtKneel;
  const skirtStride = drape.skirtStride ?? DEFAULT_GARMENT_DRAPE.skirtStride;
  const kneeSpreadSeated = drape.kneeSpreadSeated ?? DEFAULT_GARMENT_DRAPE.kneeSpreadSeated;
  const kneeSpreadRecumbent = drape.kneeSpreadRecumbent ?? DEFAULT_GARMENT_DRAPE.kneeSpreadRecumbent;

  out.cloakPitch = lerp(seatW * cloakSeated + kneelW * cloakKneel, supineSettle, recumbent);
  out.cloakLowPitch = lerp(seatW * cloakLowSeated + kneelW * cloakLowKneel, supineSettle * 0.5, recumbent);
  out.capeFaceDown = fallSign < 0 ? (drape.capeFaceDown ?? DEFAULT_GARMENT_DRAPE.capeFaceDown) : 0;
  out.capeSpread = seatW * capeSpreadSeated + kneelW * capeSpreadKneel + recumbent * capeSpreadRecumbent;
  out.capeBackFloor = seatW * capeBackSeated + kneelW * capeBackKneel;
  out.skirtRearPitch =
    upright * (seatW * skirtSeated[garmentIndex] + kneelW * skirtKneel[garmentIndex] + strideW * skirtStride[garmentIndex]);
  out.seatedKneeSpread = seatW * kneeSpreadSeated[garmentIndex] + recumbent * kneeSpreadRecumbent;
  return out;
}
