/**
 * What lies round the campus as far as its own land goes: dry steppe in patches with fields and planted plots on it, and the map's roads, woods and houses (`outskirts.js`). The patches are
 * made up after what one sees from the campus. All that lies farther out is `around/country.js`.
 * @module
 */
import { DRY_COVERS, countryBelt, countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insideFootprints } from 'roamwright/geometry/ground/point-buckets.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { COUNTRY } from './around/hold.js';
import { HOUSES } from './data/houses.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import { ESTATE_HOUSES } from './estates/houses.js';
import { clubAreas } from './estates/club.js';
import { estateGround, isInEstates } from './estates/wood.js';
import { SITE_COVER } from './data/since-the-map.js';
import { FAR_ROADS, PLAIN, ROUND_ROADS, cityAreas, farWoods, openPlaces } from './outskirts.js';
import { bareLand } from './levels.js';

/** The campus's own land, metres: laid finely, from the staff quarter down to past the dormitories and out to past their sports ground. Its sides lie on the lines of the coarse land's squares. */
export const LAND = { x0: -608, z0: -960, x1: 416, z1: 736 };
const INNER = 416, // from where on the country's patches lie
  OUTER = 2064, // how far out something may lie
  { hole } = COUNTRY,
  isHere = ([x, z]) => x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1,
  GROUNDS = Object.values(DRY_COVERS).map(cover => ({ cover }));

// What nobody waters of the campus's own land: the hills south of it and east of the road round the Mayfest lawn, and its northern and western edge. They are the steppe they run out into, as
// the photographs from the car park and from the air show.
export const DRY = [
  '385,40 412,-20 330,-150 300,-260 380,-460 460,-460 478,-300 540,-190 512,-60 575,40 640,160 598,300 655,430 590,560 612,690 540,790 90,790 105,690 200,560 265,380 256,200 250,166 300,142 338,112 360,82',
  '-460,-460 -375,-460 -380,418 -460,450',
];

// Below the courts the last of the watered grass runs diagonally up to the car park. The same field wraps round the west bank of the track.
// Give the colour room to change on both sides of that line.
export const SOUTH_FIELD = {
  verge: readMapLine('-650,345 -544,362 -524,620 -501,675 -389,686 -252,625 -142,656 130,657 130,790 -650,790'),
  straw: readMapLine(
    '-650,388 -572,408 -563,639 -539,707 -409,719 -340,699 -248,658 -136,687 130,690 104,760 28,786 -152,778 -289,803 -411,786 -543,798 -621,766 -664,688 -659,546 -684,459',
  ),
};

// What the dry land is made of, in the same tones on either side of the campus's border.
const DRIED = { grass: 0x76784e, straw: 0x948a6b, earth: 0x86765c, stones: 0x958c7e };

// Slopes set with young pines, some of them on the campus's own land: the hill behind the Mayfest lawn, close rows at its eastern edge (north/51) and thin, gapped ones south of the
// open ground; and the valley east of the boulevard, as far as one comes, from the traffic lights to the gate of the east campus.
const HILLS = [
    {
      points: readMapLine('424,86 446,60 470,-15 570,60 566,180 520,240 462,214 432,142 420,118'),
      apart: 5,
      sizes: [0.2, 0.5],
      stray: 0.3,
      gaps: 0,
      clumps: 0.3,
    },
    {
      points: readMapLine('446,216 520,244 570,190 570,700 122,700 130,690 215,560 282,385 318,330 348,304 382,240'),
      apart: 8,
      sizes: [0.2, 0.6],
      stray: 0.6,
      kept: 0.7,
      gaps: 46,
      clumps: 0.7,
    },
  ],
  VALLEY = readMapLine('1200,-1330 1236,-1275 1268,-1168 1264,-850 1412,-190 1560,-190 1430,-850 1420,-1200 1330,-1420');

const roads = [...ROUND_ROADS, ...FAR_ROADS],
  isOut = ([x, z], spare = 0) => Math.max(LAND.x0 - x, x - LAND.x1, LAND.z0 - z, z - LAND.z1) > spare;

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
const patches = [
  ...countryPatches({ seed: 61, count: 150, near: INNER + 60, far: OUTER, grounds: GROUNDS }),
  ...countryPatches({ seed: 62, count: 60, near: 1700, far: CORNER, grounds: OPEN_GROUNDS }),
].filter(
  ({ points, cover }) => points.every(isHere) && ((cover !== DRY_COVERS.clay && cover !== DRY_COVERS.stones) || !isByAvenue(points)),
);

/** @param {number[]} point `[x, z]` @returns {boolean} Whether it lies past the campus's own land. */
export const isBeyond = point => isOut(point);

// The campus's own grass runs on past the land that is laid finely, to a border that wanders as the scrub does: farthest in the north, round the market.
const BELT = { sides: [2.1, 0.9, 1, 0.8] };
/** @returns {object[]} The areas of the country round the campus's own land, as `round` of `createLaidLand` takes them. */
export const countryAreas = () => [estateGround(), ...cityAreas()];

/** The dry land in the cover of the campus's own ground and in that round it, so that nobody sees where one ends: rows of `areas` for `createNaturalCover`. */
export const dryCover = () =>
  DRY.map(line => ({ points: readMapLine(line), soft: 22, strays: 17, dry: 0.95, damp: 0, worn: 0.42, tones: DRIED }));

/** @returns {object[]} How the country round the campus lies, one patch passing softly into the next: rows of `areas` for `createNaturalCover`, the later over the earlier. */
export const countryCover = () => [
  ...patches.filter(({ points }) => !points.some(isInEstates)).map(({ points, cover }) => ({ ...cover, points, soft: 26 })),
  { points: countryBelt(LAND, 105, BELT), soft: 36, dry: 0.58, worn: 0.16, tones: { grass: 0x666a4b, straw: 0x8c805b } },
  { points: countryBelt(LAND, 66, BELT), soft: 32, dry: 0.16, worn: 0.08, tones: { grass: 0x666a4b } },
  ...dryCover(),
  ...SITE_COVER,
];

/** The same footprints on the map and in the clearings left by the trees. */
export const outlines = [
  ...[...HOUSES, ...STAFF_ROWS].map(({ line }) => readMapLine(line)),
  ...PLAIN.map(({ points }) => points),
  ...ESTATE_HOUSES.map(({ outline }) => outline),
];
/** Whether any of the campus or surrounding houses covers this spot. */
export const builtAt = insideFootprints(outlines);

let around = null;
/** @returns {object[]} Trees that stand out there, as `countryTrees` gives them: in the planted plots, along the avenue, and here and there one alone. */
export const treesAround = () => (around ??= standAround());
function standAround() {
  const bare = [...openPlaces(), ...clubAreas().flatMap(({ points }) => (points ? [points] : []))];
  return countryTrees({
    ...{ seed: 17, reach: OUTER, roads, alone: 420, heightAt: bareLand },
    planted: [
      ...patches.filter(({ cover }) => cover === DRY_COVERS.pines),
      ...farWoods().map(points => ({ points })),
      // the valley's in clumps of several heights, knee-high to twice a man, with bare tongues between (around/53)
      ...[...HILLS, { points: VALLEY, apart: 8, sizes: [0.15, 0.7], stray: 0.35, kept: 0.6, gaps: 55, clumps: 0.8 }],
    ],
    inside: (x, z) =>
      !isHere([x, z]) ||
      (!isOut([x, z], 10) && !HILLS.some(({ points }) => insidePolygon(points, x, z))) ||
      isInEstates([x, z]) ||
      builtAt(x, z) ||
      bare.some(points => insidePolygon(points, x, z)),
  });
}
