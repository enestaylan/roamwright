/**
 * The arc of something thrown or shot, and how it sticks in what it hits.
 *
 * ```js
 * const at = new THREE.Vector3(),
 *   way = new THREE.Vector3();
 * sampleBallisticFlight(at, way, new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 0, 40), 0.5, 1.8); // half way through 1.8 seconds
 * ```
 *
 * @level matter
 * @need an arrow or a stone that flies in an arc and lands where I say
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { GRAVITY } from './free-fall.js';

const _inverseTarget = {
  elements: new Float64Array(16),
};

// Inverts a 4x4 column-major affine matrix (such as a Three.js Matrix4) into `out` without allocating.
// Returns false if the matrix is singular.
function invertMatrix4(elements, out) {
  const n11 = elements[0],
    n21 = elements[1],
    n31 = elements[2],
    n41 = elements[3],
    n12 = elements[4],
    n22 = elements[5],
    n32 = elements[6],
    n42 = elements[7],
    n13 = elements[8],
    n23 = elements[9],
    n33 = elements[10],
    n43 = elements[11],
    n14 = elements[12],
    n24 = elements[13],
    n34 = elements[14],
    n44 = elements[15];

  const t11 = n23 * n34 * n42 - n24 * n33 * n42 + n24 * n32 * n43 - n22 * n34 * n43 - n23 * n32 * n44 + n22 * n33 * n44,
    t12 = n14 * n33 * n42 - n13 * n34 * n42 - n14 * n32 * n43 + n12 * n34 * n43 + n13 * n32 * n44 - n12 * n33 * n44,
    t13 = n13 * n24 * n42 - n14 * n23 * n42 + n14 * n22 * n43 - n12 * n24 * n43 - n13 * n22 * n44 + n12 * n23 * n44,
    t14 = n14 * n23 * n32 - n13 * n24 * n32 - n14 * n22 * n33 + n12 * n24 * n33 + n13 * n22 * n34 - n12 * n23 * n34;

  const det = n11 * t11 + n21 * t12 + n31 * t13 + n41 * t14;
  if (Math.abs(det) < 1e-14) return false;
  const invDet = 1 / det;

  out[0] = t11 * invDet;
  out[1] = (n24 * n33 * n41 - n23 * n34 * n41 - n24 * n31 * n43 + n21 * n34 * n43 + n23 * n31 * n44 - n21 * n33 * n44) * invDet;
  out[2] = (n22 * n34 * n41 - n24 * n32 * n41 + n24 * n31 * n42 - n21 * n34 * n42 - n22 * n31 * n44 + n21 * n32 * n44) * invDet;
  out[3] = (n23 * n32 * n41 - n22 * n33 * n41 - n23 * n31 * n42 + n21 * n33 * n42 + n22 * n31 * n43 - n21 * n32 * n43) * invDet;

  out[4] = t12 * invDet;
  out[5] = (n13 * n34 * n41 - n14 * n33 * n41 + n14 * n31 * n43 - n11 * n34 * n43 - n13 * n31 * n44 + n11 * n33 * n44) * invDet;
  out[6] = (n14 * n32 * n41 - n12 * n34 * n41 - n14 * n31 * n42 + n11 * n34 * n42 + n12 * n31 * n44 - n11 * n32 * n44) * invDet;
  out[7] = (n12 * n33 * n41 - n13 * n32 * n41 + n13 * n31 * n42 - n11 * n33 * n42 - n12 * n31 * n43 + n11 * n32 * n43) * invDet;

  out[8] = t13 * invDet;
  out[9] = (n14 * n23 * n41 - n13 * n24 * n41 - n14 * n21 * n43 + n11 * n24 * n43 + n13 * n21 * n44 - n11 * n23 * n44) * invDet;
  out[10] = (n12 * n24 * n41 - n14 * n22 * n41 + n14 * n21 * n42 - n11 * n24 * n42 - n12 * n21 * n44 + n11 * n22 * n44) * invDet;
  out[11] = (n13 * n22 * n41 - n12 * n23 * n41 - n13 * n21 * n42 + n11 * n23 * n42 + n12 * n21 * n43 - n11 * n22 * n43) * invDet;

  out[12] = t14 * invDet;
  out[13] = (n13 * n24 * n31 - n14 * n23 * n31 + n14 * n21 * n33 - n11 * n24 * n33 - n13 * n21 * n34 + n11 * n23 * n34) * invDet;
  out[14] = (n14 * n22 * n31 - n12 * n24 * n31 - n14 * n21 * n32 + n11 * n24 * n32 + n12 * n21 * n34 - n11 * n22 * n34) * invDet;
  out[15] = (n12 * n23 * n31 - n13 * n22 * n31 + n13 * n21 * n32 - n11 * n23 * n32 - n12 * n21 * n33 + n11 * n22 * n33) * invDet;
  return true;
}

function transformPoint(out, x, y, z, elements) {
  out.x = elements[0] * x + elements[4] * y + elements[8] * z + elements[12];
  out.y = elements[1] * x + elements[5] * y + elements[9] * z + elements[13];
  out.z = elements[2] * x + elements[6] * y + elements[10] * z + elements[14];
  return out;
}

function transformUnitDirection(out, dx, dy, dz, elements) {
  const rx = elements[0] * dx + elements[4] * dy + elements[8] * dz,
    ry = elements[1] * dx + elements[5] * dy + elements[9] * dz,
    rz = elements[2] * dx + elements[6] * dy + elements[10] * dz,
    len = Math.hypot(rx, ry, rz);
  if (len > 1e-8) {
    out.x = rx / len;
    out.y = ry / len;
    out.z = rz / len;
  } else {
    out.x = 0;
    out.y = 0;
    out.z = 1;
  }
  return out;
}

/**
 * Position between two endpoints at a fraction of the flight duration.
 * Coordinates use positive y up and gravity is a positive acceleration (m/s^2).
 * The destination may move between samples. The supplied vector is reused.
 *
 * @param {{ x: number, y: number, z: number }} position Written to: a `THREE.Vector3`.
 * @param {{ x: number, y: number, z: number }} from Where it was let go, metres.
 * @param {{ x: number, y: number, z: number }} to Where it lands.
 * @param {number} phase The share of its flight that has gone, 0 to 1.
 */
