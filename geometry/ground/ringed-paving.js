/**
 * A place laid out from one point, as the squares of new campuses are: in its middle an eye between two arcs, with thin courses that run from corner to corner of it, and round that bands of a
 * paler stone, ring after ring, over whatever ways and lawns lie there. All of it as rows of `areas` (`layGround`). Worker-safe.
 *
 * ```js
 * import { eyeOutline, eyeCourses, ringBands } from 'roamwright/geometry/ground/ringed-paving.js';
 *
 * const hull = [[-42, -36], [42, -36], [42, 36], [-42, 36]];
 * const eye = { from: [-18, 0], to: [18, 0], left: 8, right: 9 };
 * const areas = [
 *   { points: hull, surface: 'flags', colour: 0xaaa8a2 }, // the paving all round
 *   ...ringBands({ round: eye, every: 3.6, count: 8, width: 0.45, within: hull, colour: 0xdedad0 }),
 *   { points: eyeOutline(eye), surface: 'flags', colour: 0xd8c9b2 },
 *   ...eyeCourses(eye, { shares: [0.5], width: 0.12, colour: 0x9a8f80 }),
 * ];
 * ```
 *
 * @level part
 * @need a square with rings or arcs in its paving, an oval place, bands that run round a middle
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';

/**
 * @typedef {object} Eye
 * @property {number[]} from One corner, `[x, z]` metres. @property {number[]} to The other.
 * @property {number} left How far it swells to the left of the way from the one to the other, metres (north, where that way goes east). @property {number} right And to the right.
 */

// The circle through both corners that swells `out` metres to one side: 1 to the right, -1 to the left.
function circleOf({ from: [ax, az], to: [bx, bz] }, out, side) {
  const long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    radius = (long * long) / 8 / out + out / 2,
    back = (out - radius) * side; // from the middle of the chord to the circle's own
  return { at: [(ax + bx) / 2 - uz * back, (az + bz) / 2 + ux * back], radius };
}

// Points along the arc from the first corner to the second.
function arcOf(eye, out, side, spacing) {
  const {
      at: [x0, z0],
      radius,
    } = circleOf(eye, out, side),
    turnOf = ([x, z]) => Math.atan2(z - z0, x - x0),
    first = turnOf(eye.from);
  let sweep = turnOf(eye.to) - first;
  // to the right of its way an arc turns against the clock of x and z, to the left with it
  if (side > 0) while (sweep > 0) sweep -= 2 * Math.PI;
  else while (sweep < 0) sweep += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil((Math.abs(sweep) * radius) / spacing));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const turn = first + (sweep * i) / steps;
    return [x0 + Math.cos(turn) * radius, z0 + Math.sin(turn) * radius];
  });
}

/**
 * The outline of an eye.
 *
 * @param {Eye} eye @param {number} [spacing=1] Metres between two points, about.
 * @returns {number[][]} `[x, z]` points, the last joined to the first.
 */
export const eyeOutline = (eye, spacing = 1) => [
  ...arcOf(eye, eye.left, -1, spacing),
  ...arcOf(eye, eye.right, 1, spacing).reverse().slice(1, -1),
];

/**
 * Courses within it, each from corner to corner.
 *
 * @param {Eye} eye
 * @param {object} [look] Their `width`, `surface`, `colour` and whatever else a row of `areas` says.
 * @param {number[]} [look.shares=[0.5]] How far out each lies on both sides, as shares of how far the eye swells.
 * @param {boolean} [look.both=true] Whether each lies on both sides; else those under 0 on the left, those over 0 on the right.
 * @returns {object[]} Rows of `areas`.
 */
export const eyeCourses = (eye, { shares = [0.5], both = true, width = 0.12, surface = 'granite', colour = 0x9a958c, ...look } = {}) =>
  shares.flatMap(share =>
    (both ? [-1, 1] : [Math.sign(share)]).map(side => ({
      ...{ width, surface, colour, ...look },
      line: arcOf(eye, (side < 0 ? eye.left : eye.right) * Math.abs(share), side, 1),
    })),
  );

/**
 * Bands of stone in rings about one middle.
 *
 * @param {object} o
 * @param {Eye} [o.round] Round the right side of this eye, whose circle the count begins from.
 * @param {number[]} [o.at] Without an eye the middle itself, `[x, z]`. @param {number} [o.first=0] And the radius the count begins from, metres.
 * @param {number} [o.every=3.6] Metres from one to the next. @param {number} [o.count=6] How many. @param {number} [o.width=0.45] Metres a band is broad.
 * @param {number[][]} o.within The outline they end at.
 * @param {number} [o.spacing=1.2] Metres between two points of a band.
 * @param {string} [o.surface='granite'] @param {number} [o.colour=0xdedad0] And whatever else a row of `areas` says.
 * @returns {object[]} Rows of `areas`, one for each stretch that lies within.
 */
export function ringBands({
  round,
  at,
  first = 0,
  every = 3.6,
  count = 6,
  width = 0.45,
  within,
  spacing = 1.2,
  surface = 'granite',
  colour = 0xdedad0,
  ...look
}) {
  const { at: middle, radius } = round ? circleOf(round, round.right, 1) : { at, radius: first },
    rows = [];
  for (let k = 1; k <= count; k++) {
    const far = radius + k * every,
      steps = Math.ceil((2 * Math.PI * far) / spacing),
      placeAt = i => {
        const turn = (i / steps) * 2 * Math.PI;
        return [middle[0] + Math.cos(turn) * far, middle[1] + Math.sin(turn) * far];
      },
      points = Array.from({ length: steps }, (_, i) => placeAt(i)),
      lies = points.map(([x, z]) => insidePolygon(within, x, z)),
      outside = lies.indexOf(false);
    if (outside < 0) {
      rows.push([...points, points[0]]);
      continue;
    }
    // from a place outside once round, so that no stretch is cut in two where the count begins
    let stretch = [];
    for (let i = 1; i <= steps; i++) {
      const j = (outside + i) % steps;
      if (lies[j]) stretch.push(points[j]);
      if (!lies[j] || i === steps) {
        if (stretch.length > 1) rows.push(stretch);
        stretch = [];
      }
    }
  }
  return rows.map(line => ({ ...look, surface, colour, width, line }));
}
