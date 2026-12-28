/**
 * Streets, lanes and squares as they are paved: a carriageway laid along every bend, gutters at its sides or down its middle, kerbs and pavements beside
 * it, stairs where a street climbs in steps, and bands of another stone that ring a square's middle and run out from it. Rows for `layGround`. Worker-safe.
 *
 * ```js
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 * import { pavedSquare, pavedWays } from 'roamwright/geometry/ground/paved-ways.js';
 *
 * const heightAt = (x, z) => z * 0.06,
 *   { areas, flights } = pavedWays({
 *     heightAt,
 *     ways: [
 *       { line: [[0, -60], [0, -14]], width: 7, make: 'street' },
 *       { line: [[14, 4], [40, 12], [46, 40]], width: 3, make: 'lane' }, // setts in arcs, a gutter down its middle
 *       { line: [[-14, 4], [-40, 9]], width: 2.4, make: 'steps' },
 *     ],
 *   }),
 *   square = pavedSquare({ points: [[-14, -14], [-14, 14], [14, 14], [14, -14]], middle: [0, 0], rings: [5, 10], rays: 8 });
 * layGround({ heightAt, rect: { x0: -64, z0: -64, x1: 64, z1: 64 }, areas: [...square, ...areas], flights });
 * ```
 *
 * @level place
 * @need streets with kerbs, gutters and pavements, sett lanes, stepped lanes and a banded square laid along their lines
 * @module
 */
import { clipTo, convexParts } from '../../math/plane/polygon-cut.js';
import { flightsAlong } from './outdoor-flight.js';

const STONE = 0x8f8c86;
// what a square is paved with where it says nothing else
const SQUARE_STONES = {
  field: { surface: 'flags', colour: 0x85827c, seed: 2 },
  bands: { surface: 'setts', colour: 0x8a5646, seed: 3 },
};

/** How a way is made, by name; whatever a way says of itself goes before these. */
export const WAY_MAKES = Object.freeze({
  // small cubes in arcs, no pavement, the water runs down the middle
  lane: { surface: 'setts', colour: 0x6f6d6a, seed: 2, gutter: { width: 0.34, at: 'middle' } },
  // slabs from house to house
  alley: {
    surface: 'flags',
    colour: 0x8a867e,
    seed: 1,
    gutter: { width: 0.24, at: 'middle', surface: 'setts', seed: 3, colour: 0x66635f },
  },
  // setts in rows between two pavements
  street: { surface: 'setts', colour: 0x6b6967, seed: 1, gutter: { width: 0.4, at: 'sides' }, pavement: { share: 0.2 } },
  road: { surface: 'asphalt', colour: 0x4a4a4c, seed: 2, gutter: { width: 0.3, at: 'sides' }, pavement: { share: 0.22, surface: 'flags' } },
  path: { surface: 'gravel', colour: 0xa3967c, edge: { width: 0.12, rise: 0.05 } },
  steps: { surface: 'granite', colour: 0x9b978f, together: 10, cheeks: { width: 0.25, rise: 0.12 } },
});

/** What lies beside a carriageway, unless a way says otherwise: metres, and how much of the way's width each pavement takes. */
export const WAY_PARTS = Object.freeze({
  gutter: Object.freeze({ width: 0.35, at: 'sides', surface: 'granite', colour: STONE, wear: 0.6 }),
  pavement: Object.freeze({ share: 0.2, least: 0.9, most: 5, rise: 0.12, surface: 'flags', colour: 0x8c8880, seed: 1 }),
  kerb: Object.freeze({ width: 0.15, surface: 'granite', colour: 0xa19d95, wear: 0.4 }),
});

// The points of a line no farther apart than this, each with the land's height: a stair follows the hill, not the chord over it.
function overLand(line, heightAt, apart = 9) {
  const points = [];
  line.forEach(([x, z], i) => {
    if (i) {
      const [x0, z0] = line[i - 1],
        many = Math.ceil(Math.hypot(x - x0, z - z0) / apart);
      for (let k = 1; k < many; k++) points.push([x0 + ((x - x0) * k) / many, z0 + ((z - z0) * k) / many]);
    }
    points.push([x, z]);
  });
  return points.map(([x, z]) => [x, heightAt(x, z), z]);
}

/**
 * Ways, paved. All pavements come first in the list, then gutters, then carriageways, so that where two streets meet the one opens into the other.
 *
 * @param {object} o
 * @param {object[]} o.ways Each has `line` (`[[x, z], ...]`), `width` over all in metres, `make`, a name of {@link WAY_MAKES}, `street` unless given, and
 *   anything of that make changed: `surface`, `colour`, `seed`, `wear`, `gutter`, `pavement`, `kerb` (rows of {@link WAY_PARTS}, or null for none); one of `steps`
 *   takes what `flightsAlong` does.
 * @param {(x: number, z: number) => number} [o.heightAt] The land, which stairs climb; needed only for them.
 * @returns {{ areas: object[], flights: object[] }} As `layGround` takes them.
 */
