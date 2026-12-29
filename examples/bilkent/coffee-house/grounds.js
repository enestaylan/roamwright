/**
 * The land round the coffee house and where it joins the rest of the map, all in this one file: the plot worked level, its paving, gravel and grass, the
 * estate's drive with its bays, the lane behind, the trees. What the map has of these ways is left out by `WAYS_HERE` (`MADE`, `../outskirts.js`); the
 * avenue is another's, and the drive ends at its kerb. Read off the satellite's picture and the photographs.
 * @module
 */
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import { groundOf } from './place.js';

const { LEVEL } = groundOf,
  KERB = 0.13,
  KERBSTONE = { width: 0.16, surface: 'granite', colour: 0x9b978f, wear: 0.45 },
  // grey blocks laid in zigzag, driven over for thirty years
  COBBLES = { surface: 'setts', colour: 0x8d8b86, seed: 3, wear: 0.6, group: 'estate', rise: -KERB, edge: KERBSTONE },
  // each `[x, height over the floor of the house, z]`
  drive = [[22.5, -0.1, -29], [12, -0.35, -25.3], [6, -0.55, -23.2], [-0.5, -1, -20.7], [-14, -2.1, -14], [-24, -3, -6.3], [-34, -4, 3]], // prettier-ignore
  driveOn = [[-34, -4, 3], [-60, -5.6, 30], [-111, -8.4, 85], [-135, -9.2, 114]], // prettier-ignore
  link = [[-33, -3.95, 3.5], [-26, -3.2, 11.5], [-17, -2, 17.5], [-9, -1.1, 21]], // prettier-ignore
  behind = [[-111, -8.4, 85], [-84, -6.1, 66], [-40, -3.4, 41], [-12, -1.2, 25], [0, -0.35, 22.4], [11.7, 0.35, 26], [21, 1, 28.5]], // prettier-ignore
  ways = [
    { line: drive, width: 8.4 },
    { line: driveOn, width: 6.4 },
    { line: link, width: 6 },
    { line: behind, width: 6.4 },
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

// Turf that has grown into the pebbles: `[x, z, wide, deep, turn]` of each patch, none with a straight edge.
const TURFS = [[12.2, -12.4, 2.2, 3, 0.4], [17.2, -10.4, 2, 2.6, 1.2], [13.1, -6.3, 1.5, 2.4, 0.2], [17.6, -5.8, 1.8, 3.2, 0.1], [14.6, -0.6, 3.6, 1.6, 0.2], [-4.2, 9.9, 1.9, 2.6, 0.3], [-0.6, 14.4, 3.2, 1.8, 0.1], [4.6, 13.6, 2.8, 1.9, 2.8], [8.8, 9.6, 2.4, 2, 0.8], [2.6, 9, 1.8, 1.1, 0.4]]; // prettier-ignore
function ragged(x, z, wide, deep, turn) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return Array.from({ length: 48 }, (_, i) => {
    const angle = -(i / 48) * Math.PI * 2,
      far = 1 + 0.16 * Math.sin(angle * 3 + x * 5) + 0.09 * Math.sin(angle * 5 + z * 3) + 0.05 * Math.sin(angle * 8 + x + z),
      [u, v] = [(Math.cos(angle) * wide * far) / 2, (Math.sin(angle) * deep * far) / 2];
    return [x + u * cos + v * sin, z - u * sin + v * cos];
  });
}

/** Where the house, its two gardens and its yard lie level. */
const PLOT = [[-9.6, -6.5], [-9.6, 5], [-7.6, 9], [-7.4, 17.4], [9.4, 18], [14, 9.5], [19.2, 5], [20.4, -13.5], [12.6, -17.6], [2.6, -18.4], [-3.4, -14.4], [-5, -10.6]]; // prettier-ignore