export function sampleBallisticArc(position, from, to, phase, duration, gravity = GRAVITY) {
  const progress = clamp(phase, 0, 1);
  position.lerpVectors(from, to, progress);
  position.y += 0.5 * gravity * duration * duration * progress * (1 - progress);
  return position;
}

/**
 * Samples both world position and unit tangent direction `(position, direction)` along a ballistic arc
 * from `from` to `to` at normalized `phase` in `[0, 1]` over `duration` seconds.
 * Supports downward gravity sag and lateral crosswind bow without allocating.
 *
 * @param {object} [options]
 * @param {number} [options.gravity=9.81] Metres a second, a second.
 * @param {number} [options.windX=0] The wind, metres a second.
 * @param {number} [options.windZ=0] As `windX`.
 * @param {number} [options.windDrag=0.08] How much of the wind it takes, 0 to 1.
 */
export function sampleBallisticFlight(
  position,
  direction,
  from,
  to,
  phase,
  duration,
  { gravity = GRAVITY, windX = 0, windZ = 0, windDrag = 0.08 } = {},
) {
  const u = clamp(phase, 0, 1),
    spanSeconds = Math.max(1e-4, duration),
    dx = to.x - from.x,
    dy = to.y - from.y,
    dz = to.z - from.z,
    arcLift = 0.5 * gravity * spanSeconds * spanSeconds,
    windBowX = windX * windDrag * spanSeconds * spanSeconds,
    windBowZ = windZ * windDrag * spanSeconds * spanSeconds,
    arch = u * (1 - u),
    slope = 1 - 2 * u;

  position.x = from.x + dx * u + windBowX * arch;
  position.y = from.y + dy * u + arcLift * arch;
  position.z = from.z + dz * u + windBowZ * arch;

  const vx = dx + windBowX * slope,
    vy = dy + arcLift * slope,
    vz = dz + windBowZ * slope,
    speed = Math.hypot(vx, vy, vz);
  if (speed > 1e-8) {
    direction.x = vx / speed;
    direction.y = vy / speed;
    direction.z = vz / speed;
  } else {
    direction.x = 0;
    direction.y = 0;
    direction.z = 1;
  }
  return position;
}

