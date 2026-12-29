/**
 * Organic troop formations, staggered march timing, and line-on-line melee offsets. Pure scalar math with zero Three.js dependencies
 * and zero per-frame allocations (all callers pass a reusable output record).
 *
 * ```js
 * const place = { x: 0, z: 0 };
 * formationSlot(17, 120, 12, 0.9, 1.1, 0.4, mulberry32(4), place);
 * ```
 *
 * @level place
 * @need soldiers in ranks and files that are not a chessboard
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

const FRONT_BOW_SHARE = 0.22; // gentle forward arch at the centre of the front rank, in file spacings
const CLUMP_WAVE_FREQ = 0.72; // spatial wave frequency across files that creates natural 3–5 figure knots
const CLUMP_SHIFT_SHARE = 0.28; // lateral clumping pull as a share of file spacing
const BRICK_STAGGER_SHARE = 0.34; // half-file brick stagger on alternating ranks so files do not form a rigid grid
const ESCORT_PULL = 0.22; // how much the two figures flanking the front-centre bearer tighten toward the standard
const REAR_LOOSENESS_GAIN = 0.45; // extra positional jitter toward the back ranks compared to the front rank

const SURGE_RATE = 0.34; // radians per second of the slow regimental push and recoil
const POCKET_SURGE_RATE = 0.52; // radians per second of localized pocket surges along the front
const POCKET_WAVE_FREQ = 0.24; // radians per metre along the front line for independent melee pockets
const RANK_WAVE_LAG = 0.28; // radians per metre back through the ranks as a surge ripples rearward
const FRONT_ENGAGE_DECAY = 0.36; // inverse metres: front-edge push concentrates in the leading 2–3 ranks
const WEAVE_SHARE = 0.44; // lateral weaving amplitude as a share of reach
const LOOSEN_METRES = 1.05; // maximum distance ranks loosen into fighting knots over time
const LOOSEN_SECONDS = 8.5; // seconds of melee over which ranks break into knots

/**
 * Computes one unit's local formation offset in an organic, non-chessboard block.
 * Positive `slotX` lies to the formation's right; negative `slotZ` extends rearward from the front rank.
 *
 * @param {number} index Zero-based member index in the formation.
 * @param {number} count Total number of members in the formation.
 * @param {number} wide Target number of files across the front rank.
 * @param {number} across Nominal lateral spacing between adjacent files, in metres.
 * @param {number} deep Nominal depth spacing between adjacent ranks, in metres.
 * @param {number} loose Irregularity scale (0 = tight parade discipline, 0.5 = ragged warband).
 * @param {() => number} rng Deterministic PRNG returning values in [0, 1).
 * @param {object} out Reusable destination record receiving `{ slotX, slotZ, rank, file, rankNorm, edgeNorm }`.
 * @param {object} [options]
 * @param {number} [options.bearerIndex] Index of a front-centre standard bearer kept prominent with flanking escorts.
 * @param {number} [options.bow=1] Multiplier for the gentle forward arch of the front rank (0 for flat lines).
 * @returns {object} The populated `out` record.
 */