// Bays along a line: every `each` metres between two shares of it, `out` metres to its right, a car's nose `turned` from the way it runs.
function baysAlong(line, { from, to, each, out, turned }) {
  const found = [];
  let run = 0;
  for (let i = 1; i < line.length; i++) {
    const [[ax, , az], [bx, , bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [dx, dz] = [(bx - ax) / long, (bz - az) / long];
    for (; run < long; run += each) {
      const [x, z] = [ax + dx * run, az + dz * run];
      if (x <= from && x >= to) {
        found.push({ x: x + dz * out, z: z - dx * out, yaw: Math.atan2(dx, dz) + turned });
      }
    }
    run -= long;
  }
  return found;
}

const ON_DRIVE = baysAlong(drive, { from: -9, to: -33, each: 2.6, out: 6.6, turned: Math.PI / 2 }), // nose in on its far side
  ON_LANE = baysAlong(behind, { from: 9, to: -9, each: 5.7, out: 2.2, turned: 0 }); // one behind another before the back garden

// The blocks a car stands on.
function bay({ x, z, yaw }) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    corner = (u, v) => [x + sin * v + cos * u, z + cos * v - sin * u];
  return [corner(-1.28, -2.6), corner(-1.28, 2.5), corner(1.28, 2.5), corner(1.28, -2.6)];
}

/** The trees, as rows of a kind of `../planting.js`, `x,z` in the house's own frame, and how large. */
const TREES = [
  ['cedar', 1.05, [[-0.6, -14.6]]], // prettier-ignore
  ['blueSpruce', 0.62, [[20.9, -9]]], // prettier-ignore
  ['ash', 0.8, [[13.6, -18.6], [20.4, -15.6], [21.4, -2.2]]], // prettier-ignore
  ['blackPine', 0.92, [[-11.6, -8.6], [-12.4, 1.6], [-10.6, 8.4], [-3.4, 19], [4.4, 19.2], [11.2, 13.4], [14.6, 7.6], [24.6, 6], [26, 12.4], [22.4, 0.4], [-15, 7.6]]], // prettier-ignore
  ['maple', 0.6, [[-19.6, -3.6], [-23.4, 1.6], [-16.4, -7.4], [-27.6, 6], [18.6, 8.8]]], // prettier-ignore
  ['cedar', 0.75, [[-18.4, 3], [21.4, 19]]], // prettier-ignore
];
/** The hedges round the garden behind and between the one in front and the avenue, thujas at the corners, and low bushes on the bank; as `plantOut` takes them. */
const GREENS = [
  { hedge: [[-6.1, 8.6], [-6.4, 13.2], [-5.6, 16.6], [1.4, 17.4], [8.6, 16.9], [11.9, 12.4]], tall: 1.75, wide: 0.85, leaf: 0x3a4a2b }, // prettier-ignore
  { hedge: [[18.8, -14.6], [19.7, -8], [19.4, -0.4], [17.4, 2.6]], tall: 1.5, leaf: 0x40532b }, // prettier-ignore
  { shrub: 'thuja', leaf: 0x66753c, places: [[10.7, -10.9, 1.5, 2.7, 0.3], [11.6, -9.6, 1.2, 2.2, 1.3]] }, // prettier-ignore
  { shrub: 'thuja', leaf: 0x55683a, places: [[-7.2, 6.6, 1.3, 2.4, 0.8], [12.6, 11.2, 1.4, 3, 2.1]] }, // prettier-ignore
  { shrub: 'bush', leaf: 0x73713a, places: [[4.3, -15.6, 1.15, 0.8, 0], [2.4, -15.6, 0.95, 0.7, 2]] }, // prettier-ignore
  // along the wall behind
  { shrub: 'bush', leaf: 0x50602f, places: [[-4.6, 7.2, 1, 0.8, 0], [-3.2, 7.6, 1.1, 0.95, 1], [-1.4, 7.8, 0.9, 0.7, 2], [1.6, 7.9, 1.1, 0.9, 3], [2.9, 7, 0.95, 0.75, 4], [4.4, 5.9, 1.15, 1, 5], [5.8, 4.9, 0.9, 0.7, 0], [8.2, 4.9, 1.1, 0.85, 1], [9.8, 5.6, 1, 0.8, 2]] }, // prettier-ignore
  { shrub: 'bush', leaf: 0x4c5c30, places: [[1.2, -13.1, 0.8, 0.55, 0], [-1.9, -12, 0.8, 0.6, 1], [-3, -10.9, 0.7, 0.5, 2], [0.2, -14.6, 0.75, 0.5, 4]] }, // prettier-ignore
];

/**
 * The land of it, where it stands.
 *
 * @param {{ onMap: (x: number, z: number) => number[], FLOOR: number }} [where] A place of the house's own frame on the map, and the height of its floor, metres; as `./place.js` has them.
 * @returns {{ areas: object[], grades: object[], bays: { x: number, z: number, yaw: number }[], trees: { kind: string, x: number, z: number, size: number }[], greens: object[] }} The `areas` for `round.ways` of a
 *   laid land, the later over the earlier; the `grades` it is worked to; where cars stand, and every tree, by a kind of `../planting.js`; the hedges and shrubs as `greens`, rows of `plantOut`.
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
    ...TURFS.map(([x, z, wide, deep, turn]) => area(ragged(x, z, wide, deep, turn), TURF)),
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
    ...{ areas, grades, bays: [...ON_DRIVE, ...ON_LANE].map(standing) },
    greens: GREENS.map(({ hedge, places, ...own }) =>
      hedge ? { ...own, hedge: put(hedge) } : { ...own, places: places.map(([x, z, ...size]) => [...onMap(x, z), ...size]) },
    ),
    trees: TREES.flatMap(([kind, size, spots]) =>
      spots.map(([x, z], i) => standing({ kind, x, z, size: size * (0.88 + 0.24 * ((i * 0.618) % 1)) })),
    ),
  };
}
