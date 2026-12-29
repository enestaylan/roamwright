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
 *
 * ```js
 * const pose = clearEyeFromObstacles({ pose: { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 }, ground: groundAt, blockedEye: (x, y, z) => Math.hypot(x, z) < 1 });
 * ```
 *
 * @level world
 * @need a visitor who travels to a named place not to land inside a wall or a tree
 * @module
 */

import { MARKER_ARRIVAL_DEFAULTS } from './marker-framing.js';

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
