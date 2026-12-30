/**
 * The land round the coffee house and where it joins the rest of the map, all in this one file: the plot worked level, its paving, gravel and grass, the
 * estate's drive with its bays, the lane behind, the trees. What the map has of these ways is left out by `WAYS_HERE` (`MADE`, `../outskirts.js`); the
 * avenue is another's, and the drive ends at its kerb. Read off the satellite's picture and the photographs.
 * @module
 */
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { wanderedRing } from 'roamwright/math/plane/drawn-edges.js';
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import { DRIVE, DRIVE_ON, GREENS, LANE, LINK, PLOT, TREES, TURFS } from '../data/coffee-house.js';
import { groundOf } from './place.js';

const { LEVEL } = groundOf,
  KERB = 0.13,
  KERBSTONE = { width: 0.16, surface: 'granite', colour: 0x9b978f, wear: 0.45 },
  // grey blocks laid in zigzag, driven over for thirty years
  COBBLES = { surface: 'setts', colour: 0x8d8b86, seed: 3, wear: 0.6, group: 'estate', rise: -KERB, edge: KERBSTONE },
  ways = [
    { line: DRIVE, width: 8.4 },
    { line: DRIVE_ON, width: 6.4 },
    { line: LINK, width: 6 },
    { line: LANE, width: 6.4 },
  ];

/** The numbers of the map's ways that are laid here. */
export const WAYS_HERE = [28229252, 308891198];

const PAVING = { surface: 'flags', colour: 0xa9a59c, seed: 3, wear: 0.5, edge: { width: 0.1, colour: 0x8d8981 } },
  GRAVEL = { surface: 'gravel', colour: 0xd6d2c8, wear: 0.3 },
  TURF = { surface: 'grass', colour: 0x6b7650, wear: 0.6, seed: 6 },
  NEEDLES = { surface: 'grass', colour: 0x6d6a45, wear: 0.62, seed: 5 };

const BANK = {
  surface: 'soil',
  colour: 0x6b5b47,
  wear: 0.5,
  seed: 4,
  edge: { width: 0.24, surface: 'stone', colour: 0x9d9382, wear: 0.6 },
};

const soft = outline => softCorners(outline, 1.6);

// Turf with an edge that wanders, soft all round.
const turf = ([x, z, wide, deep, turn], seed) =>
  softCorners(
    wanderedRing({ x, y: z, rx: wide / 2, ry: deep / 2, turn, seed: seed + 1, points: 13, least: 0.76, wander: 0.42 }).toReversed(),
    0.7,
  );

// Bays along a line: every `each` metres between two `x` of it, `out` metres to its right, a car's nose `turned` from the way it runs.
const baysAlong = (line, { from, to, each, out, turned }) =>
  placesAlong(line.map(([x, , z]) => [x, z]), () => each) // prettier-ignore
    .filter(({ x }) => x <= from && x >= to)
    .map(({ x, z, yaw }) => ({ x: x - Math.cos(yaw) * out, z: z + Math.sin(yaw) * out, yaw: yaw + Math.PI + turned }));

const ON_DRIVE = baysAlong(DRIVE, { from: -9, to: -33, each: 2.6, out: 6.6, turned: Math.PI / 2 }), // nose in on its far side
  ON_LANE = baysAlong(LANE, { from: 9, to: -9, each: 5.7, out: 2.2, turned: 0 }); // one behind another before the back garden

// The blocks a car stands on.
function bay({ x, z, yaw }) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    corner = (u, v) => [x + sin * v + cos * u, z + cos * v - sin * u];
  return [corner(-1.28, -2.6), corner(-1.28, 2.5), corner(1.28, 2.5), corner(1.28, -2.6)];
}

/**
 * The land of it, where it stands.
 *
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number }} [where] A place of the house's own frame on the map, and the height of its floor, metres; as `./place.js` has them.
 * @returns {{ areas: object[], grades: object[], bays: { x: number, z: number, yaw: number }[], trees: { kind: string, x: number, z: number, size: number }[], greens: object[] }} The `areas` for `round.ways` of a
 *   laid land, the later over the earlier; the `grades` it is worked to; `plot`, the outline of all that is its own; where cars stand, and every tree, by a kind of `../planting.js`; the hedges and shrubs as `greens`, rows of `plantOut`.
 */
