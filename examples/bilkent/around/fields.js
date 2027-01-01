/**
 * Fields and pine plantations between the campus and the hills. Both tree workers use these outlines so that a clearing in one planting stays clear in the other.
 * @module
 */
import { DRY_COVERS, countryPatches } from 'roamwright/geometry/land/country-patches.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { SITE_COVER } from '../data/since-the-map.js';
import { isInEstates, woodCover } from '../estates/wood.js';
import { ROUND_ROADS, farWoods } from '../outskirts.js';
import { COUNTRY } from './hold.js';

/** Radius in metres of the first ring of fields. */
const OUTER = 2064;
/** Lone trees that each worker can find without laying out the planted plots. */
export const SCATTER = { seed: 17, reach: OUTER, alone: 420 };
const INNER = 416,
  { hole } = COUNTRY,
  GROUNDS = Object.values(DRY_COVERS).map(cover => ({ cover }));

/**
 * Whether a point is inside the country laid with the campus.
 * @param {number[]} point East and south coordinates in metres.
 * @param {number} [room=0] Clearance inside each edge in metres.
 * @returns {boolean} Whether the point clears all four edges.
 */
export const isHere = ([x, z], room = 0) => x > hole.x0 + room && x < hole.x1 - room && z > hole.z0 + room && z < hole.z1 - room;

/** Clearance between a local stem and the first distant tree, in metres. */
export const TREE_ROOM = 2;

// The avenue has mown grass between its two ways and beside them: no bare earth or stones come up to it.
const GREEN = 20, // metres from the middle of either way
  avenue = ROUND_ROADS.filter(({ isAvenue }) => isAvenue).map(({ line }) => line),
  isByAvenue = points =>
    avenue.some(
      line => points.some(([x, z]) => nearestOnLine(line, x, z).away < GREEN) || line.some(([x, z]) => insidePolygon(points, x, z)),
    );
// the north-eastern corners of the hole, round the shops, the mosque and the east campus, lie past the first ring: a second, of open ground only, lays five patches there
const CORNER = Math.hypot(hole.x1, hole.z0) / 1.15,
  OPEN_GROUNDS = GROUNDS.filter(({ cover }) => cover !== DRY_COVERS.pines);
/** Patches of dry ground, including the beds of the planted fields. */
const patches = [
  ...countryPatches({ seed: 61, count: 150, near: INNER + 60, far: OUTER, grounds: GROUNDS }),
  ...countryPatches({ seed: 62, count: 60, near: 1700, far: CORNER, grounds: OPEN_GROUNDS }),
].filter(
  ({ points, cover }) =>
    points.every(point => isHere(point)) && ((cover !== DRY_COVERS.clay && cover !== DRY_COVERS.stones) || !isByAvenue(points)),
);

/** Ground shared by the coarse tiles and the distant picture, including the cut beyond the dormitories. */
export const STEPPE_COVER = { country: 'steppe', seed: 7, held: 2, tones: { straw: 0x979064, grass: 0x86855a } };
/**
 * Soil of the steppe, with the inner meadows under the woods and building sites.
 * @param {object[]} [meadows=[]] Ground cover areas crossing from the finer tiles.
 * @returns {object[]} Areas in the order the cover sampler lays them.
 */
export const openFields = (meadows = []) => [
  ...patches.filter(({ points }) => !points.some(isInEstates)).map(({ points, cover }) => ({ ...cover, points, soft: 26 })),
  ...meadows,
  ...farWoods().map(woodCover),
  ...SITE_COVER,
];

/** The taller pines behind the wire along the western boundary (around/49,50). */
export const WESTERN_PINES = {
  points: read(
    '-685,-514 -615,-542 -592,-583 -521,-561 -465,-605 -426,-599 -455,-540 -484,-471 -498,-420 -507,-380 -558,-348 -611,-397 -671,-374 -653,-431',
  ),
  apart: 6.3,
  sizes: [1.05, 1.48],
  stray: 0.21,
  kept: 0.9,
  clumps: 0.24,
  ageSpan: 54,
  edge: 14,
};

/** Plantings that reach across the edge of the fine ground. The western wood's depth beyond the fence and the southern ends of the rows are estimates. */
export const HILLS = [
  // The close rows east of Mayfest turn south with the contours and break up (north/51, dorms/04).
  {
    points: read('424,86 446,60 470,-15 570,60 566,180 520,240 462,214 432,142 420,118'),
    apart: 5,
    sizes: [0.22, 0.54],
    stray: 0.16,
    clumps: 0.3,
    ageSpan: 48,
  },
  {
    points: read(
      '446,216 520,244 570,190 547,349 583,478 540,562 566,636 484,686 392,661 354,708 240,684 170,721 122,700 130,690 215,560 282,385 318,330 348,304 382,240',
    ),
    apart: 8,
    sizes: [0.2, 0.6],
    stray: 0.45,
    kept: 0.75,
    gaps: 46,
    clumps: 0.7,
    ageSpan: 70,
  },
  WESTERN_PINES,
];

// Open valley above the boulevard. Leave the wooded drainage line and the courts on the west to their own planting (estates/14,18 and around/51,53).
const valley = {
  points: read(
    '1286,-1350 1312,-1240 1294,-1170 1320,-1060 1329,-970 1353,-893 1290,-821 1412,-190 1560,-224 1508,-550 1430,-850 1466,-1000 1414,-1110 1452,-1230 1350,-1416',
  ),
  apart: 8,
  sizes: [0.15, 0.66],
  stray: 0.28,
  kept: 0.65,
  gaps: 52,
  clumps: 0.78,
  ageSpan: 76,
};

/** The pine fields, mapped woods and local hillside plantations. */
export const PLANTATIONS = [
  ...patches.filter(({ cover }) => cover === DRY_COVERS.pines),
  ...farWoods().map(points => ({ points })),
  ...HILLS,
  valley,
];
