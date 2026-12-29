/**
 * Where one who travels to a marker stands: near enough, with the marker in the picture and nothing before it.
 *
 * ```js
 * const { depth, ndcX, ndcY } = projectCameraNdc({ x: 0, y: 1.7, z: 0 }, 0, 0, { x: 0, y: 2, z: -20 });
 * ```
 *
 * @level matter
 * @need a visitor who arrives in sight of the thing he came for
 * @module
 */

/**
 * Default framing, distance, height and sightline limits for arriving facing a scene marker,
 * in metres, degrees and radians.
 * @type {Readonly<{ eye: number, lowFly: number, maxLowFly: number, ringUp: number, aimUp: number,
 *   minDist: number, maxDist: number, fovDeg: number, aspect: number, middleThird: number,
 *   groundClearance: number, sightStep: number, startRadius: number, rayRadius: number,
 *   rayMargin: number, minPitch: number, maxPitch: number, waterDepth: number }>}
 */
export const MARKER_ARRIVAL_DEFAULTS = Object.freeze({
  eye: 1.72, // standing eye height above ground, metres
  lowFly: 2.3, // extra eye height above standing eye when arriving in low flight (~4 m over floor)
  maxLowFly: 10, // cap on lift over local floor when stepping back below a raised marker, unless nothing frames it from so low
  ringUp: 0.25, // marker ring height above ground
  aimUp: 1.4, // aim point between the ground ring and the hovering gem/label
  minDist: 14, // keep an existing arrival when horizontal distance lies in [minDist, maxDist]
  maxDist: 32,
  fovDeg: 66, // wide-screen vertical field of view in degrees
  aspect: 16 / 9,
  middleThird: 1 / 3, // normalized device coordinate bound for the middle third of the frame
  groundClearance: 0.25, // minimum metres a sightline stays above terrain between eye and marker
  sightStep: 1.2, // horizontal sample spacing along sightlines
  startRadius: 0.75, // clearance radius around the visitor's arrival point
  rayRadius: 0.45, // clearance radius along the sightline to the marker
  rayMargin: 1.5, // metres short of the marker to stop solid-collider ray checks
  minPitch: -0.45, // steepest downward arrival pitch in radians (~-26 deg)
  maxPitch: 0.35, // steepest upward arrival pitch in radians (~+20 deg)
  waterDepth: 0.05, // depth below waterLevel that counts as over water (keep standing arrivals on dry ground)
});

const ARRIVAL_DISTANCES = [20, 24, 17, 28, 15, 31, 13];
const ARRIVAL_ANGLES = [
  0,
  0.2,
  -0.2,
  0.4,
  -0.4,
  0.6,
  -0.6,
  0.8,
  -0.8,
  1.0,
  -1.0,
  1.2,
  -1.2,
  1.4,
  -1.4,
  1.6,
  -1.6,
  1.8,
  -1.8,
  2.0,
  -2.0,
  2.2,
  -2.2,
  2.4,
  -2.4,
  2.6,
  -2.6,
  2.8,
  -2.8,
  3.0,
  -3.0,
  Math.PI,
];

/**
 * Projects a world point into normalized device coordinates for a YXZ Euler camera at `eye`.
 *
 * @param {{ x: number, y: number, z: number }} eye Camera eye position.
 * @param {number} yaw Camera yaw in radians (`0` faces `-z`).
 * @param {number} pitch Camera pitch in radians (negative looks down).
 * @param {{ x: number, y: number, z: number }} target World point to project.
 * @param {{ fovDeg?: number, aspect?: number }} [lens]
 * @returns {{ depth: number, ndcX: number, ndcY: number }}
 */
export function projectCameraNdc(eye, yaw, pitch, target, lens = {}) {
  const fovDeg = lens.fovDeg ?? MARKER_ARRIVAL_DEFAULTS.fovDeg;
  const aspect = lens.aspect ?? MARKER_ARRIVAL_DEFAULTS.aspect;
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sinPitch = Math.sin(pitch);
  const cosPitch = Math.cos(pitch);
  const fx = -sy * cosPitch;
  const fy = sinPitch;
  const fz = -cy * cosPitch;
  const vx = target.x - eye.x;
  const vy = target.y - eye.y;
  const vz = target.z - eye.z;
  const depth = vx * fx + vy * fy + vz * fz;
  if (depth <= 1e-4) return { depth, ndcX: Infinity, ndcY: Infinity };
  const tanHalf = Math.tan((fovDeg * Math.PI) / 360);
  const camX = vx * cy - vz * sy;
  const camY = vx * sy * sinPitch + vy * cosPitch + vz * cy * sinPitch;
  return { depth, ndcX: camX / (depth * tanHalf * aspect), ndcY: camY / (depth * tanHalf) };
}