export function formationSlot(index, count, wide, across, deep, loose, rng, out, options = {}) {
  const columns = Math.max(1, wide | 0);
  const rank = (index / columns) | 0;
  const totalRanks = Math.max(1, Math.ceil(count / columns));
  const rankCount = rank === totalRanks - 1 ? count - rank * columns : columns;
  const file = index - rank * columns;
  const centreFile = (rankCount - 1) * 0.5;
  const halfSpan = Math.max(0.5, (columns - 1) * 0.5);

  const rankNorm = totalRanks > 1 ? rank / (totalRanks - 1) : 0;
  const signedEdge = clamp((file - centreFile) / halfSpan, -1, 1);
  const edgeNorm = Math.abs(signedEdge);

  const bearerIndex = options.bearerIndex ?? (columns > 2 ? (columns - 1) >> 1 : -1);
  const bowScale = options.bow ?? 1;

  // Deterministic random draws in a fixed order so every member's layout is reproducible.
  const jitterX = rng() - 0.5;
  const jitterZ = rng() - 0.5;
  const clumpPhase = rng() * 0.6;

  // Front rank stays tighter and more coherent than rear ranks, which bunch and lag organically.
  const effectiveLoose = clamp(loose, 0, 1);
  const rankLoose = effectiveLoose * (0.78 + REAR_LOOSENESS_GAIN * rankNorm);

  // Brick-offset alternating ranks and add gentle smooth clumping so figures form natural knots instead of grid posts.
  const brick =
    rank % 2 === 1 && rankCount > 1 ? (file < centreFile ? 1 : -1) * BRICK_STAGGER_SHARE * Math.min(1, 0.35 + effectiveLoose) : 0;
  const clump = Math.sin(file * CLUMP_WAVE_FREQ + rank * 1.35 + clumpPhase) * CLUMP_SHIFT_SHARE * effectiveLoose;

  // Subtle forward arch across the centre of the line and slight rearward drift on outer flanks.
  const archZ = -bowScale * FRONT_BOW_SHARE * (0.4 + effectiveLoose) * edgeNorm * edgeNorm * across;

  let localX = (file - centreFile + brick + clump + jitterX * 1.9 * rankLoose) * across;
  let localZ = -(rank + jitterZ * 1.7 * rankLoose) * deep + archZ;

  // Keep the front-centre bearer clear and pull immediate flanking officers/escorts slightly closer to the standard.
  if (bearerIndex >= 0 && rank === 0) {
    if (index === bearerIndex) {
      localX = jitterX * 0.25 * across * effectiveLoose;
      localZ = Math.max(localZ, 0.12 * deep * effectiveLoose);
    } else if (Math.abs(index - bearerIndex) === 1) {
      const side = index < bearerIndex ? -1 : 1;
      localX -= side * ESCORT_PULL * across * (0.5 + effectiveLoose);
      localZ += 0.14 * deep * effectiveLoose;
    }
  }

  out.slotX = localX;
  out.slotZ = localZ;
  out.rank = rank;
  out.file = file;
  out.rankNorm = rankNorm;
  out.edgeNorm = edgeNorm;
  return out;
}

/**
 * Computes staggered step-off delay and transit duration for one member of a marching or charging formation.
 * Front and central files step off first while rear ranks and flanks ripple behind them organically.
 *
 * @param {number} rank Zero-based rank index (0 = front rank).
 * @param {number} file Zero-based file index within the rank.
 * @param {number} wide Formation width in files.
 * @param {number} vary Per-member deterministic scalar in [0, 1).
 * @param {number} duration Commanded march duration in seconds.
 * @param {number} loose Irregularity scale in [0, 1].
 * @param {object} out Reusable destination record receiving `{ delay, duration }`.
 * @returns {object} The populated `out` record.
 */
export function marchTiming(rank, file, wide, vary, duration, loose, out) {
  if (!(duration > 0)) {
    out.delay = 0;
    out.duration = 0;
    return out;
  }
  const columns = Math.max(1, wide | 0);
  const edgeNorm = columns > 1 ? Math.abs((file - (columns - 1) * 0.5) / ((columns - 1) * 0.5)) : 0;
  const looseScale = 0.65 + clamp(loose, 0, 1) * 0.7;

  // Stagger ripples back by rank, slightly outward from the centre, plus individual reaction variance.
  const rawDelay = (rank * 0.09 + edgeNorm * 0.18 + vary * 0.42) * looseScale;
  const delay = Math.min(duration * 0.26, rawDelay);
  const paceJitter = 0.85 + 0.18 * vary;

  out.delay = delay;
  out.duration = Math.max(0.22, duration * paceJitter - delay * 0.75);
  return out;
}

const STEP_OFF = 0.55; // seconds a column in step takes to come up to its pace, as one walker does (figure-locomotion.js)

