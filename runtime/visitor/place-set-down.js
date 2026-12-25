/**
 * Where a visitor is set down when travelling to a named place inside a space of its own (a room in a hold, a ship's deck, a
 * clearing in a vision), and which way they look.
 *
 * A place may give its own standing spot (`arrive`). Otherwise the visitor stands short of it on the way from the space's way in
 * (`from`), as far off as the place stands high, so a tower or a cliff-top hold is seen whole, while a room is stood near and a
 * district is stood in. A place no higher than a storey (`roomHeight`) is met on foot even where the visitor flew in, on the
 * floor it stands on, not hanging over it in the air. They face the place: in flight, looking down at it; on foot, raising the
 * eyes to its middle when it is tall.
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @module
 */

/**
 * The distances and angles a set-down uses, in metres and radians.
 * @type {Readonly<{ stand: number, standInside: number, roomHeight: number, standPerHeight: number, eye: number,
 *   lookUp: number, flightDrop: number, flightNear: number, faceWithin: number }>}
 */
export const SET_DOWN_DEFAULTS = Object.freeze({
  stand: 8, // metres from a place out of doors, at the least
  standInside: 2.5, // and from a room's, whose height is no more than `roomHeight`, where the visitor walks
  roomHeight: 4,
  standPerHeight: 1.1, // and from a tall place, per metre of its height
  eye: 1.7, // the eye's height over the ground on foot
  lookUp: 0.5, // the most the eyes are raised to a tall place
  flightDrop: 8, // in flight, the eyes look down this far over...
  flightNear: 10, // ...the distance to the place, or this much where it is nearer
  faceWithin: 0.5, // a visitor nearer than this stands on the place and keeps the way-in's facing
});

/**
 * Where to set a visitor down at a place and how they face it.
 *
 * @param {object} options
 * @param {{ x: number, z: number }} options.place Where the place stands.
 * @param {{ x: number, z: number } | null} [options.arrive=null] The place's own standing spot, when it gives one.
 * @param {{ x: number, z: number, yaw: number }} options.from The space's way in, where its visitors are usually set down.
 * @param {number} [options.height=0] How high the place stands (where its name hangs), in metres.
 * @param {boolean} [options.stoodIn=false] Whether the place is stood in (a district) rather than looked at from beside it.
 * @param {boolean} [options.flying=false] Whether the visitor arrives in flight (kept only for a place above `roomHeight`).
 * @param {(x: number, z: number) => ({ x: number, z: number } | null)} [options.clear] Moves a spot out of a wall: the clear
 *   spot, or null when the spot is clear.
 * @param {Partial<typeof SET_DOWN_DEFAULTS>} [options.tuning] Distances and angles in place of the defaults.
 * @returns {{ x: number, z: number, yaw: number, pitch: number | undefined, walk: boolean }} Where they stand and their facing;
 *   `pitch` is undefined when they stand on the place (keep the resting pitch); `walk` is true when they are set down on foot,
 *   out of flight, at a place no higher than `roomHeight`.
 */
export function placeSetDown({ place, arrive = null, from, height = 0, stoodIn = false, flying = false, clear = null, tuning }) {
  const t = tuning ? { ...SET_DOWN_DEFAULTS, ...tuning } : SET_DOWN_DEFAULTS;
  let x, z;
  if (arrive) {
    x = arrive.x;
    z = arrive.z;
  } else {
    const dx = from.x - place.x,
      dz = from.z - place.z,
      along = Math.hypot(dx, dz),
      back = stoodIn ? 0 : Math.min(along, Math.max(height <= t.roomHeight ? t.standInside : t.stand, height * t.standPerHeight));
    x = place.x + (along ? (dx / along) * back : 0);
    z = place.z + (along ? (dz / along) * back : 0);
  }
  const cleared = clear?.(x, z);
  if (cleared) {
    x = cleared.x;
    z = cleared.z;
  }
  const far = Math.hypot(place.x - x, place.z - z),
    walk = height <= t.roomHeight;
  if (far <= t.faceWithin) return { x, z, yaw: from.yaw, pitch: undefined, walk };
  const pitch =
    flying && !walk
      ? -Math.atan2(t.flightDrop, Math.max(t.flightNear, far))
      : Math.min(t.lookUp, Math.max(0, Math.atan2(height / 2 - t.eye, far))); // to the middle of a tall place
  return { x, z, yaw: Math.atan2(-(place.x - x), -(place.z - z)), pitch, walk };
}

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

const CLEAR_ANGLES = [0, 0.35, -0.35, 0.7, -0.7, 1.15, -1.15, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI];
const CLEAR_LIFTS = [3, 6, 10, 14, 18];