function groundSightClear(ground, ex, ey, ez, tx, ty, tz, clearance, step) {
  const dist = Math.hypot(tx - ex, tz - ez);
  if (dist <= 1e-4) return true;
  const steps = Math.max(4, Math.ceil(dist / step));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (t < 0.06 || t > 0.94) continue;
    const g = ground(ex + (tx - ex) * t, ez + (tz - ez) * t);
    if (!Number.isFinite(g) || g + clearance >= ey + (ty - ey) * t) return false;
  }
  return true;
}

function solidSightClear(blocked, ex, ez, tx, tz, t) {
  if (!blocked) return true;
  if (blocked(ex, ez, t.startRadius)) return false;
  const dist = Math.hypot(tx - ex, tz - ez);
  const stop = Math.max(0, dist - t.rayMargin);
  if (stop <= 0.1) return true;
  const steps = Math.max(2, Math.ceil(stop / t.sightStep));
  for (let i = 1; i <= steps; i++) {
    const f = (i / steps) * (stop / dist);
    if (blocked(ex + (tx - ex) * f, ez + (tz - ez) * f, t.rayRadius)) return false;
  }
  return true;
}

/**
 * Checks whether an arrival camera pose frames a marker ring and beam cleanly in the middle third,
 * in front, within distance bounds, above the floor and unblocked by ground (and optionally solids).
 *
 * @param {object} options
 * @param {{ x: number, y: number, z: number }} options.eye Camera eye position.
 * @param {number} options.yaw Camera yaw in radians.
 * @param {number} options.pitch Camera pitch in radians.
 * @param {{ x: number, y: number, z: number }} options.marker Marker ground position.
 * @param {(x: number, z: number) => number} options.ground Walkable ground height sampler.
 * @param {(x: number, z: number) => number} [options.floor] Floor height sampler (defaults to `ground`).
 * @param {(x: number, z: number) => boolean} [options.inBounds] Whether `(x, z)` lies within the space.
 * @param {(x: number, z: number, r: number) => boolean} [options.blocked] Solid-collider hit test.
 * @param {((x: number, y: number, z: number) => boolean) | null} [options.blockedEye=null] Whether an eye there would be inside a crown.
 * @param {((eye: object, target: object) => boolean) | null} [options.sightBlocked=null] Whether leaves hide one place from another.
 * @param {boolean} [options.checkSolid=true] Whether to require a solid-free sightline.
 * @param {Partial<typeof MARKER_ARRIVAL_DEFAULTS>} [options.tuning]
 * @returns {{ ok: boolean, dist: number, ring: { depth: number, ndcX: number, ndcY: number },
 *   mid: { depth: number, ndcX: number, ndcY: number }, groundClear: boolean, solidClear: boolean,
 *   aboveFloor: boolean, insideBounds: boolean }}
 */
export function isMarkerFramed({
  eye,
  yaw,
  pitch,
  marker,
  ground,
  floor = ground,
  inBounds = null,
  blocked = null,
  blockedEye = null,
  sightBlocked = null,
  checkSolid = true,
  tuning,
}) {
  const t = tuning ? { ...MARKER_ARRIVAL_DEFAULTS, ...tuning } : MARKER_ARRIVAL_DEFAULTS;
  const dist = Math.hypot(marker.x - eye.x, marker.z - eye.z);
  const floorY = floor(eye.x, eye.z);
  const aboveFloor = Number.isFinite(floorY) && eye.y >= floorY + t.eye - 0.1;
  const insideBounds = !inBounds || Boolean(inBounds(eye.x, eye.z));
  const lens = { fovDeg: t.fovDeg, aspect: t.aspect };
  const ring = projectCameraNdc(eye, yaw, pitch, { x: marker.x, y: marker.y + t.ringUp, z: marker.z }, lens);
  const mid = projectCameraNdc(eye, yaw, pitch, { x: marker.x, y: marker.y + t.aimUp, z: marker.z }, lens);
  const inFrame =
    ring.depth > 0 &&
    mid.depth > 0 &&
    Math.abs(ring.ndcX) <= t.middleThird &&
    Math.abs(ring.ndcY) <= t.middleThird &&
    Math.abs(mid.ndcX) <= t.middleThird &&
    Math.abs(mid.ndcY) <= t.middleThird;
  const groundClear = groundSightClear(
    ground,
    eye.x,
    eye.y,
    eye.z,
    marker.x,
    marker.y + t.ringUp + 0.1,
    marker.z,
    t.groundClearance,
    t.sightStep,
  );
  const eyeClear = !blockedEye || !blockedEye(eye.x, eye.y, eye.z);
  const foliageClear = !sightBlocked || !sightBlocked(eye, { x: marker.x, y: marker.y + t.aimUp, z: marker.z });
  const solidClear = !checkSolid || (solidSightClear(blocked, eye.x, eye.z, marker.x, marker.z, t) && foliageClear);
  const ok = dist >= t.minDist && dist <= t.maxDist && aboveFloor && insideBounds && inFrame && groundClear && eyeClear && solidClear;
  return { ok, dist, ring, mid, groundClear, eyeClear, solidClear, aboveFloor, insideBounds };
}

