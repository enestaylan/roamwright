/**
 * What stands on the plaza, on the green and on the place between the three houses: benches, cubes to sit on, tables under parasols, lamps, bins.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { CUBES, SEATS, SUNK, TABLES, TILT } from './layout.js';

const GRANITE = 0xb9b5ab,
  CONCRETE = 0xa8a59d,
  CAST = 0x2c2f30,
  WOOD = 0x4a3322,
  CREAM = C(0xe9e4d3),
  CLOTH = C(0x1f3d2c), // of the hem
  stone = { kind: 'wedgeBench', left: 0, paint: GRANITE };

// how far from the middle of a thing people keep, metres
const KEPT_FROM = { globe: 0.45, postBin: 0.6, wedgeBench: 1, table: 1.5, cube: 0.6 };

/** Lamps of two globes and bins, `x,z` each. */
const LAMPS =
    '30.2,-75.4 49,-74.4 68,-72.8 86.6,-71.4 104.4,-69.6 3.4,-88 1.2,-104 6,-78 53.6,-89.6 64.8,-83.2 77.6,-87.6 86.8,-98.4 95,-108',
  BINS = '29.4,-76 66.6,-76.2 87,-75.2 104.6,-73 61.4,-86.4 91,-168.6 84.8,-184.4 107.4,-181.4 76.6,-188 92.6,-197.8';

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
    { kind: 'parasol', x: x + 0.08, z: z + 0.05, sides: 4, reach: 1.95, height: 2.3, rise: 0.6, hem: 0.24, vented: true, colours: [CREAM], hemColour: CLOTH, words: { text: 'BILKENT', high: 0.13 }, pole: 'metal', ...wrap(0.4 + i * 0.13) }, // prettier-ignore
  ]),
  ...readMapLine(LAMPS).map(([x, z]) => ({ kind: 'globe', globes: 2, colour: CAST, up: 3.7, x, z, ...wrap(TILT) })),
  ...readMapLine(BINS).map(([x, z]) => ({ kind: 'postBin', x, z, ...wrap(0) })),
];

/** The café's tables as they stand, for whoever sits at them (`tableSeats`). */
export const CAFE_TABLES = STANDING.flatMap(({ ax, az, ...set }, i) =>
  set.kind === 'tables' ? [{ ...set, turn: Math.atan2(az, ax), pick: pickOf(i) }] : [],
);

/** What people walk round here: `r` metres about each. */
export const GREEN_ROUNDED = STANDING.filter(({ kind }) => kind !== 'parasol').map(({ kind, x, z, isCube, long = 0 }) => ({
  ...{ x, z },
  r: isCube ? KEPT_FROM.cube : kind === 'tables' ? KEPT_FROM.table : Math.max(KEPT_FROM[kind], long / 2),
}));

/**
 * Builds it all.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {(x: number, z: number) => number} groundAt
 * @returns {object[]} The lamps, as `lightStreets` takes them.
 */
export function buildGreenThings(faces, groundAt) {
  STANDING.forEach(({ isCube, ...thing }, i) => buildFitting(faces, { ...thing, y: groundAt(thing.x, thing.z), pick: pickOf(i) }));
  return STANDING.filter(({ kind }) => kind === 'globe').map(({ x, z }) => ({ kind: 'lantern', x, y: groundAt(x, z), z, ax: 1, az: 0 }));
}