/**
 * Nudges an arrival eye pose out of solid obstacles or tree crowns at eye height, keeping the view aimed along its heading
 * (or at `target` when supplied). Searches forward along the view first so the framed subject stays ahead, then outward in
 * expanding rings, and lifts into flight only when no nearby ground spot is clear and `allowLift` is true.
 *
 * @param {object} options
 * @param {{ x: number, y: number, z: number, yaw?: number, pitch?: number }} options.pose Candidate eye position and facing.
 * @param {{ x: number, y: number, z: number } | null} [options.target=null] Optional world point to keep facing after moving.
 * @param {boolean} [options.flying=false] Whether the visitor is currently flying.
 * @param {boolean} [options.allowLift=false] Allow lifting clear above crowns in a flyable space if no ground spot is free.
 * @param {(x: number, z: number) => number} options.ground Walkable ground height sampler.
 * @param {(x: number, z: number) => number} [options.floor] Flight floor height sampler (defaults to `ground`).
 * @param {number} [options.waterLevel=-Infinity] Water surface height kept dry below on foot.
 * @param {(x: number, z: number, floorEye: number) => number} [options.ceiling] Optional flight ceiling cap.
 * @param {(x: number, z: number, flying: boolean) => boolean} [options.inBounds] Optional space bounds check.
 * @param {(x: number, z: number, radius: number) => boolean} [options.blocked] Solid-collider hit test.
 * @param {(x: number, y: number, z: number) => boolean} [options.blockedEye] Eye-height obstacle/crown hit test.
 * @param {(eye: { x: number, y: number, z: number }, target: { x: number, y: number, z: number }) => boolean} [options.sightBlocked]
 *   Optional sightline obstacle test used to prefer unobstructed views toward `target`.
 * @param {number} [options.eye=1.72] Standing eye height above ground, metres.
 * @param {number} [options.clearance=0.6] Horizontal solid-collider clearance radius, metres.
 * @param {number} [options.step=1.0] Step spacing along the search rays, metres.
 * @param {number} [options.maxStep=24] Maximum horizontal search distance, metres.
 * @returns {{ x: number, y: number, z: number, yaw: number, pitch: number, flying: boolean, changed: boolean }}
 */
export function clearEyeFromObstacles({
  pose,
  target = null,
  flying = false,
  allowLift = false,
  ground,
  floor = ground,
  waterLevel = -Infinity,
  ceiling = null,
  inBounds = null,
  blocked = null,
  blockedEye = null,
  sightBlocked = null,
  eye = MARKER_ARRIVAL_DEFAULTS.eye,
  clearance = 0.6,
  step = 1.0,
  maxStep = 24,
}) {
  const yaw = pose.yaw ?? 0,
    pitch = pose.pitch ?? 0;
  const hitSolid = (x, z) => Boolean(blocked && blocked(x, z, clearance));
  const hitEye = (x, y, z) => Boolean(blockedEye && blockedEye(x, y, z));
  if (!hitSolid(pose.x, pose.z) && !hitEye(pose.x, pose.y, pose.z)) {
    return { x: pose.x, y: pose.y, z: pose.z, yaw, pitch, flying, changed: false };
  }

  const fwdX = -Math.sin(yaw),
    fwdZ = -Math.cos(yaw),
    aim = target ?? {
      x: pose.x + fwdX * Math.cos(pitch) * (maxStep + 10),
      y: pose.y + Math.sin(pitch) * (maxStep + 10),
      z: pose.z + fwdZ * Math.cos(pitch) * (maxStep + 10),
    };
  const aimFrom = (cx, cy, cz) => {
    const dx = aim.x - cx,
      dy = aim.y - cy,
      dz = aim.z - cz,
      flat = Math.hypot(dx, dz);
    if (flat < 0.25) return { yaw, pitch };
    return {
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.max(-0.6, Math.min(0.45, Math.atan2(dy, flat))),
    };
  };
  const heightAt = (cx, cz, useFly) => {
    const gy = ground(cx, cz);
    if (!Number.isFinite(gy)) return NaN;
    if (!useFly && waterLevel > -Infinity && gy < waterLevel - MARKER_ARRIVAL_DEFAULTS.waterDepth) return NaN;
    if (!useFly) return gy + eye;
    const fy = Math.max(gy, floor(cx, cz), waterLevel);
    let cy = Math.max(pose.y, fy + eye);
    if (ceiling) cy = Math.min(cy, Math.max(fy + eye, ceiling(cx, cz, fy + eye)));
    return cy;
  };

  let fallback = null;
  for (let distance = step; distance <= maxStep; distance += step) {
    for (let ai = 0; ai < CLEAR_ANGLES.length; ai++) {
      const a = CLEAR_ANGLES[ai],
        cosAngle = Math.cos(a),
        sa = Math.sin(a),
        rx = fwdX * cosAngle - fwdZ * sa,
        rz = fwdX * sa + fwdZ * cosAngle,
        cx = pose.x + rx * distance,
        cz = pose.z + rz * distance;
      if (inBounds && !inBounds(cx, cz, flying)) continue;
      if (hitSolid(cx, cz)) continue;
      const cy = heightAt(cx, cz, flying);
      if (!Number.isFinite(cy) || hitEye(cx, cy, cz)) continue;
      const cand = { x: cx, y: cy, z: cz, ...aimFrom(cx, cy, cz), flying, changed: true };
      if (!sightBlocked || !sightBlocked(cand, aim)) return cand;
      if (!fallback) fallback = cand;
    }
  }
  if (fallback) return fallback;

  if (allowLift) {
    const gy = ground(pose.x, pose.z),
      fy = Number.isFinite(gy) ? Math.max(gy, floor(pose.x, pose.z), waterLevel) : pose.y - eye,
      cap = ceiling ? ceiling(pose.x, pose.z, fy + eye) : Infinity;
    for (let li = 0; li < CLEAR_LIFTS.length; li++) {
      const cy = Math.min(cap, Math.max(pose.y, fy + eye) + CLEAR_LIFTS[li]);
      if (!hitEye(pose.x, cy, pose.z)) {
        return { x: pose.x, y: cy, z: pose.z, ...aimFrom(pose.x, cy, pose.z), flying: true, changed: true };
      }
    }
  }
  return { x: pose.x, y: pose.y, z: pose.z, yaw, pitch, flying, changed: false };
}
