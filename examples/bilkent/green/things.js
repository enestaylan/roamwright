/**
 * What stands on the plaza, on the green and on the place between the three houses: benches, cubes to sit on, tables under parasols, lamps, bins.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { APPROACH, CUBES, LAWNS_THERE, PLACE, PLAZA, RED_HEDGE, SEATS, SUNK, TABLES, TILT } from './layout.js';
import { greenTrees } from './planting.js';

const GRANITE = 0xb9b5ab,
  CONCRETE = 0xa8a59d,
  CAST = 0x2c2f30,
  WOOD = 0x4a3322,
  CREAM = C(0xe9e4d3),
  CLOTH = C(0x1f3d2c), // of the hem
  BLUE = C(0x1f4f96),
  stone = { kind: 'wedgeBench', left: 0, paint: GRANITE };

// how far from the middle of a thing people keep, metres
const KEPT_FROM = {
  hydrant: 0.4,
  noticeBoard: 0.9,
  wordPanel: 0.5,
  bicycles: 1.4,
  globe: 0.45,
  bandLamp: 0.45,
  postBin: 0.6,
  wedgeBench: 1,
  table: 1.5,
  cube: 0.6,
};

/** Lamps of two globes and bins, `x,z` each. */
const LAMPS =
    '30.2,-75.4 49,-74.4 68,-72.8 86.6,-71.4 104.4,-69.6 3.4,-88 1.2,-104 6,-78 53.6,-89.6 64.8,-83.2 77.6,-87.6 86.8,-98.4 95,-108',
  // red posts with a white band, along the way north, before Marmara and between the lawns
  RED_LAMPS =
    '84.6,-213 92,-208.6 84.4,-202.4 100.4,-197.4 111.8,-197 78,-190.4 110.4,-186.8 89.9,-184.2 105.4,-185.2 110.4,-171.8 90,-175.4 80.6,-168 108.4,-162.6 92.6,-158.8 82.4,-159.6 111,-151.6 101.6,-150.4',
  BINS = '29.4,-76 66.6,-76.2 87,-75.2 104.6,-73 61.4,-86.4 91,-168.6 84.8,-184.4 107.4,-181.4 76.6,-188 92.6,-197.8';

/** Iron in the ground, `x,z` each: covers over what runs under the slabs, and gullies where the rain stands. */
const LIDS = '20.4,-77.6 46.6,-76 86.2,-68.4 110.4,-70 88.6,-206 80.4,-179.4 95.4,-158.4 110.6,-182.6 74.8,-78.4',
  GULLIES = '12.6,-68.6 60.4,-66.6 104,-68.6 90.8,-189.4 107.6,-150.6 77.4,-167.4';

const pickOf = i => (i * 0.618) % 1;
const wrap = turn => ({ ax: Math.cos(turn), az: Math.sin(turn) });

/** Everything that stands there as `buildFitting` takes it, but for its height. */
const STANDING = [
  ...SUNK.flatMap(({ benches }) =>
    benches.map(([x, z, long]) => ({ ...stone, x, z, long, wide: 0.55, low: 0.44, high: 0.44, ...wrap(TILT) })),
  ),
  ...SEATS.map(([x, z, turn]) => ({ ...stone, x, z, long: 2.2, wide: 0.5, low: 0.45, high: 0.45, every: 2.3, ...wrap(turn) })),
  ...CUBES.map(([x, z], i) => ({ ...stone, x, z, long: 0.5, wide: 0.5, low: 0.44, high: 0.44, paint: CONCRETE, isCube: true, ...wrap(i * 0.37) })), // prettier-ignore
  ...TABLES.flatMap(([x, z], i) => [
    { kind: 'tables', x, z, form: 'square', size: 0.8, seats: 4, chair: 'slats', colour: WOOD, top: WOOD, isStone: false, ...wrap(0.3 + i * 0.21) }, // prettier-ignore
    { kind: 'parasol', x: x + 0.08, z: z + 0.05, sides: 4, reach: 1.95, height: 2.3, rise: 0.6, hem: 0.24, vented: true, colours: [CREAM], hemColour: CLOTH, words: { text: 'Bilkent', high: 0.13 }, pole: 'metal', ...wrap(0.4 + i * 0.13) }, // prettier-ignore
  ]),
  // a students' club under its blue tent, on the way to Marmara's upper door
  { kind: 'parasol', x: 108.6, z: -184.4, legs: true, sides: 4, reach: 2.1, height: 2.15, rise: 0.75, hem: 0.26, colours: [BLUE], pole: 'metal', ...wrap(1.5) }, // prettier-ignore
  { kind: 'tables', x: 108.5, z: -184.4, form: 'square', size: 0.8, seats: 2, chair: 'slats', colour: 0xd8d8d4, top: 0xe4e2dc, isStone: false, ...wrap(1.5) }, // prettier-ignore
  ...readMapLine(LAMPS).map(([x, z]) => ({ kind: 'globe', globes: 2, colour: CAST, up: 3.7, x, z, ...wrap(TILT) })),
  ...readMapLine(RED_LAMPS).map(([x, z]) => ({ kind: 'bandLamp', x, z, ...wrap(TILT) })),
  { kind: 'hydrant', x: 91.4, z: -167.9, pick: 0.2, ...wrap(0) },
  { kind: 'noticeBoard', x: 105.4, z: -147.4, wide: 1.5, papers: 7, ...wrap(2.6) },
  { kind: 'bicycles', x: 112.2, z: -178.4, ...wrap(Math.PI / 2 - 0.07) },
  // small black boards on one post, by the ways
  ...[
    { x: 101.6, z: -101.6, turn: Math.PI / 2, text: 'Kütüphane', under: 'Library' },
    { x: 81.4, z: -207.6, turn: 0, text: 'Rektörlük', under: 'Rectorate' },
    { x: 110.8, z: -194.4, turn: Math.PI / 2, text: 'Marmara', under: 'Restaurant' },
  ].map(({ x, z, turn, text, under }) => ({
    ...{ kind: 'wordPanel', x, z, wide: 0.62, foot: 0.7, posts: 1, colour: 0x17191a, ink: 0xe6e4dc, postColour: 0x17191a },
    ...{ lines: [{ text, high: 0.075 }, { text: under, high: 0.05 }], ...wrap(turn) }, // prettier-ignore
  })),
  // hoses the gardeners leave on the lawn
  ...[
    [91.8, -109.4],
    [73.6, -86.2],
    [100.6, -162.4],
  ].map(([x, z], i) => ({ kind: 'coil', isFlat: true, x, z, radius: 0.42, turns: 5, thick: 0.03, colour: 0x1d1f1e, ...wrap(i * 2) })),
  ...readMapLine(LIDS).map(([x, z], i) => ({ kind: 'lid', isFlat: true, x, z, ...wrap(TILT + i) })),
  ...readMapLine(GULLIES).map(([x, z]) => ({ kind: 'gully', isFlat: true, x, z, ...wrap(TILT) })),
  ...readMapLine(BINS).map(([x, z]) => ({ kind: 'postBin', x, z, ...wrap(0) })),
];

