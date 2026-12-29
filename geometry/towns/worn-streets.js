/**
 * The ground of a street as years of use leave it, in one call: the gutter along every kerb with its silt and scraps, lids and gratings and cellar doors in the pavements, plates and
 * paint and patches on the road, and what fell from somebody's hand. Areas for `layGround` and rows for `placeThings`; each part is one of the engine's own, by itself.
 *
 * ```js
 * import { wornStreets } from 'roamwright/geometry/towns/worn-streets.js';
 *
 * const square = [[0, 0], [40, 0], [40, 24], [0, 24]];
 * const { areas, things } = wornStreets({ pavements: [square], roads: [{ line: [[-20, -7], [60, -7]], width: 12 }], isPavement: (x, z) => x > 0 && x < 40 && z > 0 && z < 24, seed: 3 });
 * const quiet = wornStreets({ pavements: [square], every: { grating: 0, roadPlate: 0, sprayed: 0 }, litter: 30, gutter: { width: 0.7 } }); // a village: no railway under it
 * ```
 *
 * @level whole
 * @need the gutters, gratings, lids, plates and litter of a city's streets, laid by its kerbs and lanes
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { placesAlong } from '../../math/plane/along-line.js';
import { createOutlineField } from '../../math/plane/outline-field.js';
import { polygonSides } from '../../math/plane/polygon.js';
import { strewIron } from './street-iron.js';

const GUTTER = { width: 0.95, surface: 'gutter', colour: 0x5f5f60, wear: 0.9, group: 'street' },
  LITTER = 5.5, // metres of a kerb to one scatter of what people drop
  IRON_IN = 2.1, // metres of a pavement from its kerb to the line its iron lies along
  WIDE = 64, // metres a side of the squares by which a pavement is found
  SHORT = 3.5; // metres: a side of a pavement shorter than this is a corner

// The sides of a pavement on which a road runs: beside whose middle, outside, no other pavement lies.
function kerbsOf(pavements, isRoad) {
  const pavementAt = createOutlineField(pavements, { cell: WIDE });
  return pavements.flatMap(points => {
    const turned =
      points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * z, 0) > 0
        ? -1
        : 1;
    return polygonSides(points)
      .map(({ from: [x, z], way: [ux, uz], out: [ox, oz], length }) => ({ x, z, ux, uz, ox: ox * turned, oz: oz * turned, length }))
      .filter(({ x, z, ux, uz, ox, oz, length }) => {
        const [mx, mz] = [x + (ux * length) / 2 + ox * 0.6, z + (uz * length) / 2 + oz * 0.6];
        return pavementAt(mx, mz) < 0 && isRoad(mx, mz);
      });
  });
}

/**
 * @param {object} o
 * @param {number[][][]} o.pavements The outlines of what is raised over the road, `[x, z]` metres. @param {{ line: number[][], width: number }[]} [o.roads=[]] The lines of the lanes, and how broad they are.
 * @param {(x: number, z: number) => boolean} [o.isPavement] Whether something may lie at a place of the pavement: not in a house. @param {(x: number, z: number) => boolean} [o.isRoad] Whether a place is a road.
 * @param {Partial<typeof GUTTER> | null} [o.gutter={}] What runs along the kerbs: `width`, both halves of it, `colour`, `wear`; null for none.
 * @param {number} [o.litter=5.5] Metres of a kerb to one scatter of what people drop; 0 for none.
 * @param {object} [o.every] Metres from one piece of iron to the next, as `strewIron` takes them.
 * @param {number} [o.seed=0] The same seed gives the same.
 * @returns {{ areas: object[], things: object[], kerbs: number[][][] }} `areas` go before the pavements, under whose edges one half of them lies, and before what is painted on the road; `kerbs` are the sides of the pavements along which a road runs.
 */
export function wornStreets({
  pavements,
  roads = [],
  isPavement = () => true,
  isRoad = () => true,
  gutter = {},
  litter = LITTER,
  every = {},
  seed = 0,
}) {
  const random = mulberry32(seed + 9181),
    sides = kerbsOf(pavements, isRoad),
    along = (by, sidesOf = sides) =>
      sidesOf.map(({ x, z, ux, uz, ox, oz, length }) => [
        [x + ox * by, z + oz * by],
        [x + ux * length + ox * by, z + uz * length + oz * by],
      ]),
    kerbs = along(0),
    long = sides.filter(({ length }) => length > SHORT);
  const fallen = litter
    ? along(0.28, long).flatMap(line =>
        placesAlong(line, () => litter * (0.4 + 1.2 * random()), litter * random()).map(({ x, z, yaw }) => ({
          kind: 'litter',
          x,
          z,
          yaw: yaw - Math.PI / 2,
        })),
      )
    : [];
  return {
    kerbs,
    areas: gutter ? kerbs.map(line => ({ ...GUTTER, ...gutter, line, follows: true })) : [],
    things: [...strewIron({ kerbs: along(-IRON_IN, long), roads, isPavement, isRoad, every, seed }), ...fallen],
  };
}
