/**
 * Where a visitor is set down so that they face the marker of a scene to be watched near the place they go to: a space's own way
 * in, or a place's, is kept where its marker is already in the middle of the view, and moved round it where it is not
 * (`arriveFacingMarker` in `runtime/visitor/marker-framing.js`).
 *
 * ```js
 * const well = { id: 'well', ground: () => 0, origin: { x: 0, z: 0 }, group: {} },
 *   marks = sceneMarkersIn(well, [{ space: 'well', pos: { x: 6, z: -9 } }], { spaces: { well }, where: () => null });
 * console.log(marks.length); // 1: where its marker stands, on the ground of that space
 * ```
 *
 * @level page
 * @need a visitor set down facing what they came to see
 * @module
 */
import { arriveFacingMarker } from '../../runtime/visitor/marker-framing.js';
import { resolveSceneAnchor } from '../../runtime/films/scene-zones.js';
import { resolveFlightCeiling, spaceFlightExtent } from '../solids/spaces.js';

const PLACE_RANGE = 35; // metres within which a place claims a marker
const STAND_RANGE = 15; // and within which the spot its visitors are set down at does
const LEVEL = 20; // metres up or down within which a marker is on a place's own level
const FLIGHT_MARGIN = 30; // metres a flyer may pass a space's walking bounds, where it gives no flight bounds
const INSIDE = 2; // metres kept from any bound
const LOOK = -0.02; // the resting pitch, radians

/**
 * Every scene marker in a built space, on its ground.
 * @param {object} space
 * @param {object[]} scenes Each with `space` (none: the space `home`) and its marker's spot `pos`, or `at` and `marker` for one
 *   whose place its space's builders set out (`resolveSceneAnchor`).
 * @param {{ spaces: Record<string, object>, where: (key: string) => any, home?: string }} options
 * @returns {Array<{ ev: object, x: number, y: number, z: number }>}
 */
export function sceneMarkersIn(space, scenes, { spaces, where, home = 'world' }) {
  const markers = [],
    anchor = { x: 0, y: 0, z: 0 };
  for (const scene of scenes) {
    if ((scene.space ?? home) !== space.id) continue;
    let { x, z } = scene.pos ?? {};
    if (!Number.isFinite(x) || !Number.isFinite(z)) {
      resolveSceneAnchor(scene, null, spaces, where, anchor);
      if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.z)) continue;
      x = anchor.x + scene.marker[0];
      z = anchor.z + scene.marker[1];
    }
    markers.push({ ev: scene, x, y: space.ground(x, z), z });
  }
  return markers;
}

function inBounds(space, x, z, flying) {
  if (space.border) return space.border.away(x, z) <= space.border.reach - INSIDE;
  const ox = space.cx ?? space.origin?.x ?? 0,
    oz = space.cz ?? space.origin?.z ?? 0;
  if (flying) {
    const { bx, bz } = spaceFlightExtent(space, FLIGHT_MARGIN);
    return Math.abs(x - (space.flight?.cx ?? ox)) <= bx - INSIDE && Math.abs(z - (space.flight?.cz ?? oz)) <= bz - INSIDE;
  }
  const bound = space.bound ?? Infinity;
  if (space.round) return Math.hypot(x - ox, z - oz) <= bound - INSIDE;
  return Math.abs(x - ox) <= (space.bx ?? bound) - INSIDE && Math.abs(z - oz) <= (space.bz ?? bound) - INSIDE;
}

// What a visitor stands or flies over: the ground, a flight's own floor and the water.
function floorAt(space, x, z, flying) {
  const ground = space.ground(x, z);
  if (!flying) return ground;
  const floor = space.flight?.ground ? Math.max(ground, space.flight.ground(x, z)) : ground;
  return Number.isFinite(space.waterLevel) ? Math.max(floor, space.waterLevel) : floor;
}

/**
 * Whether a spot lies under a roof (`space.roofHeight`, metres over the ground) that no flyer comes beneath, since the floor of
 * the space's flight lies over it: a cave under a hill that is flown over.
 * @param {object} space
 * @param {{ x: number, z: number }} spot
 * @returns {boolean}
 */
export function underRoof(space, { x, z }) {
  const roof = space.roofHeight?.(x, z);
  return Number.isFinite(roof) && !!space.flight?.ground && space.flight.ground(x, z) >= space.ground(x, z) + roof;
}

