/**
 * Reusable camera-direction and stage-framing helpers: headroom protection, bystander border-bisection
 * scoring, direct-sun glare avoidance, 180-degree conversation axis angles, and master-reveal guards.
 *
 * @level world
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * Raises `aimPos.y` when needed so `headTopY` stays at least `marginShare` of the screen height below
 * the top edge of a perspective camera's vertical frustum. Returns the adjusted `aimPos.y`.
 *
 * @param {{ x: number, y: number, z: number }} cameraPos
 * @param {{ x: number, y: number, z: number }} aimPos
 * @param {number} headTopY World height of the top of the subject's head or headgear.
 * @param {number} verticalFovDeg Vertical field of view in degrees.
 * @param {number} [marginShare] Minimum top-of-frame headroom as a fraction of screen height (0 to 0.45).
 * @param {number} [maxLift] Maximum upward adjustment applied to `aimPos.y` in world units.
 */
export function ensureHeadroom(cameraPos, aimPos, headTopY, verticalFovDeg, marginShare = 0.1, maxLift = 0.7) {
  const horiz = Math.hypot(aimPos.x - cameraPos.x, aimPos.z - cameraPos.z);
  if (horiz < 0.25 || !(verticalFovDeg > 1 && verticalFovDeg < 175)) return aimPos.y;
  const halfTan = Math.tan((verticalFovDeg * Math.PI) / 360),
    safeShare = clamp(marginShare, 0.02, 0.45),
    maxAngleOffset = Math.atan((1 - 2 * safeShare) * halfTan),
    alphaTop = Math.atan2(headTopY - cameraPos.y, horiz),
    minAimY = cameraPos.y + horiz * Math.tan(alphaTop - maxAngleOffset);
  if (aimPos.y < minAimY) aimPos.y = Math.min(aimPos.y + maxLift, minAimY);
  return aimPos.y;
}

/**
 * Scores how badly a candidate camera slices nearby secondary figures vertically across the left or right
 * border of the frame, or lets an unframed foreground bystander intrude into the central view.
 * Zero means every bystander is either cleanly inside the frame margin or cleanly outside the frame.
 *
 * @param {{ x: number, y: number, z: number }} cameraPos
 * @param {{ x: number, y: number, z: number }} aimPos
 * @param {number} verticalFovDeg Vertical field of view in degrees.
 * @param {number} aspect Viewport width divided by height.
 * @param {Iterable<{ x: number, y: number, z: number, height: number, radius: number }>} bystanders
 * @param {number} subjectDepth Distance from `cameraPos` to the framed subject.
 * @returns {number} The penalty; the lower, the better the view.
 */
export function bystanderEdgePenalty(cameraPos, aimPos, verticalFovDeg, aspect, bystanders, subjectDepth) {
  let fx = aimPos.x - cameraPos.x,
    fy = aimPos.y - cameraPos.y,
    fz = aimPos.z - cameraPos.z;
  const length = Math.hypot(fx, fy, fz);
  if (length < 1e-4 || aspect <= 0) return 0;
  fx /= length;
  fy /= length;
  fz /= length;
  // Right vector = normalize(forward x worldUp), worldUp = (0, 1, 0) -> (-fz, 0, fx).
  let rx = -fz,
    rz = fx;
  const sideLength = Math.hypot(rx, rz);
  if (sideLength < 1e-4) return 0;
  rx /= sideLength;
  rz /= sideLength;
  // True camera up = right x forward.
  const ux = -rz * fy,
    uy = rz * fx - rx * fz,
    uz = rx * fy;
  const tanY = Math.tan((verticalFovDeg * Math.PI) / 360),
    tanX = tanY * aspect,
    maxDepth = subjectDepth * 1.4 + 2;
  let penalty = 0;
  for (const bystander of bystanders) {
    const midY = bystander.y + bystander.height * 0.52,
      dx = bystander.x - cameraPos.x,
      dy = midY - cameraPos.y,
      dz = bystander.z - cameraPos.z,
      cz = dx * fx + dy * fy + dz * fz;
    if (cz <= 0.35 || cz > maxDepth) continue;
    const cy = dx * ux + dy * uy + dz * uz,
      halfH = bystander.height * 0.5;
    if (Math.abs(cy) - halfH >= cz * tanY) continue;
    const cx = Math.abs(dx * rx + dz * rz),
      halfX = cz * tanX,
      ndcCenter = cx / halfX,
      ndcRadius = bystander.radius / halfX;
    // Vertical edge bisection: figure straddles the left or right screen border.
    if (ndcCenter + ndcRadius > 0.9 && ndcCenter - ndcRadius < 1.04) {
      penalty += ndcCenter >= 0.84 && ndcCenter <= 1.04 ? 2.6 : 1.3;
    }
    // Unframed foreground shoulder/torso intruding near the middle of the frame in front of the subject.
    if (cz < subjectDepth - 0.45 && ndcCenter - ndcRadius < 0.38) {
      penalty += 3.2;
    }
  }
  return penalty;
}