export function pavedWays({ ways, heightAt = () => 0 }) {
  const [pavements, gutters, roads, middles, flights] = [[], [], [], [], []];
  for (const { line, width, make = 'street', name: _name, ...own } of ways) {
    if (!WAY_MAKES[make]) throw new RangeError(`A way is made as ${Object.keys(WAY_MAKES).join(', ')}, not as "${make}"`);
    const { gutter: channel, pavement: beside, kerb, edge, rise = 0, ...laid } = { ...WAY_MAKES[make], ...own },
      base = { line, group: 'way', follows: true };
    if (make === 'steps') {
      const { together, riser, tread, ...rest } = laid,
        climbs = flightsAlong(overLand(line, heightAt), { ...rest, width, together, ...(riser && { riser }), ...(tread && { tread }) });
      // what is too even for a step is paved like the rest
      roads.push({ ...base, width, surface: 'flags', colour: laid.colour, rise });
      flights.push(...climbs);
      continue;
    }
    const gutter = channel && { ...WAY_PARTS.gutter, ...channel },
      pavement = beside && { ...WAY_PARTS.pavement, ...beside };
    let inner = width;
    if (pavement) {
      const { share, least, most, rise: high, ...stone } = pavement,
        wide = Math.min(most, Math.max(least, width * share));
      if (width - 2 * wide > least) {
        inner = width - 2 * wide;
        pavements.push({ ...base, ...stone, width, rise: rise + high, group: 'pavement' });
      }
    }
    const isBeside = gutter?.at === 'sides',
      rim = edge ?? (inner < width && kerb !== null ? { ...WAY_PARTS.kerb, ...kerb, rise: 0 } : undefined),
      stone = gutter && { surface: gutter.surface, colour: gutter.colour, wear: gutter.wear, ...(gutter.seed && { seed: gutter.seed }) };
    if (isBeside) gutters.push({ ...base, ...stone, width: inner, rise, ...(rim && { edge: rim }) });
    roads.push({ ...base, ...laid, width: isBeside ? inner - 2 * gutter.width : inner, rise, ...(!isBeside && rim && { edge: rim }) });
    if (gutter && !isBeside) middles.push({ ...base, ...stone, width: gutter.width, rise });
  }
  return { areas: [...pavements, ...gutters, ...roads, ...middles], flights };
}

const ARC = 0.7; // metres of a ring that are one straight piece, about

const ringOutline = ([x, z], radius) => {
  const count = Math.max(12, Math.round((2 * Math.PI * radius) / ARC));
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  });
};

/**
 * A square, paved in one stone and cut by bands of another.
 *
 * @param {object} o
 * @param {number[][]} o.points Its outline.
 * @param {number[]} [o.middle] `[x, z]`, what the bands ring and run out from: a fountain, a tower. The middle of its points unless given.
 * @param {number[]} [o.rings=[]] How far from it each ring's middle lies, metres. @param {number | number[]} [o.rays=0] How many bands run out, or their bearings
 *   in radians from east towards south. @param {number} [o.raysFrom] Where they begin, metres; at the first ring unless given.
 * @param {number} [o.band=1.2] How broad a band is. @param {object} [o.field] The stone between: `surface`, `colour`, `seed`, `turn`, `wear`.
 * @param {object} [o.stone] The bands' stone, in the same fields. @param {number} [o.rise=0] How much higher than the land it lies.
 * @param {object} [o.edge] The stone along its outline, as in an area of `layGround`.
 * @returns {object[]} Areas for `layGround`, the field first.
 */
export function pavedSquare({ points, middle, rings = [], rays = 0, raysFrom, band = 1.2, field, stone, rise = 0, edge }) {
  const at = middle ?? [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length),
    group = 'square',
    ground = { ...SQUARE_STONES.field, ...field, rise, group },
    bands = { ...SQUARE_STONES.bands, ...stone, rise, group },
    parts = convexParts(points),
    reach = Math.max(...points.map(([x, z]) => Math.hypot(x - at[0], z - at[1]))) + band,
    begin = raysFrom ?? rings[0] ?? 0,
    bearings = Array.isArray(rays) ? rays : Array.from({ length: rays }, (_, i) => (i / rays) * 2 * Math.PI),
    areas = [{ points, ...ground, ...(edge && { edge }) }],
    within = (outline, row) => {
      for (const part of parts) {
        const left = clipTo(outline, part);
        if (left.length > 2) areas.push({ points: left, ...row });
      }
    };
  for (const bearing of bearings) {
    const [ax, az] = [Math.cos(bearing), Math.sin(bearing)],
      corner = (far, side) => [at[0] + ax * far - (az * side * band) / 2, at[1] + az * far + (ax * side * band) / 2];
    within([corner(begin, -1), corner(reach, -1), corner(reach, 1), corner(begin, 1)], { ...bands, turn: bearing - Math.PI / 2 });
  }
  for (const radius of rings) {
    const [outer, inner] = [ringOutline(at, radius + band / 2), ringOutline(at, Math.max(0.05, radius - band / 2))],
      row = { ...bands, about: [...at, radius] };
    // quarter by quarter, for a ring is not one outline
    for (let k = 0; k < 4; k++) {
      const cut = ring => ring.slice(Math.round((ring.length * k) / 4), Math.round((ring.length * (k + 1)) / 4) + 1),
        piece = [...cut([...outer, outer[0]]), ...cut([...inner, inner[0]]).reverse()];
      for (const part of convexParts(piece)) within(part, row);
    }
  }
  return areas;
}
