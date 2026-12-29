/**
 * What the plaza, the green and the place between the three houses are laid with, as areas of the campus's ground (`campusGround`), the later over the earlier.
 * @module
 */
import { plankSeed } from 'roamwright/geometry/builder/city-surface.js';
import { eyeCourses, eyeOutline, ringBands } from 'roamwright/geometry/ground/ringed-paving.js';
import {
  APPROACH,
  BEDS_THERE,
  CONCRETE_WALK,
  EYE,
  GREEN,
  GROVE,
  LAWNS_THERE,
  PITS,
  PLACE,
  PLAZA,
  RAMP,
  RED_HEDGE,
  SLAB_WALK,
  SLOPE_BED,
  STRIPS,
  SUNK,
  TABLE,
  TABLE_SLOPES,
  TILT,
  TUB,
  WALL_WALK,
  WEDGES,
} from './layout.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

const PLANKS = { surface: 'precast', colour: 0xb6b4af, wear: 0.5, turn: Math.PI / 2 + TILT, group: 'paving' },
  PALE = 0xcfcabf, // concrete and granite as the sun has bleached them
  STONE_RIM = { width: 0.16, rise: 0.07, surface: 'granite', colour: PALE, wear: 0.45 },
  EARTH = { surface: 'soil', colour: 0x574736, wear: 0.5, edge: STONE_RIM },
  LAWN = { surface: 'grass', colour: 0x586046, wear: 0.4, seed: 3 },
  SLABS = { surface: 'flags', colour: 0xa6a097, wear: 0.62, seed: 2, group: 'paving' },
  LEDGE = 0.02, // metres the crossing lies under the plaza
  FALL = 0.14; // metres the sunk lawns lie lower

const square = (x, z, half) => [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]]; // prettier-ignore

// The planks, and what is planted in them.
const plaza = () => [
  { ...PLANKS, points: PLAZA, seed: plankSeed({ strewn: 0.03, seams: true }), edge: { width: 0.12, colour: 0x8d8981 } },
  { ...PLANKS, points: APPROACH, seed: plankSeed({ strewn: 0.36 }) },
  ...STRIPS.map(({ points }) => ({ ...EARTH, points })),
  { ...EARTH, points: GROVE },
  { ...EARTH, points: SLOPE_BED, rise: 0.12, edge: { ...STONE_RIM, width: 0.28, rise: 0.22 } },
  // high and broad enough to sit on
  { ...EARTH, points: TUB, rise: 0.3, edge: { ...STONE_RIM, width: 0.5, rise: 0.14, nose: 0.03 } },
  ...SUNK.map(({ points }) => ({ ...LAWN, points, rise: -FALL, edge: { ...STONE_RIM, width: 0.3, rise: 0.02 } })),
  ...PITS.map(([x, z]) => ({ ...EARTH, points: square(x, z, 0.75), edge: { width: 0.1, surface: 'metal', colour: 0x4b4a47 } })),
];

const green = () => [
  { ...LAWN, points: GREEN, edge: { width: 0.12, rise: 0.04, surface: 'concrete', colour: PALE } },
  // the slabs' edging is cast in place and stands a hand's breadth over the flowers
  { ...SLABS, ...SLAB_WALK, colour: 0xc2beb4, seed: 1, edge: { width: 0.1, rise: 0.06, surface: 'concrete', colour: PALE, nose: 0.015 } },
  { surface: 'concrete', colour: 0xb7b2a7, wear: 0.6, group: 'paving', ...CONCRETE_WALK, edge: { width: 0.08, colour: 0x9c978c } },
  {
    surface: 'concrete',
    colour: 0xa9a59b,
    wear: 0.5,
    ...RAMP,
    edge: { width: 0.22, rise: 0.42, surface: 'concrete', colour: PALE, nose: 0.02 },
  },
];

