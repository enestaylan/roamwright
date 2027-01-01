/**
 * Where a visitor is set down at a place of a world, just over the ground and with the place before them: some metres out from the main door of a
 * house one walks into, else beside the place where nothing stands about them and nothing hides it. The same place gives the same stand
 * each time, so that its address opens on the same sight. Worker-safe.
 *
 * ```js
 * const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
 * const standAt = createPlaceStands({ spaces, towards: { x: 0, z: 0 } });
 * standAt({ name: 'The old mill', x: 40, z: 0, reach: 8 }); // { eye: [26, 1.8, 0], look: [40, 2.4, 0] }
 * ```
 *
 * @level world
 * @need a spot before each place of a world from which a visitor sees it, clear of walls and trees
 * @module
 */
import { nearestOnLine } from '../../math/plane/along-line.js';
import { spaceFlightExtent } from '../solids/spaces.js';

/** Metres, unless it says otherwise. */
export const PLACE_STAND = Object.freeze({
  eye: 1.8, // over the ground: on the wing, a hand's breadth over where a walker's eyes are
  room: 1.1, // about the eye, free of whatever is solid
  crowns: 2.6, // and of the trees
  beside: [6, 9, 13, 4, 18, 26, 2], // past what the place reaches, the best first
  before: [11, 8, 14, 6, 4.5, 3], // before a door
  roof: 4, // over the ground there: a porch or a canopy as high as this one may stand under
  sill: 1.2, // and before it what may be of the door itself, besides half its width: leaves that stand open, a drum that turns, a step
  within: 12, // from the middle of a quarter or a square, which one stands in
  turns: 24, // directions looked in all round
  aside: [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95], // radians off the way straight out of a door
  along: 26, // of a street, that one looks down
  looks: 2.4, // over the ground of the place
  bounds: 3, // inside the edge of what can be flown in
});

const STEP = 0.7, // metres between two looks along the way to the place
  STANDS_IN = new Set(['district', 'region']);

/**
 * Makes what finds them.
 *
 * @param {object} options
 * @param {object} options.spaces A `createSpaces`: its ground, its solids and what is raised over the ground.
 * @param {{ x: number, z: number }} [options.towards] The side from which a place without a door is seen, if it can be: that of where the world opens.
 * @param {(place: object) => ({ x: number, y: number, z: number, nx: number, nz: number, wide?: number } | null)} [options.doorOf] The main door of the house a place is: the
 *   middle of its sill, the way out of it and how `wide` it is.
 * @param {(x: number, z: number, room: number, gone: number) => boolean} [options.isFree] Whether nothing stands within `room` metres of a point that is no solid of the
 *   `spaces`: a tree. `gone` is the horizontal distance in metres along the view, zero at the eye.
 * @param {Partial<typeof PLACE_STAND>} [options.tuning]
 * @returns {(place: { x: number, z: number, kind?: string, reach?: number, line?: number[][] }) => ({ eye: number[], look: number[] } | null)} Finds a place's: `[x, y, z]`, `y` the
 *   height itself; null where there is no room anywhere about it.
 */
export function createPlaceStands({ spaces, towards = { x: 0, z: 0 }, doorOf = () => null, isFree = () => true, tuning = {} }) {
  const t = { ...PLACE_STAND, ...tuning },
    groundAt = (x, z) => spaces.space.ground(x, z);

  // `under`: the height over the ground up to which there may be no roof over one.
  function hasRoom(x, z, under = Infinity) {
    const extent = spaceFlightExtent(spaces.space),
      foot = groundAt(x, z);
    return (
      Math.abs(x - extent.cx) < extent.bx - t.bounds &&
      Math.abs(z - extent.cz) < extent.bz - t.bounds &&
      spaces.overhead.ground(x, z, foot + under) < foot + t.eye / 2 && // under no roof, and in no house
      spaces.solids.distance(x, foot + t.eye, z, t.room) >= t.room &&
      !spaces.collide(x, z, t.room / 2) &&
      isFree(x, z, t.crowns, 0)
    );
  }
  // Whether nothing stands between the eye and the place, but for its last `own` metres, which are the place itself.
  function isSeen(eye, look, own) {
    const [dx, dy, dz] = look.map((to, axis) => to - eye[axis]),
      far = Math.hypot(dx, dz);
    for (let gone = STEP; gone < far - own; gone += STEP) {
      const share = gone / far,
        [x, y, z] = [eye[0] + dx * share, eye[1] + dy * share, eye[2] + dz * share];
      if (groundAt(x, z) > y - 0.2 || spaces.solids.distance(x, y, z, STEP / 2) < STEP / 2 || !isFree(x, z, STEP, gone)) return false;
    }
    return true;
  }
  function firstOf(middle, look, ways, own, under) {
    for (const [angle, far] of ways) {
      const x = middle.x + Math.sin(angle) * far,
        z = middle.z + Math.cos(angle) * far;
      if (!hasRoom(x, z, under)) continue;
      const eye = [x, groundAt(x, z) + t.eye, z];
      if (isSeen(eye, look, own)) return { eye, look };
    }
    return null;
  }
  function beforeDoor(door) {
    const out = Math.atan2(door.nx, door.nz),
      ways = t.before.flatMap(far => t.aside.map(turn => [out + turn, far]));
    return firstOf(door, [door.x, door.y + t.looks, door.z], ways, (door.wide ?? 1) / 2 + t.sill, t.roof);
  }
  function beside(place) {
    const { x, z, kind, reach = 0 } = place,
      isStoodIn = STANDS_IN.has(kind),
      first = Math.hypot(towards.x - x, towards.z - z) > 1 ? Math.atan2(towards.x - x, towards.z - z) : 0,
      // to one side and the other in turn, ever farther from the first
      turns = Array.from({ length: t.turns }, (_, i) => first + (((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / t.turns) * Math.PI * 2),
      fars = isStoodIn ? [t.within, t.within * 0.7, t.within * 1.5, t.within * 0.4] : t.beside.map(far => reach + far);
    return firstOf(
      place,
      [x, groundAt(x, z) + t.looks, z],
      fars.flatMap(far => turns.map(turn => [turn, far])),
      isStoodIn ? 1 : reach,
    );
  }
  // In the middle of a street, as near to its half as there is room, and down it.
  function inStreet({ line, x, z }) {
    const {
        aside: [ax, az],
        ...half
      } = nearestOnLine(line, x, z),
      ways = [0, 4, -4, 8, -8, 13, -13].flatMap(on => [1, -1].map(turn => [on, turn]));
    for (const [on, turn] of ways) {
      const at = nearestOnLine(line, half.x + az * on, half.z - ax * on),
        ahead = [at.x + az * turn * t.along, at.z - ax * turn * t.along];
      if (!hasRoom(at.x, at.z)) continue;
      const eye = [at.x, groundAt(at.x, at.z) + t.eye, at.z],
        look = [ahead[0], groundAt(...ahead) + t.looks, ahead[1]];
      if (isSeen(eye, look, t.along / 2)) return { eye, look };
    }
    return null;
  }
  return function standAt(place) {
    if (place.line) return inStreet(place);
    const door = doorOf(place);
    return (door && beforeDoor(door)) || beside(place);
  };
}