/** The café's tables as they stand, for whoever sits at them (`tableSeats`). */
export const CAFE_TABLES = STANDING.flatMap(({ ax, az, ...set }, i) =>
  set.kind === 'tables' ? [{ ...set, turn: Math.atan2(az, ax), pick: pickOf(i) }] : [],
);

/** What people walk round here: `r` metres about each. */
export const GREEN_ROUNDED = STANDING.filter(({ kind, isFlat }) => kind !== 'parasol' && !isFlat).map(
  ({ kind, x, z, isCube, long = 0 }) => ({
    ...{ x, z },
    r: isCube ? KEPT_FROM.cube : kind === 'tables' ? KEPT_FROM.table : Math.max(KEPT_FROM[kind], long / 2),
  }),
);

const FALLEN = [0x8f7a3c, 0x75682f, 0x9a6a34, 0x5f5a2e], // leaves of ash, birch and maple that did not wait for the autumn
  REACH = 4.6; // metres from a trunk

/** @returns {object} What lies on the slabs and the planks, as `strewPaving` takes it: leaves about the young trees and along the lawns' kerbs, gum and ends where people sit, spots by the bins. */
export function greenStrewn() {
  return {
    leaves: greenTrees().map(({ x, z, size }) => ({ x, z, reach: REACH, count: Math.round(34 * size), colours: FALLEN, long: 0.06 })),
    kerbs: [
      ...LAWNS_THERE.map(points => ({ line: [...points, points[0]], each: 1.3, reach: 0.5, colours: FALLEN, long: 0.06 })),
      ...SUNK.map(({ points }) => ({ line: [...points, points[0]], each: 0.8, reach: 0.4, colours: FALLEN, long: 0.06 })),
      { line: RED_HEDGE.line, each: 1.4, reach: 1.3, colours: [0x5c2a30, 0x6a3036, 0x75682f], long: 0.04, shape: 'oval' },
    ],
    trodden: [
      { points: PLACE, gum: 0.12, ends: 0.025, papers: 0.0015, stains: 0.03 },
      { points: PLAZA, gum: 0.09, ends: 0.015, papers: 0.001, stains: 0.02 },
      { points: APPROACH, gum: 0.2, ends: 0.02, stains: 0.02 },
    ],
    stains: [
      ...readMapLine(BINS).map(([x, z]) => ({ x, z, reach: 0.7, dark: 0.35 })),
      ...TABLES.map(([x, z]) => ({ x, z, reach: 1.2, dark: 0.14 })),
      ...SEATS.map(([x, z]) => ({ x, z, reach: 0.9, dark: 0.12 })),
    ],
    seed: 9,
  };
}

/**
 * Builds it all.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {(x: number, z: number) => number} groundAt
 * @returns {object[]} The lamps, as `lightStreets` takes them.
 */
export function buildGreenThings(faces, groundAt) {
  // what is flat lies as the paving falls
  const fallsAt = ({ x, z, ax, az }) => [[ax, az], [-az, ax]].map(([dx, dz]) => groundAt(x + dx / 2, z + dz / 2) - groundAt(x - dx / 2, z - dz / 2)); // prettier-ignore
  STANDING.forEach(({ isCube, isFlat, ...thing }, i) =>
    buildFitting(faces, { pick: pickOf(i), ...thing, y: groundAt(thing.x, thing.z), ...(isFlat && { falls: fallsAt(thing) }) }),
  );
  return STANDING.filter(({ kind }) => kind === 'globe' || kind === 'bandLamp').map(({ kind, x, z }) => ({
    kind: kind === 'globe' ? 'lantern' : kind,
    x,
    y: groundAt(x, z),
    z,
    ax: 1,
    az: 0,
  }));
}