export function groundsAt({ onMap, FLOOR } = groundOf) {
  const flat = line => line.map(([x, , z]) => onMap(x, z)),
    put = points => points.map(([x, z]) => onMap(x, z)),
    area = (points, look) => ({ ...look, points: put(points) });
  const areas = [
    area([[-30, -12], [-34, 6], [-20, 14], [-8, 17.5], [2, 18], [13, 21], [22, 24], [29, 4], [20, -23], [4, -17.6], [-10, -11.4]], NEEDLES), // prettier-ignore
    // before the ramp and beside it, up to the drive
    area([[3.2, -18.7], [4.9, -16.9], [5.3, -14.2], [4.9, -12.2], [10.6, -10], [12.2, -15.4], [13.2, -20.6]], PAVING), // prettier-ignore
    // a walk along the drive before it
    area([[5, -18.6], [5, -16.6], [2.3, -16.3], [-1, -14.8], [-4.4, -11.2], [-6.5, -7.5], [-8.9, -6.6], [-8.2, -9], [-5.4, -13.2], [-1.8, -16.6], [2.2, -18.3]], PAVING), // prettier-ignore
    // the bank to the right of the steps, held by stones
    area(softCorners([[4.8, -16.3], [4.9, -13], [3.6, -12.4], [0.6, -12.2], [-3.4, -10.4], [-4, -11.4], [-0.9, -14.6], [2.2, -16.1]], 0.9), BANK), // prettier-ignore
    // the garden in front, under the parasols, and the one behind: white pebbles with turf grown into them
    area(soft([[10.9, -14.6], [10.4, -10.6], [10.6, -2.4], [12.2, 1.4], [16.6, 1.8], [18.7, -1.6], [19, -8], [18, -14], [14.4, -16.4]]), GRAVEL), // prettier-ignore
    area(soft([[-5.6, 8.4], [-5.8, 13], [-5, 16], [1.6, 16.8], [8.2, 16.2], [11.2, 12], [10.4, 8], [6.2, 5.4], [0.4, 8.6]]), GRAVEL), // prettier-ignore
    ...TURFS.map((row, i) => area(turf(row, i), TURF)),
    // the slabs at the foot of its steps
    area([[6.3, 4.4], [10.1, 6.1], [9.05, 8.5], [5.2, 6.8]], PAVING), // prettier-ignore
    // the yard by the staff's door
    area([[-9.3, -6], [-9.2, -1], [-7.9, -1], [-6, -5.9], [-6.6, -7.4]], { ...PAVING, surface: 'concrete', colour: 0x8f8c86, seed: 1 }), // prettier-ignore
    ...ways.toReversed().map(({ line, width }) => ({ ...COBBLES, line: flat(line), width })),
    // the raised way over the drive, yellow
    area([[-3.4, -25.2], [-1.7, -16.7], [0.9, -17.8], [-0.8, -26]], { ...COBBLES, colour: 0xc9a23c, rise: -KERB + 0.07, edge: false }), // prettier-ignore
    ...ON_DRIVE.map(own => area(bay(own), { ...COBBLES, colour: 0x86847f, edge: false })),
  ];
  const grades = [
    ...ways.map(({ line, width }) => ({
      ...{ width: width + 1.2, blend: 6, bank: 2, first: true },
      line: line.map(([x, y, z]) => {
        const [px, pz] = onMap(x, z);
        return [px, FLOOR + y, pz];
      }),
    })),
    { points: put(PLOT), y: FLOOR + LEVEL, blend: 6 },
  ];
  const standing = ({ x, z, ...own }) => {
    const [px, pz] = onMap(x, z);
    return { ...own, x: px, z: pz };
  };
  return {
    ...{ areas, grades, plot: put(PLOT), bays: [...ON_DRIVE, ...ON_LANE].map(standing) },
    greens: GREENS.map(({ hedge, places, ...own }) =>
      hedge ? { ...own, hedge: put(hedge) } : { ...own, places: places.map(([x, z, ...size]) => [...onMap(x, z), ...size]) },
    ),
    trees: TREES.flatMap(([kind, size, spots]) =>
      spots.map(([x, z], i) => standing({ kind, x, z, size: size * (0.88 + 0.24 * ((i * 0.618) % 1)) })),
    ),
  };
}

/** One survey for the campus terrain, trees, garden and parking. */
export const coffeeGrounds = groundsAt();
