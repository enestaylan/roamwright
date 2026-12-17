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