/**
 * Adjusts a place arrival so the visitor stands (or hovers low in flight) 15–30 m back from and
 * facing the nearest scene marker, with its ring and beam in the middle third of the view and an
 * unobstructed sightline. When `current` already meets those framing checks, it is kept as is. A marker on a roof or a
 * tower, which no low flight sees, is met from the air at its own height; one that no flyer sees is met on foot (`flying` false).
 *
 * @param {object} options
 * @param {{ x: number, y: number, z: number }} options.marker Nearest scene marker's ground position.
 * @param {{ x: number, y: number, z: number, yaw: number, pitch?: number }} options.current Default arrival eye pose.
 * @param {boolean} [options.flying=true] Whether the arrival is in flight.
 * @param {boolean} [options.allowFlyFallback=false] Allow hovering low if a walking arrival has no dry/in-bounds spot.
 * @param {(x: number, z: number) => number} options.ground Walkable ground height sampler.
 * @param {(x: number, z: number) => number} [options.floor] Flight floor height sampler (e.g. max of ground and water).
 * @param {number} [options.waterLevel=-Infinity] Water surface height used to prefer dry ground over water.
 * @param {(x: number, z: number, floorEye: number) => number} [options.ceiling] Optional flight ceiling cap.
 * @param {(x: number, z: number, flying: boolean) => boolean} [options.inBounds] Whether `(x, z)` lies within space bounds.
 * @param {(x: number, z: number, r: number) => boolean} [options.blocked] Solid-collider hit test.
 * @param {((x: number, y: number, z: number) => boolean) | null} [options.blockedEye=null] Whether an eye there would be inside a crown.
 * @param {((eye: object, target: object) => boolean) | null} [options.sightBlocked=null] Whether leaves hide one place from another.
 * @param {Partial<typeof MARKER_ARRIVAL_DEFAULTS>} [options.tuning]
 * @returns {{ x: number, y: number, z: number, yaw: number, pitch: number, dist: number,
 *   flying: boolean, changed: boolean, solidClear: boolean }}
 */