/**
 * Penalizes candidate camera rays that look straight into a low sun (causing harsh silhouette or glare)
 * or pitch steeply upward into empty sky when level ground is available.
 *
 * @param {{ x: number, y: number, z: number }} cameraPos
 * @param {{ x: number, y: number, z: number }} aimPos
 * @param {{ x: number, y: number, z: number } | null | undefined} sunDirection Unit vector towards the sun.
 * @param {number} [daylight] Share of daylight from 0 (night) to 1 (day).
 * @returns {number} The penalty; the lower, the better the view.
 */
export function backlitGlarePenalty(cameraPos, aimPos, sunDirection, daylight = 1) {
  let dx = aimPos.x - cameraPos.x,
    dy = aimPos.y - cameraPos.y,
    dz = aimPos.z - cameraPos.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return 0;
  dx /= len;
  dy /= len;
  dz /= len;
  let penalty = dy > 0.14 ? (dy - 0.14) * 4 : 0; // avoid tilting up against blank sky
  if (sunDirection && daylight > 0.2 && sunDirection.y > 0.01 && sunDirection.y < 0.52) {
    const intoSun = dx * sunDirection.x + dy * sunDirection.y + dz * sunDirection.z;
    if (intoSun > 0.72) penalty += sstep(0.72, 0.96, intoSun) * 2.8 * daylight;
  }
  return penalty;
}

/**
 * Generates candidate camera bearings around a speaker in conversation with a partner while strictly
 * preserving the 180-degree line-of-action side established by the master camera. Earlier angles favor
 * relational over-the-shoulder / dirty two-shot compositions; later angles widen towards a clean side
 * two-shot on the same side of the axis so reverse cuts always maintain matched eye-lines.
 *
 * @param {{ x: number, z: number }} subjectPos Position of the primary framed speaker/reactor.
 * @param {{ x: number, z: number }} partnerPos Position of their conversational partner.
 * @param {{ x: number, z: number }} masterPos Position of the master camera establishing the stage side.
 * @param {readonly number[]} [offsets] Angular offsets in radians from the partner-side axis, on the master's side.
 * @returns {number[]} Bearings round the speaker, radians, the best first.
 */
export function conversationBearings(subjectPos, partnerPos, masterPos, offsets = [0.52, 0.82, 1.14, 0.34, 1.44]) {
  const axisToPartner = Math.atan2(partnerPos.x - subjectPos.x, partnerPos.z - subjectPos.z),
    midX = (subjectPos.x + partnerPos.x) * 0.5,
    midZ = (subjectPos.z + partnerPos.z) * 0.5,
    toMaster = Math.atan2(masterPos.x - midX, masterPos.z - midZ),
    side = Math.sin(toMaster - axisToPartner) < 0 ? -1 : 1;
  return offsets.map(theta => axisToPartner + side * theta);
}

/**
 * Determines whether the master camera is executing an environmental, landmark, aerial, custom-lens,
 * or incoming-arrival reveal that automatic actor close-ups should not override.
 *
 * @param {{ x: number, y: number, z: number }} masterPos
 * @param {{ x: number, y: number, z: number }} masterAim
 * @param {{ x: number, y: number, z: number }} subjectPos
 * @param {{ namedTarget?: string | null, explicitLens?: boolean, sinceCut?: number, speed?: number } | null | undefined} trackState
 * @param {number} nearestCastDist Horizontal distance from `masterAim` to the nearest active cast member.
 * @param {object} [limits]
 * @param {number} [limits.minAfterCut] Seconds to hold a newly cut master key before cutting in.
 * @param {number} [limits.maxTrackSpeed] Camera/aim speed (units/s) above which the master move holds.
 * @param {number} [limits.landmarkClearance] Distance from `masterAim` to any actor above which the shot is an environmental reveal.
 * @param {number} [limits.maxSubjectOffset] Horizontal distance from `masterAim` to `subjectPos` above which the master is watching elsewhere.
 * @param {number} [limits.maxVerticalOffset] Vertical separation between `masterAim` and `subjectPos` above which the master is watching a pit/tower/sky.
 * @param {number} [limits.maxAerialLift] Height of `masterPos` above `masterAim` indicating a high/aerial establishing shot.
 */
export function masterHoldsReveal(
  masterPos,
  masterAim,
  subjectPos,
  trackState,
  nearestCastDist,
  {
    minAfterCut = 1.6,
    maxTrackSpeed = 4.2,
    landmarkClearance = 4.5,
    maxSubjectOffset = 11,
    maxVerticalOffset = 4.2,
    maxAerialLift = 6.5,
  } = {},
) {
  if (trackState) {
    if (trackState.namedTarget || trackState.explicitLens) return true;
    if ((trackState.sinceCut ?? Infinity) < minAfterCut) return true;
    if ((trackState.speed ?? 0) > maxTrackSpeed) return true;
  }
  if (nearestCastDist > landmarkClearance) return true;
  if (masterPos.y - masterAim.y > maxAerialLift) return true;
  if (Math.hypot(masterAim.x - subjectPos.x, masterAim.z - subjectPos.z) > maxSubjectOffset) return true;
  if (Math.abs(masterAim.y - subjectPos.y) > maxVerticalOffset) return true;
  return false;
}