/**
 * Times one member of a column that keeps its ranks over a long march. A share of a long march's time is many paces, so the
 * jitter of `marchTiming` would carry the rear ranks through the front ones: here all arrive together and keep one speed, and
 * only their first and last steps differ.
 *
 * @param {number} rank Zero-based rank index (0 = front rank).
 * @param {number} vary Per-member deterministic scalar in [0, 1).
 * @param {number} duration Commanded march duration in seconds.
 * @param {object} out Reusable destination record receiving `{ delay, duration, ease }`: `ease` is the share of the march
 *   spent gathering pace, and coming out of it.
 * @returns {object} The populated `out` record.
 */
export function stepTiming(rank, vary, duration, out) {
  out.delay = duration > 0 ? Math.min(duration * 0.1, Math.min(rank, 8) * 0.03 + vary * 0.14) : 0;
  out.duration = Math.max(0, duration - out.delay);
  out.ease = out.duration > 0 ? Math.min(0.35, STEP_OFF / out.duration) : 0.35;
  return out;
}

/**
 * Computes organic line-on-line melee motion for one member of a fighting formation.
 * Breaks up synchronized sine surges using spatially localized pocket waves and pushes the leading
 * ranks across the scrimmage edge so opposing lines close to weapon reach and interlock slightly.
 *
 * @param {number} time Simulation clock in seconds.
 * @param {number} memberPhase Deterministic per-member phase seed.
 * @param {number} vary Per-member deterministic scalar in [0, 1).
 * @param {number} troopPhase Per-troop phase offset in radians.
 * @param {number} slotX Member's local lateral offset in metres.
 * @param {number} slotZ Member's local depth offset in metres (0 at front rank, negative rearward).
 * @param {number} reach Member's melee reach scale in metres.
 * @param {number} sinceStart Seconds elapsed since this troop entered melee.
 * @param {number} engageDepth Extra forward press in metres applied to leading ranks to close onto an opposing front.
 * @param {object} out Reusable destination record receiving `{ along, across, sway, speed }`.
 * @returns {object} The populated `out` record.
 */
export function meleeOffset(time, memberPhase, vary, troopPhase, slotX, slotZ, reach, sinceStart, engageDepth, out) {
  const cadence = 0.78 + 0.68 * vary;
  const personalAngle = time * cadence + memberPhase;

  // Blend a slow regimental swell with localized pocket waves across the front so sections clash out of phase.
  const regimentalAngle = time * SURGE_RATE + troopPhase + slotZ * RANK_WAVE_LAG;
  const pocketAngle = time * POCKET_SURGE_RATE + troopPhase * 1.7 + slotX * POCKET_WAVE_FREQ + slotZ * 0.18;
  const surge = 0.42 * Math.sin(regimentalAngle) + 0.58 * Math.sin(pocketAngle);

  // Front ranks press into the scrimmage line with ragged tooth-like protrusion; rear ranks press up behind openings.
  const depthBehind = Math.max(0, -slotZ);
  const frontWeight = Math.exp(-depthBehind * FRONT_ENGAGE_DECAY);
  const raggedTooth = (vary - 0.32) * 0.55 * reach * frontWeight;
  const closePress = engageDepth * frontWeight * sstep(0, 1.4, sinceStart);

  // Ranks gradually loosen into irregular fighting knots the longer the melee continues, bounded by reach so tight
  // firing lines on barricades or battlements do not wander far from their posts.
  const loosen = clamp(sinceStart / LOOSEN_SECONDS, 0, 1) * LOOSEN_METRES * Math.min(1, reach) * (0.35 + 0.65 * vary);
  const knotX = Math.sin(memberPhase * 5.13 + slotX * 0.37) * loosen;
  const knotZ = Math.cos(memberPhase * 5.13 + slotZ * 0.41) * loosen * 0.75;

  const along =
    closePress +
    raggedTooth +
    reach * (0.48 + 0.32 * surge + 0.34 * Math.sin(personalAngle) + 0.14 * Math.sin(personalAngle * 2.27 + memberPhase)) +
    knotZ;

  const across = reach * WEAVE_SHARE * Math.sin(time * 0.58 * cadence + memberPhase * 2.9) + knotX;

  // Slight off-axis yaw turn toward each fighter's own opponent in the scrum.
  const sway =
    0.34 * Math.sin(time * 0.43 * cadence + memberPhase * 2.1) +
    0.24 * Math.sin(memberPhase * 3.7) * clamp(sinceStart / LOOSEN_SECONDS, 0, 1);

  const alongRate =
    reach *
    (cadence * 0.34 * Math.cos(personalAngle) +
      0.32 * (0.42 * SURGE_RATE * Math.cos(regimentalAngle) + 0.58 * POCKET_SURGE_RATE * Math.cos(pocketAngle)));
  const acrossRate = reach * WEAVE_SHARE * 0.58 * cadence * Math.cos(time * 0.58 * cadence + memberPhase * 2.9);

  out.along = along;
  out.across = across;
  out.sway = sway;
  out.speed = Math.hypot(alongRate, acrossRate);
  return out;
}

