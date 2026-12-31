/**
 * A round hand rail with what bears it, along any line: on brackets let into the wall or the cheek beside it, or on posts that stand on the steps. Its ends are bent home, to the wall or down to the
 * ground, so that no sleeve is caught. What stops a walker at one on posts is told with it. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layHandRail } from 'roamwright/geometry/premises/hand-rail.js';
 *
 * const faces = new CityFaces();
 * layHandRail(faces, { line: [[0, 0.9, 0], [4, 2.9, 0]], wall: [0, 0, 1] }); // up a wall that stands behind it, towards +z
 * layHandRail(faces, { line: [[0, 0.9, 3], [4, 2.9, 3], [5, 2.9, 3]], high: 0.9, colour: 0x50565a }); // on posts in the open
 * ```
 *
 * @level part
 * @need a hand rail on brackets along a wall, a rail on posts up a flight of steps, beside a ramp or along a landing
 * @module
 */
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { layTube, roundLine } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';

/** A rail that does not say, metres; its steel sRGB. */
export const HAND_RAIL = Object.freeze({ thick: 0.045, every: 1.25, off: 0.075, high: 0.9, colour: 0xa3a7a9, wear: 0.3, post: 0.036 });

const PLACE = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 },
  FROM_END = 0.28, // metres from an end to the first that bears it
  ELBOW = 0.06,
  BARS = 0.04; // metres to each side of a rail on posts that it bars

const mix = (a, b, share) => a.map((value, i) => value + (b[i] - value) * share);

// Places along a line of the plan, evenly between two set in from its ends.
function placesOn(line, every) {
  const legs = line.slice(1).map((to, i) => Math.hypot(...to.map((value, k) => value - line[i][k]))),
    long = legs.reduce((sum, leg) => sum + leg, 0),
    set = Math.min(FROM_END, long / 4),
    many = Math.max(1, Math.round((long - 2 * set) / every));
  return Array.from({ length: many + 1 }, (_, k) => {
    let along = set + ((long - 2 * set) * k) / many,
      i = 0;
    while (i + 1 < legs.length && along > legs[i]) along -= legs[i++];
    return mix(line[i], line[i + 1], Math.min(1, along / legs[i]));
  });
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is laid into, in the frame of the plan.
 * @param {object} o
 * @param {number[][]} o.line `[x, y, z]` of the middle of the hand, two points or more. Beside a wall it stands `off` from it.
 * @param {number[] | ((point: number[]) => number[]) | null} [o.wall=null] `[x, 0, z]`, of length one: which way the wall lies that bears it, for a wall that bends by the place on the line. With none it stands on posts.
 * @param {number} [o.off=0.075] Metres from the hand's middle to that wall.
 * @param {number} [o.high=0.9] Metres from the hand down to the steps, for its posts. @param {number} [o.every=1.25] Metres between two brackets or posts, about.
 * @param {number} [o.thick=0.045] The hand's thickness, metres. @param {number} [o.post=0.036] A post's.
 * @param {number} [o.colour=0xa3a7a9] Its steel, sRGB. @param {number} [o.wear=0.3] How dull, 0 to 1.
 * @param {(x: number, z: number) => number} [o.floorAt] The ground under a post, metres; `high` under the hand unless told.
 * @returns {{ hand: number[][], bears: number[][], solids: { points: number[][], y0: number, y1: number, floor: boolean }[] }} The hand's line with its bent ends, where it is borne, and what of it
 *   bars the way, for `createPrismField`: nothing where a wall bears it.
 */
export function layHandRail(
  faces,
  {
    line,
    wall = null,
    off = HAND_RAIL.off,
    high = HAND_RAIL.high,
    every = HAND_RAIL.every,
    thick = HAND_RAIL.thick,
    post = HAND_RAIL.post,
    colour = HAND_RAIL.colour,
    wear = HAND_RAIL.wear,
    floorAt = null,
  },
) {
  const bears = placesOn(line, every),
    wallAt = typeof wall === 'function' ? wall : () => wall,
    towards = ([x, y, z], [wx, , wz]) => [x + wx * off, y, z + wz * off],
    home = point => (wall ? towards(point, wallAt(point)) : [point[0], point[1] - 0.14, point[2]]),
    hand = roundLine([home(line[0]), ...line, home(line.at(-1))], ELBOW, 0.4),
    solids = [];
  faces.place(PLACE, OPEN_SKY);
  faces.use(SURFACE.metal, C(colour), wear);
  layTube(faces, hand, thick / 2, { sides: 8 });
  if (wall) {
    for (const [x, y, z] of bears) {
      const [wx, , wz] = wallAt([x, y, z]),
        at = (out, up) => [x + wx * off * out, y + up, z + wz * off * out];
      layTube(faces, [at(0, -thick * 0.4), at(0.15, -0.055), at(1, -0.07)], 0.008, { sides: 5, closed: false });
    }
    return { hand, bears, solids };
  }
  for (const [x, y, z] of bears) layTube(faces, [[x, floorAt ? floorAt(x, z) : y - high, z], [x, y - thick * 0.3, z]], post / 2, { sides: 7, closed: false }); // prettier-ignore
  line.slice(1).forEach(([x1, y1, z1], i) => {
    const [x0, y0, z0] = line[i],
      long = Math.hypot(x1 - x0, z1 - z0);
    if (long < 0.05) return;
    const [ox, oz] = [(-(z1 - z0) / long) * BARS, ((x1 - x0) / long) * BARS];
    solids.push({ points: [[x0 - ox, z0 - oz], [x0 + ox, z0 + oz], [x1 + ox, z1 + oz], [x1 - ox, z1 - oz]], y0: Math.min(y0, y1) - high, y1: Math.max(y0, y1), floor: false }); // prettier-ignore
  });
  return { hand, bears, solids };
}