/**
 * Computes the lodged sticking point and unit orientation in a target's local frame (or world space when
 * `targetMatrixWorld` is null) so an arrow, bolt, or thrown blade stays embedded in a moving bone, shield, or surface.
 *
 * @param {{ x: number, y: number, z: number }} localPosition Written to: the point, in the target's frame.
 * @param {{ x: number, y: number, z: number }} localDirection Written to: which way it points there, a unit vector.
 * @param {object} options
 * @param {{ x: number, y: number, z: number }} options.worldImpact Where it struck, in the world.
 * @param {{ x: number, y: number, z: number }} options.worldDirection Which way it flew, a unit vector.
 * @param {{ elements: ArrayLike<number> } | null} [options.targetMatrixWorld=null] Where the target is; null for the ground.
 * @param {number} [options.penetrationMeters=0.06] How deep it goes in.
 */
export function solveBallisticLodge(
  localPosition,
  localDirection,
  { worldImpact, worldDirection, targetMatrixWorld = null, penetrationMeters = 0.06 },
) {
  const dirLen = Math.hypot(worldDirection.x, worldDirection.y, worldDirection.z),
    ux = dirLen > 1e-8 ? worldDirection.x / dirLen : 0,
    uy = dirLen > 1e-8 ? worldDirection.y / dirLen : 0,
    uz = dirLen > 1e-8 ? worldDirection.z / dirLen : 1,
    wx = worldImpact.x + ux * penetrationMeters,
    wy = worldImpact.y + uy * penetrationMeters,
    wz = worldImpact.z + uz * penetrationMeters;

  if (targetMatrixWorld?.elements && invertMatrix4(targetMatrixWorld.elements, _inverseTarget.elements)) {
    transformPoint(localPosition, wx, wy, wz, _inverseTarget.elements);
    transformUnitDirection(localDirection, ux, uy, uz, _inverseTarget.elements);
    return localPosition;
  }

  localPosition.x = wx;
  localPosition.y = wy;
  localPosition.z = wz;
  localDirection.x = ux;
  localDirection.y = uy;
  localDirection.z = uz;
  return localPosition;
}

/**
 * Evaluates a previously solved lodged projectile into world-space `worldPosition` and `worldDirection`
 * without allocating. Pass the current `targetMatrixWorld` of the struck shield, bone, or object, or null for static ground.
 *
 * @param {{ x: number, y: number, z: number }} localPosition As {@link solveBallisticLodge} wrote it.
 * @param {{ x: number, y: number, z: number }} localDirection Likewise.
 */
export function evaluateBallisticLodge(worldPosition, worldDirection, localPosition, localDirection, targetMatrixWorld = null) {
  if (targetMatrixWorld?.elements) {
    transformPoint(worldPosition, localPosition.x, localPosition.y, localPosition.z, targetMatrixWorld.elements);
    transformUnitDirection(worldDirection, localDirection.x, localDirection.y, localDirection.z, targetMatrixWorld.elements);
    return worldPosition;
  }
  worldPosition.x = localPosition.x;
  worldPosition.y = localPosition.y;
  worldPosition.z = localPosition.z;
  worldDirection.x = localDirection.x;
  worldDirection.y = localDirection.y;
  worldDirection.z = localDirection.z;
  return worldPosition;
}