/**
 * @param {object} options
 * @param {(space: object) => Array<{ x: number, y: number, z: number }>} options.markersOf The markers in a space.
 * @param {number} options.eye The eye's height over the ground on foot, metres.
 * @param {number} options.arrivalHeight And how much higher a flyer arrives.
 * @param {{ flightCeiling?: number, flightHeadroom?: number }} [options.flight] As `resolveFlightCeiling` takes them.
 * @param {(grid: Map<any, any>, x: number, z: number, radius: number) => any} options.collide What bars the way in a space's grid.
 * @param {((space: object, x: number, y: number, z: number) => boolean) | null} [options.blockedEye=null] Whether an eye there would be
 *   inside a crown.
 * @param {((space: object, eye: object, target: object) => boolean) | null} [options.sightBlocked=null] Whether leaves hide one place from
 *   another.
 * @returns {{ facing: Function, intoSpace: Function, atPlace: Function }} Each gives an eye's pose `{ x, y, z, yaw, pitch }`, with
 *   `changed` true when it is not the one asked about and `flying` false when it is to be stood in on foot.
 *   - `facing(space, marker, current, { flying, allowFlyFallback })`: the pose `current` turned to `marker`. A marker
 *     under a roof that no flyer comes beneath is met on foot, by one who flies too.
 *   - `intoSpace(space)`: a flyable space's own way in, turned to its nearest marker (`marker`), or null when it has none.
 *   - `atPlace(space, place, stand, { flying, allowFlyFallback, height })`: the visitor of `place` (`{ x, z }`) set down at `stand` (`{ x, z,
 *     yaw, pitch, up }`, `up` more metres over the floor for a flyer), turned to the marker the place claims, or null. A place `height` metres
 *     high claims those on its own level first, from its foot to its top; one on a roof far over it only for a flyer.
 */
export function createMarkerArrival({ markersOf, eye, arrivalHeight, flight = {}, collide, blockedEye = null, sightBlocked = null }) {
  function nearest(space, x, z, within = Infinity, level = null) {
    let best = null;
    for (const marker of markersOf(space)) {
      if (level && (marker.y < level.from || marker.y > level.to)) continue;
      const dist = Math.hypot(marker.x - x, marker.z - z);
      if (dist <= (best?.dist ?? within)) best = { ...marker, dist };
    }
    return best;
  }
  function facing(space, marker, current, { flying = true, allowFlyFallback = false } = {}) {
    const afoot = flying && underRoof(space, marker);
    return arriveFacingMarker({
      marker,
      current: afoot ? { ...current, y: space.ground(current.x, current.z) + eye } : current,
      flying: flying && !afoot,
      allowFlyFallback: allowFlyFallback || afoot,
      ground: (x, z) => space.ground(x, z),
      floor: (x, z) => (space.flight?.ground ? space.flight.ground(x, z) : space.ground(x, z)),
      waterLevel: Number.isFinite(space.waterLevel) ? space.waterLevel : -Infinity,
      ceiling: (x, z, floorEye) => resolveFlightCeiling(space, floorEye, eye, x, z, flight),
      inBounds: (x, z, useFly) => inBounds(space, x, z, useFly),
      blocked: space.grid ? (x, z, r) => collide(space.grid, x, z, r) : null,
      blockedEye: blockedEye ? (x, y, z) => blockedEye(space, x, y, z) : null,
      sightBlocked: sightBlocked ? (p, at) => sightBlocked(space, p, at) : null,
      tuning: { eye },
    });
  }
  function intoSpace(space) {
    const spawn = space?.flyable && space.spawn,
      marker = spawn && nearest(space, spawn.x, spawn.z);
    if (!marker) return null;
    const { x, z, yaw = 0, pitch = LOOK, up = 0 } = spawn,
      floorEye = floorAt(space, x, z, true) + eye,
      ceiling = resolveFlightCeiling(space, floorEye, eye, x, z, flight),
      y = (spawn.onGround ? space.ground(x, z) + eye : Math.min(floorEye + arrivalHeight, ceiling)) + up;
    return { marker, ...facing(space, marker, { x, y, z, yaw, pitch }) };
  }
  function atPlace(space, place, stand, { flying = true, allowFlyFallback = false, height = 0 } = {}) {
    const { x, z, yaw, pitch = LOOK, up = 0 } = stand,
      foot = space.ground(place.x, place.z),
      level = { from: foot - LEVEL, to: foot + height + LEVEL },
      claim = on => nearest(space, place.x, place.z, PLACE_RANGE, on) ?? nearest(space, x, z, STAND_RANGE, on),
      marker = claim(level) ?? (flying ? claim(null) : null);
    if (!marker) return null;
    const y = flying ? floorAt(space, x, z, true) + eye + arrivalHeight + up : space.ground(x, z) + eye;
    return { marker, ...facing(space, marker, { x, y, z, yaw, pitch }, { flying, allowFlyFallback }) };
  }
  return { facing, intoSpace, atPlace };
}
