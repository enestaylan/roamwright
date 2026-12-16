// How a body lying down or crawling meets the ground under it: the slope it lies along, and the steps (a wall, a parapet,
// a ledge) it lies beside rather than up.
import { clamp } from '../math/scalar.js';

const _slopeOut = {
  baseY: 0,
  pitch: 0,
  roll: 0,
  kneeRelax: 0,
  legDrop: 0,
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
  LEG_SHARE = 0.52, // the legs' share of a body's length, hip to heel
  // where along the body the shoulders' line (0.55 chest, 0.45 head) and the support under it (0.6 hips, 0.4 chest) are read:
  // the support is set against the feet-to-shoulders line at its own share, so a plain slope gives none
  UPPER_SHARE = 0.55 * ALONG[2] + 0.45 * ALONG[3],
  SUPPORT_SHARE = 0.6 * ALONG[0] + 0.4 * ALONG[2],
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
  const pitch = Math.atan2(upperY - feetY, bodyLengthMetres * UPPER_SHARE);
  const roll = Math.atan2(rightY - leftY, 2 * bodyWidthMetres);
  out.pitch = pitch;
  out.roll = roll === 0 ? 0 : roll;
  // Settle onto the supporting pelvis/ribcage contact rather than floating above concave dips or sinking into mounds.
  const lineMid = feetY + ((upperY - feetY) * SUPPORT_SHARE) / UPPER_SHARE;
  const support = Math.max(0.6 * hipY + 0.4 * chestY - lineMid, -0.14);
  out.baseY = feetY + 0.65 * support;
  out.kneeRelax = clamp((hipY - feetY) * 0.45, 0, 0.35);
  // The body is lifted onto the ground under its hips and chest: the legs bend down at the hips until the heels lie on the ground
  // under them again (over the brow of a mound, down a bank), or up where the ground under the hips is the lower.
  out.legDrop = clamp(Math.atan2(0.65 * support, bodyLengthMetres * LEG_SHARE), -0.25, 0.6);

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
