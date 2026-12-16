import { clamp, lerp, sstep } from '../math/scalar.js';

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

const _slopeOut = {
  baseY: 0,
  pitch: 0,
  roll: 0,
  kneeRelax: 0,
  chestPitch: 0,
  headPitch: 0,
  headRoll: 0,
};

// What separates ground a body could lie on from a step it lies against: the rise from one sample under the body to the next
// is steeper than a scree slope's (RESTABLE_RISE metres of rise to a metre of run between them) and at least LEAST_STEP metres.
// A stair and a low ledge are still lain on; the face of a wall, a parapet or a table is not.
const RESTABLE_RISE = 1.2,
  LEAST_STEP = 0.45,
  // where the samples that read the ground under a lying body lie along it, as shares of its length from its feet
  ALONG = [0.42, 0.55, 0.72, 1],
  isStep = (rise, run) => rise > Math.max(run * RESTABLE_RISE, LEAST_STEP);

// The ground at a sample, where it lies on from the ground at the sample before it; where it rises in a step, that ground
// before it: the body keeps to what it could lie on.
function lyingOn(groundAt, x, z, before, run) {
  const y = groundAt(x, z);
  return isStep(y - before, run) ? before : y;
}

/**
 * Whether the ground rises in a step within a body's length on the side it falls towards (a wall, a parapet, a ledge: what a
 * body lies against, not on), read at the samples `solveRecumbentSlope` takes along the body.
 *
 * @param {(x: number, z: number) => number} groundAt Ground height sampler `(x, z) => y`.
 * @param {number} x The body's origin, its feet, in metres.
 * @param {number} z
 * @param {number} yaw Facing yaw in radians.
 * @param {number} fallSign `1` the head falls behind the origin, `-1` ahead of it.
 * @param {number} bodyLengthMetres Head-to-heel span in metres.
 * @returns {boolean}
 */
export function stepAhead(groundAt, x, z, yaw, fallSign, bodyLengthMetres) {
  const dirX = -fallSign * Math.sin(yaw),
    dirZ = -fallSign * Math.cos(yaw);
  let last = groundAt(x, z),
    from = 0;
  for (let i = 0; i < ALONG.length; i++) {
    const dist = bodyLengthMetres * ALONG[i],
      y = groundAt(x + dirX * dist, z + dirZ * dist);
    if (isStep(y - last, dist - from)) return true;
    last = y;
    from = dist;
  }
  return false;
}

/**
 * The side a body goes down on: the one it was given, unless the ground rises in a step within its length there and not on the
 * other side, where it goes down the other way (a body lies beside a wall, not up its face). Where neither side has room it
 * keeps its side and `solveRecumbentSlope` lies it as flat as the ground before the step allows.
 *
 * @param {(x: number, z: number) => number} groundAt Ground height sampler `(x, z) => y`.
 * @param {number} x The body's origin, its feet, in metres.
 * @param {number} z
 * @param {number} yaw Facing yaw in radians.
 * @param {number} fallSign The side it was given: `1` on its back, `-1` on its front.
 * @param {number} bodyLengthMetres Head-to-heel span in metres.
 * @returns {number} `fallSign` or `-fallSign`.
 */
export function fallSideWithRoom(groundAt, x, z, yaw, fallSign, bodyLengthMetres) {
  return stepAhead(groundAt, x, z, yaw, fallSign, bodyLengthMetres) && !stepAhead(groundAt, x, z, yaw, -fallSign, bodyLengthMetres)
    ? -fallSign
    : fallSign;
}

const _crawlOut = {
  pitch: 0,
  roll: 0,
  hipOffset: 0,
};

const _listenerOut = {
  trunkTwist: 0,
  trunkLean: 0,
  headNod: 0,
  headTurn: 0,
  headTilt: 0,
  shoulderShrug: 0,
  browRaise: 0,
  glancePrev: 0,
};