const place = () => [
  { ...SLABS, points: PLACE, about: [94, -206.7, 44], edge: { width: 0.12, colour: 0x8d8981 } },
  ...ringBands({ round: EYE, every: 3.6, count: 11, width: 0.42, within: PLACE, colour: 0xd9d5ca, wear: 0.45, group: 'paving' }),
  // on the way north they lie straight across
  ...[-216, -211.2, -206.4, -201.6].map(z => ({ line: [[85, z], [91.7, z + 0.2]], width: 0.42, surface: 'granite', colour: 0xd9d5ca, wear: 0.45, group: 'paving' })), // prettier-ignore
  { points: eyeOutline(EYE, 0.6), surface: 'concrete', colour: 0xcfc0a9, wear: 0.35, seed: 5, group: 'paving' },
  ...eyeCourses(EYE, { shares: [0.42, 0.72, 1], width: 0.13, colour: 0x9c9080, group: 'paving' }),
  ...LAWNS_THERE.map(points => ({ ...LAWN, points, edge: { ...STONE_RIM, width: 0.14, rise: 0.05 } })),
  ...BEDS_THERE.map(points => ({ ...LAWN, points, edge: { ...STONE_RIM, width: 0.14, rise: 0.05 } })),
  { ...EARTH, ...RED_HEDGE },
  ...WEDGES.map(points => ({ ...EARTH, points, rise: 0.12, edge: { ...STONE_RIM, width: 0.16, rise: 0.26, surface: 'concrete' } })),
];

/** @returns {object[]} Paving, bands, beds and lawns as rows of `areas` (`GROUND_FIELDS`), but for the crossing (`greenTable`). */
export const greenAreas = () => [...plaza(), ...green(), ...place()];

/** @returns {object[]} Land made even, as rows of `grades`: the eye in one plane that tips toward Marmara, and the walk along Marmara, which falls with the wall's foot and climbs gently away from it. */
export const greenLevels = () => {
  const { points, foot, climb } = WALL_WALK,
    [south, north] = [points.at(-1), points.at(-2)];
  return [
    { points: eyeOutline(EYE), y: (x, z) => -7.62 + (z + 189) * 0.022 - Math.max(0, x - 100) * 0.034, blend: 4 },
    {
      ...{ points, blend: 5 },
      y: (x, z) => {
        const next = foot.findIndex(([at]) => at <= z),
          k = next < 0 ? foot.length - 1 : Math.max(1, next),
          [[z0, y0], [z1, y1]] = foot.slice(k - 1, k + 1),
          share = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))),
          wall = south[0] + ((north[0] - south[0]) * (z - south[1])) / (north[1] - south[1]);
        return y0 + (y1 - y0) * share + Math.max(0, wall - x) * climb;
      },
    },
  ];
};

/** @returns {object} The crossing, which lies over the road: told after it. */
export const greenTable = () => ({ ...PLANKS, points: TABLE, seed: plankSeed({ strewn: 0.03, seams: true }), rise: -LEDGE, group: 'road' });

/**
 * @param {(x: number, z: number) => number} heightAt The land. @param {number} kerb Metres the road lies under it.
 * @returns {object[]} The slopes by which one drives up on it, as `flights`.
 */
export const tableSlopes = (heightAt, kerb) =>
  TABLE_SLOPES.map(({ from, to, width }) => ({
    ...{ from, to, width, isRamp: true, surface: 'concrete', colour: 0xa19c92, wear: 0.6 },
    ...{ y0: heightAt(...from) - kerb + 0.005, y1: heightAt(...to) - LEDGE },
  }));

/** The ways that are trodden here beside those of the map, for the grass along them (`createNaturalCover`). */
export const GREEN_WAYS = [
  ...[SLAB_WALK, CONCRETE_WALK].map(({ line, width }) => ({ line, width: width + 0.24, worn: 0.62 })),
  // where feet cut the corner: from the walks down to the plaza, to the road, and between the lawns' benches
  ...['60.4,-87.8 61.6,-84.6 60.9,-80', '80.6,-92.4 84.4,-86.2 85.2,-78', '97.6,-112.2 100.6,-109.6 104.4,-108.8', '92.6,-181.8 97.4,-177 100.2,-171.6', '92.6,-168.8 96.8,-165 104.6,-161.4']
    .map(line => ({ line: readMapLine(line), width: 0.7, soft: 0.5, worn: 0.86 })), // prettier-ignore
];

/** The grass here that no mower reaches, as rows of `unmown`: at the library's long wall, on both sides of the red hedge, and at Marmara's bare end. */
export const GREEN_UNMOWN = [
  { line: readMapLine('73.5,-88.3 98.1,-130.2'), width: 0.9, soft: 0.6, tall: 0.8 },
  { line: readMapLine('70.4,-156.2 79.4,-150 90.5,-144.4 103.2,-139.6'), width: 0.7, soft: 0.5, tall: 0.7 },
  { line: readMapLine('71.4,-158.6 80.6,-152.4 91.5,-146.8 104,-142'), width: 0.4, soft: 0.4, tall: 0.6 },
  { line: readMapLine('127.6,-126.2 137.6,-128.8'), width: 1.1, soft: 0.8, tall: 0.9 },
];