export function arriveFacingMarker({
  marker,
  current,
  flying = true,
  allowFlyFallback = false,
  ground,
  floor = null,
  waterLevel = -Infinity,
  ceiling = null,
  inBounds = null,
  blocked = null,
  blockedEye = null,
  sightBlocked = null,
  tuning,
}) {
  const t = tuning ? { ...MARKER_ARRIVAL_DEFAULTS, ...tuning } : MARKER_ARRIVAL_DEFAULTS;
  const curPitch = current.pitch ?? 0;
  const floorAt = (x, z, useFly) => {
    const gy = ground(x, z);
    if (!useFly) return gy;
    const fy = floor ? Math.max(gy, floor(x, z)) : gy;
    return waterLevel > -Infinity ? Math.max(fy, waterLevel) : fy;
  };
  const checkCurrent = isMarkerFramed({
    eye: current,
    yaw: current.yaw,
    pitch: curPitch,
    marker,
    ground,
    floor: (x, z) => floorAt(x, z, flying),
    inBounds: inBounds ? (x, z) => inBounds(x, z, flying) : null,
    blocked,
    blockedEye,
    sightBlocked,
    checkSolid: true,
    tuning: t,
  });
  if (checkCurrent.ok) {
    return {
      x: current.x,
      y: current.y,
      z: current.z,
      yaw: current.yaw,
      pitch: curPitch,
      dist: checkCurrent.dist,
      flying,
      changed: false,
      solidClear: true,
    };
  }

  const dx0 = current.x - marker.x;
  const dz0 = current.z - marker.z;
  const baseAngle = Math.hypot(dx0, dz0) > 1.5 ? Math.atan2(dx0, dz0) : current.yaw;
  const lens = { fovDeg: t.fovDeg, aspect: t.aspect };
  // a flyer whom no height serves (a marker in a cleft) is stood on the ground before it
  const modes = flying ? [true, false] : allowFlyFallback ? [false, true] : [false];
  const aimPt = { x: marker.x, y: marker.y + t.aimUp, z: marker.z };

  for (const useFly of modes) {
    const checkBounds = inBounds && inBounds(marker.x, marker.z, useFly);
    // low flight first, with nothing solid in the way and then without asking; last, up to a marker that stands high
    const lifts = useFly ? [0, 3, 6] : [0],
      rises = useFly ? [t.maxLowFly, Infinity] : [t.maxLowFly];
    for (const rise of rises) {
      for (const [requireSolid, extraLift] of [true, false].flatMap(solid => lifts.map(lift => [solid, lift]))) {
        let best = null;
        let bestScore = Infinity;
        for (let angleIndex = 0; angleIndex < ARRIVAL_ANGLES.length; angleIndex++) {
          const ang = baseAngle + ARRIVAL_ANGLES[angleIndex];
          const sx = Math.sin(ang);
          const sz = Math.cos(ang);
          for (let distanceIndex = 0; distanceIndex < ARRIVAL_DISTANCES.length; distanceIndex++) {
            const distance = ARRIVAL_DISTANCES[distanceIndex];
            const cx = marker.x + sx * distance;
            const cz = marker.z + sz * distance;
            if (checkBounds && !inBounds(cx, cz, useFly)) continue;
            const gy = ground(cx, cz);
            if (!Number.isFinite(gy)) continue;
            const overWater = waterLevel > -Infinity && gy < waterLevel - t.waterDepth;
            if (!useFly && overWater) continue;
            if (blocked && blocked(cx, cz, t.startRadius)) continue;
            const floor = floorAt(cx, cz, useFly);
            if (!Number.isFinite(floor)) continue;
            let ey = useFly ? floor + t.eye + t.lowFly + extraLift : gy + t.eye;
            if (useFly && ey < marker.y + 2.0) ey = Math.min(marker.y + 2.5 + extraLift, floor + t.eye + rise);
            if (useFly && ceiling) ey = Math.min(ey, Math.max(floor + t.eye, ceiling(cx, cz, floor + t.eye)));
            if (blockedEye && blockedEye(cx, ey, cz)) continue;
            if (!groundSightClear(ground, cx, ey, cz, marker.x, marker.y + t.ringUp + 0.1, marker.z, t.groundClearance, t.sightStep))
              continue;
            const eyePt = { x: cx, y: ey, z: cz };
            if (requireSolid && !solidSightClear(blocked, cx, cz, marker.x, marker.z, t)) continue;
            if (requireSolid && sightBlocked && sightBlocked(eyePt, aimPt)) continue;
            const yaw = Math.atan2(-(marker.x - cx), -(marker.z - cz));
            const pitch = Math.max(t.minPitch, Math.min(t.maxPitch, Math.atan2(marker.y + t.aimUp - ey, distance)));
            const ring = projectCameraNdc(eyePt, yaw, pitch, { x: marker.x, y: marker.y + t.ringUp, z: marker.z }, lens);
            const mid = projectCameraNdc(eyePt, yaw, pitch, aimPt, lens);
            if (
              ring.depth <= 0 ||
              mid.depth <= 0 ||
              Math.abs(ring.ndcX) > t.middleThird ||
              Math.abs(ring.ndcY) > t.middleThird ||
              Math.abs(mid.ndcX) > t.middleThird ||
              Math.abs(mid.ndcY) > t.middleThird
            )
              continue;
            const score = angleIndex * 10 + distanceIndex * 2 + (overWater ? 15 : 0) + Math.abs(ey - (marker.y + 3.5)) * 0.5;
            if (score < bestScore) {
              bestScore = score;
              best = { x: cx, y: ey, z: cz, yaw, pitch, dist: distance, flying: useFly, changed: true, solidClear: requireSolid };
            }
          }
        }
        if (best) return best;
      }
    }
  }

  return {
    x: current.x,
    y: current.y,
    z: current.z,
    yaw: current.yaw,
    pitch: curPitch,
    dist: checkCurrent.dist,
    flying,
    changed: false,
    solidClear: checkCurrent.solidClear,
  };
}