const _drapeOut = {
  cloakPitch: 0,
  cloakLowPitch: 0,
  capeSpread: 0,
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
    const w = mid * sstep(0.035, 0.22, Math.abs(lieGap)) * rising;
    out.trunkLean = 0.34 * w;
    out.trunkTwist = 0.22 * side * w;
    out.hipShift = 0.05 * w;
    if (side > 0) {
      out.armRightPitch = -0.62 * w;
      out.elbowRightBend = -0.95 * w;
      out.armLeftPitch = -0.28 * w;
      out.elbowLeftBend = -0.55 * w;
    } else {
      out.armLeftPitch = -0.62 * w;
      out.elbowLeftBend = -0.95 * w;
      out.armRightPitch = -0.28 * w;
      out.elbowRightBend = -0.55 * w;
    }
    out.weight = w;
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

/**
 * Default body and hand micro-drift scale multipliers (dimensionless) by resting posture mode
 * (`seated`, `mounted`, `kneeling`, `listening`), passed to `restingPostureDrift`.
 */
export const DRIFT_MODE_SCALES = Object.freeze({
  seated: Object.freeze({ body: 1, hand: 1 }),
  mounted: Object.freeze({ body: 0.85, hand: 0.45 }),
  kneeling: Object.freeze({ body: 0.65, hand: 0 }),
  listening: Object.freeze({ body: 0.75, hand: 0 }),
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
 * `supineSettle`/`proneSettle` are body-height drop offsets in metres, cloak/cape/skirt entries are
 * hinge rotations in radians, and `kneeSpread*` entries are hip-spread angles in radians.
 */
export const DEFAULT_GARMENT_DRAPE = Object.freeze({
  supineSettle: 0.008,
  proneSettle: 0.025,
  cloakSeated: 0.14,
  cloakKneel: 0.18,
  cloakLowSeated: 0.58,
  cloakLowKneel: 0.48,
  capeSpreadSeated: 0.14,
  capeSpreadKneel: 0.12,
  capeSpreadRecumbent: 0.24,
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
 * @param {Record<string, { body: number, hand: number }>} [modeScales=DRIFT_MODE_SCALES] Lookup table of body and hand drift scales by mode name.
 */
export function restingPostureDrift(timeSeconds, seed = 0.5, mode = 'seated', out = _driftOut, modeScales = DRIFT_MODE_SCALES) {
  const phaseA = seed * 37.7;
  const phaseB = seed * 71.3;
  const rate = 0.42 + seed * 0.24;
  const slow = Math.sin(timeSeconds * rate + phaseA);
  const drift = Math.sin(timeSeconds * rate * 0.61 + phaseB);
  const settle = Math.sin(timeSeconds * rate * 1.47 + phaseA * 0.5);
  const cfg = typeof mode === 'object' && mode !== null ? mode : (modeScales[mode] ?? DRIFT_MODE_SCALES.seated);
  const scale = cfg.body ?? 1;
  const handScale = cfg.hand ?? 0;

  out.trunkLean = (0.026 * slow + 0.012 * settle) * scale;
  out.trunkTwist = (0.042 * drift + 0.016 * slow) * scale;
  out.headNod = (0.032 * settle - 0.018 * slow) * scale;
  out.headTurn = 0.048 * drift * scale;
  out.headTilt = 0.028 * Math.sin(timeSeconds * rate * 0.83 + phaseB * 1.3) * scale;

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
 * At neutral rest, human upper eyelids cover the top ~22-26% of the iris (`restingDrape`), preventing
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
 * Fits a recumbent (lying or fallen) body to uneven terrain by sampling feet, hip, mid-torso, head,
 * and shoulder ground elevations so neither heels nor shoulders hover like a rigid plank over curved slopes. Each sample is read
 * from the one before it towards the body's middle, and where the ground rises in a step (a wall, a parapet, a table's top) the
 * sample keeps the ground before it: a body lies against a step, never up it. Where there is no step every value is as it was.
 *
 * @param {(x: number, z: number) => number} groundAt Ground height sampler `(x, z) => y`.
 * @param {number} x Foot/origin world X in metres.
 * @param {number} z Foot/origin world Z in metres.
 * @param {number} yaw Facing yaw in radians.
 * @param {number} fallSign `1` lying on back (head behind origin), `-1` face-down (head ahead of origin).
 * @param {number} bodyLengthMetres Head-to-heel span in metres.
 * @param {number} bodyWidthMetres Half-shoulder span in metres.
 * @param {object} [out] Optional output object.
 */
export function solveRecumbentSlope(groundAt, x, z, yaw, fallSign, bodyLengthMetres, bodyWidthMetres, out = _slopeOut) {
  const dirX = -fallSign * Math.sin(yaw);
  const dirZ = -fallSign * Math.cos(yaw);
  const hipDist = bodyLengthMetres * ALONG[0];
  const chestDist = bodyLengthMetres * ALONG[2];
  const headX = x + dirX * bodyLengthMetres;
  const headZ = z + dirZ * bodyLengthMetres;
  const midDist = bodyLengthMetres * ALONG[1];
  const midX = x + dirX * midDist;
  const midZ = z + dirZ * midDist;
  const feetY = groundAt(x, z);
  const hipY = lyingOn(groundAt, x + dirX * hipDist, z + dirZ * hipDist, feetY, hipDist);
  const midY = lyingOn(groundAt, midX, midZ, hipY, midDist - hipDist);
  const chestY = lyingOn(groundAt, x + dirX * chestDist, z + dirZ * chestDist, midY, chestDist - midDist);
  const headY = lyingOn(groundAt, headX, headZ, chestY, bodyLengthMetres - chestDist);
  const leftY = lyingOn(groundAt, midX - dirZ * bodyWidthMetres, midZ + dirX * bodyWidthMetres, midY, bodyWidthMetres);
  const rightY = lyingOn(groundAt, midX + dirZ * bodyWidthMetres, midZ - dirX * bodyWidthMetres, midY, bodyWidthMetres);
  const headHalf = bodyWidthMetres * 0.45;
  const headLeftY = lyingOn(groundAt, headX - dirZ * headHalf, headZ + dirX * headHalf, headY, headHalf);
  const headRightY = lyingOn(groundAt, headX + dirZ * headHalf, headZ - dirX * headHalf, headY, headHalf);

  const upperY = 0.55 * chestY + 0.45 * headY;
  const pitch = Math.atan2(upperY - feetY, bodyLengthMetres * 0.86);
  const roll = Math.atan2(rightY - leftY, 2 * bodyWidthMetres);
  out.pitch = pitch;
  out.roll = roll === 0 ? 0 : roll;
  // Settle onto the supporting pelvis/ribcage contact rather than floating above concave dips or sinking into mounds.
  const lineMid = 0.5 * (feetY + upperY);
  const support = Math.max(0.6 * hipY + 0.4 * chestY - lineMid, -0.14);
  out.baseY = feetY + 0.65 * support;
  out.kneeRelax = clamp((hipY - feetY) * 0.45, 0, 0.35);

  // Bend the upper spine and neck along curved terrain so shoulders and skull conform to local slope breaks.
  const upperSlope = Math.atan2(headY - hipY, Math.max(0.2, bodyLengthMetres * 0.58));
  const neckSlope = Math.atan2(headY - chestY, Math.max(0.15, bodyLengthMetres * 0.28));
  const headRoll = Math.atan2(headRightY - headLeftY, Math.max(0.1, 2 * headHalf));
  out.chestPitch = fallSign * clamp(upperSlope - pitch, -0.28, 0.28) * 0.55;
  out.headPitch = fallSign * clamp(neckSlope - pitch, -0.32, 0.32) * 0.65;
  out.headRoll = clamp(headRoll - out.roll, -0.24, 0.24) * 0.6;
  return out;
}

/**
 * Aligns a crawling or four-point kneeling figure (`crawl`) to local terrain pitch and roll
 * between planted knees and hands with zero allocations.
 *
 * @param {(x: number, z: number) => number} groundAt Ground height sampler `(x, z) => y`.
 * @param {number} x Origin world X in metres.
 * @param {number} z Origin world Z in metres.
 * @param {number} yaw Facing yaw in radians.
 * @param {number} spanMetres Fore-and-aft distance between knees and planted hands in metres.
 * @param {number} widthMetres Half-shoulder lateral span in metres.
 * @param {typeof _crawlOut} [out] Optional output object.
 */
export function solveCrawlSlope(groundAt, x, z, yaw, spanMetres, widthMetres, out = _crawlOut) {
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rearDist = spanMetres * 0.36;
  const foreDist = spanMetres * 0.64;
  const centerY = groundAt(x, z);
  const kneesY = groundAt(x - fwdX * rearDist, z - fwdZ * rearDist);
  const handsY = groundAt(x + fwdX * foreDist, z + fwdZ * foreDist);
  const leftY = groundAt(x - fwdZ * widthMetres, z + fwdX * widthMetres);
  const rightY = groundAt(x + fwdZ * widthMetres, z - fwdX * widthMetres);

  out.pitch = clamp(Math.atan2(handsY - kneesY, Math.max(0.2, spanMetres)), -0.48, 0.48);
  const roll = clamp(Math.atan2(rightY - leftY, Math.max(0.15, 2 * widthMetres)), -0.34, 0.34);
  out.roll = roll === 0 ? 0 : roll;
  out.hipOffset = clamp(0.45 * kneesY + 0.55 * handsY - centerY, -0.18, 0.22);
  return out;
}

/**
 * Computes whole-body listening torso alignment (`0.28..0.42` of gaze yaw when standing or sitting idle),
 * staggered acknowledgment micro-nods on speaker handoffs, and quick anticipatory shoulder/head recoil
 * when a nearby threat draws a weapon or lunges.
 *
 * @param {number} gazeYaw Relative horizontal gaze yaw in radians.
 * @param {number} [seed=0.5] Deterministic character seed in [0, 1].
 * @param {'standing' | 'seated' | 'kneeling' | 'disabled'} [posture='standing'] Current idle/listening posture.
 * @param {number} [handoffAge=-1] Seconds elapsed since the active speaker changed (`< 0` when none).
 * @param {number} [threatAge=-1] Seconds elapsed since a nearby weapon draw or lunge (`< 0` when none).
 * @param {number} [threatYaw=0] Relative bearing in radians toward the threat.
 * @param {typeof _listenerOut} [out] Optional output object.
 */
export function solveListenerPosture(
  gazeYaw,
  seed = 0.5,
  posture = 'standing',
  handoffAge = -1,
  threatAge = -1,
  threatYaw = 0,
  out = _listenerOut,
  postureShares = LISTENER_POSTURE_SHARES,
) {
  const range = postureShares[posture];
  const share = range ? (range[0] || range[1] ? lerp(range[0], range[1], seed) : 0) : 0;

  out.trunkTwist = share > 0 ? clamp(gazeYaw * share, -0.44, 0.44) : 0;
  out.trunkLean = share > 0 ? 0.018 * sstep(0.08, 0.45, Math.abs(gazeYaw)) : 0;
  out.headNod = 0;
  out.headTurn = 0;
  out.headTilt = 0;
  out.shoulderShrug = 0;
  out.browRaise = 0;
  out.glancePrev = 0;

  if (posture !== 'disabled' && handoffAge >= 0 && handoffAge < 0.9) {
    const glanceSpan = 0.2 + 0.12 * seed;
    if (handoffAge < glanceSpan) {
      out.glancePrev = 1 - sstep(0.06, glanceSpan, handoffAge);
    }
    const localAge = handoffAge - (0.05 + 0.16 * seed);
    const nodSpan = 0.58;
    if (localAge > 0 && localAge < nodSpan) {
      const bell = Math.sin((localAge / nodSpan) * Math.PI);
      out.headNod += (0.046 + 0.022 * seed) * bell;
      out.headTilt += (seed >= 0.5 ? 1 : -1) * 0.024 * bell;
    }
  }

  if (threatAge >= 0 && threatAge < 0.72) {
    const recoil = sstep(0, 0.085, threatAge) * (1 - sstep(0.14, 0.7, threatAge));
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
 * @param {number} seated Seated blend in [0, 1].
 * @param {number} kneeling Kneeling blend in [0, 1].
 * @param {number} lie Recumbent blend in [0, 1] (`0` upright, `1` lying flat).
 * @param {number} [fallSign=1] `1` supine on back, `-1` prone face-down.
 * @param {number} [walkAmount=0] Locomotion blend in [0, 1].
 * @param {boolean} [robe=false] Whether the wearer has a floor-length robe or gown.
 * @param {typeof _drapeOut} [out] Optional output object.
 */
export function solveGarmentDrape(
  seated,
  kneeling,
  lie,
  fallSign = 1,
  walkAmount = 0,
  robe = false,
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
  const capeSpreadRecumbent = drape.capeSpreadRecumbent ?? DEFAULT_GARMENT_DRAPE.capeSpreadRecumbent;
  const capeBackSeated = drape.capeBackSeated ?? DEFAULT_GARMENT_DRAPE.capeBackSeated;
  const capeBackKneel = drape.capeBackKneel ?? DEFAULT_GARMENT_DRAPE.capeBackKneel;
  const skirtSeated = drape.skirtSeated ?? DEFAULT_GARMENT_DRAPE.skirtSeated;
  const skirtKneel = drape.skirtKneel ?? DEFAULT_GARMENT_DRAPE.skirtKneel;
  const skirtStride = drape.skirtStride ?? DEFAULT_GARMENT_DRAPE.skirtStride;
  const kneeSpreadSeated = drape.kneeSpreadSeated ?? DEFAULT_GARMENT_DRAPE.kneeSpreadSeated;
  const kneeSpreadRecumbent = drape.kneeSpreadRecumbent ?? DEFAULT_GARMENT_DRAPE.kneeSpreadRecumbent;

  out.cloakPitch = lerp(seatW * cloakSeated + kneelW * cloakKneel, supineSettle, recumbent);
  out.cloakLowPitch = lerp(seatW * cloakLowSeated + kneelW * cloakLowKneel, supineSettle * 0.5, recumbent);
  out.capeSpread = seatW * capeSpreadSeated + kneelW * capeSpreadKneel + recumbent * capeSpreadRecumbent;
  out.capeBackFloor = seatW * capeBackSeated + kneelW * capeBackKneel;
  out.skirtRearPitch =
    upright * (seatW * skirtSeated[garmentIndex] + kneelW * skirtKneel[garmentIndex] + strideW * skirtStride[garmentIndex]);
  out.seatedKneeSpread = seatW * kneeSpreadSeated[garmentIndex] + recumbent * kneeSpreadRecumbent;
  return out;
}