/**
 * Carry a rigid file or fleet through paired straight openings at constant speed.
 * Each opening is centred on (x,z) and faces along travel (+Z rotated by yaw in
 * radians). Use the same opening twice for a physical gate. Widths and lengths
 * are full clearances in metres, including equipment or projecting yards.
 *
 * The centre of each member changes spaces independently. The reusable records
 * returned by sample(seconds) include crossed, x, z, yaw, vx, vz and uninterrupted
 * across and along distances for gait or wave sampling. Pass an opening as the
 * second argument to project the whole line onto that side for clipping.
 *
 * @param {{x:number,z:number,yaw:number,width:number}} entry
 * @param {{x:number,z:number,yaw:number,width:number}} exit
 * @param {{slotX:number,slotZ:number,width:number,length:number}[]} slots Offsets from formationSlot or an authored layout.
 * @param {object} options
 * @param {number} options.speed Travel speed in metres per second.
 * @param {number} [options.at=0] Seconds when the formation origin passes the threshold.
 */
export function createFormationCrossing(entry, exit, slots, { speed, at = 0 }) {
  if (!Number.isFinite(at) || !Number.isFinite(speed) || speed <= 0 || !slots.length) throw new RangeError('Invalid crossing schedule');
  function frame(gate) {
    if (![gate.x, gate.z, gate.yaw, gate.width].every(Number.isFinite) || gate.width <= 0) throw new RangeError('Invalid opening');
    return { ...gate, dx: Math.sin(gate.yaw), dz: Math.cos(gate.yaw) };
  }
  const approach = frame(entry),
    departure = frame(exit);
  const width = Math.min(entry.width, exit.width);
  const members = slots.map(({ slotX, slotZ, width: span, length }, i) => {
    if (![slotX, slotZ, span, length].every(Number.isFinite) || span <= 0 || length <= 0) throw new RangeError('Invalid formation slot');
    if (2 * Math.abs(slotX) + span > width) throw new RangeError('Formation too wide for opening');
    for (let j = 0; j < i; j++) {
      const other = slots[j];
      if (2 * Math.abs(slotX - other.slotX) < span + other.width && 2 * Math.abs(slotZ - other.slotZ) < length + other.length)
        throw new RangeError('Overlapping formation slots');
    }
    return { across: slotX, along: 0, crossed: false, x: 0, z: 0, yaw: 0, vx: 0, vz: 0 };
  });
  const offsets = slots.map(slot => slot.slotZ);
  function sample(seconds, side) {
    if (side !== undefined && side !== entry && side !== exit) throw new RangeError('Unknown opening');
    const projection = side === entry ? approach : side === exit ? departure : null;
    const distance = (seconds - at) * speed;
    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      member.along = distance + offsets[i];
      member.crossed = member.along >= 0;
      const gate = projection ?? (member.crossed ? departure : approach);
      const { dx, dz } = gate;
      member.x = gate.x + dx * member.along + dz * member.across;
      member.z = gate.z + dz * member.along - dx * member.across;
      member.yaw = gate.yaw;
      member.vx = dx * speed;
      member.vz = dz * speed;
    }
    return members;
  }
  return { sample };
}
