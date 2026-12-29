/**
 * What grows on the plaza, on the green and on the place between the three houses: shrubs and lavender in the strips, petunias along the walk, the trees one by one.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { plantBeds, climbingRows } from 'roamwright/geometry/plants/planted-bed.js';
import { plantGroves } from 'roamwright/geometry/plants/planted-ways.js';
import { stripBeside } from 'roamwright/math/plane/ways.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { standGarden } from 'roamwright/rendering/plants/plant-beds.js';
import { BEDS_THERE, GREEN, GROVE, LAWNS_THERE, PITS, RAMP, RED_HEDGE, SLAB_WALK, SLOPE_BED, STRIPS, SUNK, TUB, WEDGES } from './layout.js';

const DARK_RED = [0x5c2a30, 0x6a3036, 0x4e262c, 0x633a38],
  BOX = [0x44602f, 0x4d6a33, 0x3d582c],
  LAUREL = [0x3f5d2f, 0x4d6a36, 0x5d7440],
  LAVENDER = { names: ['lavender', 'lavender'], every: 0.52, size: [0.8, 1.2], from: 0.2 },
  WEEDS = { names: ['clover', 'dandelion', 'plantain'], every: 0.5, share: 0.25, clump: 1.1, from: 0.05 };

/** The plantings by name: layers as `plantBed` takes them. */
const PLANTED = {
  // barberry behind a low green hem, cut to no height in particular
  dark: [
    { names: ['bush'], every: 0.8, size: [0.75, 1.15], from: 0.75, leaf: DARK_RED },
    { names: ['bush'], every: 0.62, size: [0.45, 0.62], from: 0.35, row: true, leaf: LAUREL },
    WEEDS,
  ],
  mixed: [
    { names: ['bush'], every: 0.85, size: [0.7, 1.2], from: 0.8, share: 0.75, clump: 2.4, leaf: [...LAUREL, DARK_RED[1]] },
    { ...LAVENDER, from: 0.3, to: 0.8 },
    WEEDS,
  ],
  lavender: [LAVENDER, WEEDS],
  clipped: [{ names: ['clipped'], every: 0.5, size: [0.5, 0.58], from: 0.36, row: true, leaf: BOX }],
  tub: [
    { names: ['clipped'], every: 0.62, size: [0.45, 0.52], from: 0.8, row: true, leaf: BOX },
    { names: ['bush'], every: 0.75, size: [0.7, 1], from: 1.1, leaf: DARK_RED },
  ],
  grove: [
    { names: ['bush'], every: 1.1, size: [0.6, 1], from: 0.6, share: 0.6, clump: 3, leaf: LAUREL },
    { names: ['bush'], every: 0.9, size: [0.6, 0.9], from: 0.5, share: 0.35, clump: 2.2, leaf: DARK_RED },
    WEEDS,
  ],
  // what was let grow between the walk and the library's wall, taller than who goes by
  thicket: [
    { names: ['thicket', 'hedge'], every: 1.15, size: [1.2, 1.75], from: 0.45 },
    { names: ['bush'], every: 0.8, size: [0.7, 1.1], from: 0.2, to: 0.7, share: 0.6, leaf: LAUREL },
  ],
  // what the mower goes round at a trunk
  unmown: [
    { names: ['clover', 'daisy', 'clover', 'dandelion'], every: 0.3, share: 0.6, clump: 0.7, from: 0.12, size: [0.8, 1.2] },
    { names: ['plantain', 'yarrow'], every: 0.5, share: 0.3, from: 0.2, size: [0.6, 0.9] },
  ],
  petunias: [{ names: ['petunia', 'petunia', 'pinkPetunia', 'petunia', 'whitePetunia'], every: 0.15, size: [0.55, 0.85], from: 0.02 }],
};

/** Every bed: where it lies, what is planted there. */
const BEDS = [
  ...STRIPS,
  { by: 'tub', points: TUB },
  ...WEDGES.map(points => ({ by: 'clipped', points })),
  { by: 'grove', points: GROVE },
  { by: 'grove', points: SLOPE_BED },
  { by: 'thicket', points: stripBeside(SLAB_WALK.line.slice(1, 3), -1.7, { from: -3.6, smooth: true }) },
  // the flowers break off where one steps on to the lawn
  ...[-1, 1].map(side => ({
    by: 'petunias',
    points: stripBeside(SLAB_WALK.line.slice(0, 4), side * 1.44, { from: side * 1.02, smooth: true }),
  })),
  { by: 'dark', points: stripBeside(RED_HEDGE.line, 0.7, { from: -0.7, smooth: true }) },
];

/** The trees one by one, `x,z` each, and how tall, times a common one of its kind. */
const SINGLE = {
  blueSpruce: ['34.2,-72.2 39.4,-71.4 44,-71.8 53.2,-91.6 41,-62.6 58.6,-62.2 78,-61.6', 0.8],
  cedar: ['20.6,-101.8 30.6,-100.2 11.8,-103.4', 0.95],
  silverPoplar: ['88,-97 93.6,-101.4 99.6,-106.6 95.8,-112.8', 0.85],
  plane: ['86,-77.6 69.4,-86.6 111.4,-99.6', 0.62],
  birch: ['100.8,-180.4 97.6,-172.6 101.2,-167.2 91.6,-166.4 76.4,-170.8 98.8,-154.6 103.4,-154.9', 0.62],
  maple: [
    '82.6,-85.6 91.4,-88.2 98.8,-92.4 86.6,-80 95.4,-80.6 68.4,-84.6 101.4,-88 93.8,-94.6 87,-92 77.6,-82.2 101.2,-98.8 97.6,-85.2 90.2,-83.6',
    0.42,
  ],
  lime: ['60.6,-82.4 55.2,-85.4 100.2,-83.6', 0.55],
};

/** Lawns and beds where they stand in loose rows: metres between them, their kinds, their size. */
const ROWS = [
  ...LAWNS_THERE.slice(0, 2).map(points => ({
    points,
    apart: 3.7,
    kinds: ['locust', 'locust', 'birch', 'locust', 'plane'],
    size: [0.5, 0.72],
  })),
  ...LAWNS_THERE.slice(2).map(points => ({ points, apart: 3.3, kinds: ['locust', 'birch', 'locust'], size: [0.45, 0.62] })),
  ...BEDS_THERE.map(points => ({ points, apart: 3.8, kinds: ['locust', 'maple', 'plane', 'ash'], size: [0.55, 0.8] })),
  ...SUNK.map(({ points }) => ({ points, apart: 3.4, kinds: ['maple', 'lime', 'ash'], size: [0.32, 0.44], chance: 0.8 })),
];

// Ivy on Marmara's bare south end: rooted at the wall's foot, one above another as far as it has climbed. `[x, z, metres high]`.
const IVY = [[128.9, -127.27, 3.4], [130.2, -127.6, 2.1], [133.6, -128.44, 1.2], [136.2, -129.08, 4.3], [136.9, -129.26, 2.6]], // prettier-ignore
  SOUTH = 0.243; // radians, the way that wall faces

/** @returns {{ kind: string, x: number, z: number, size: number }[]} Every tree that stands here. */
export const greenTrees = () =>
  plantGroves({
    lines: [
      ...Object.entries(SINGLE).map(([kind, [line, size]]) => ({ kind, points: readMapLine(line), size })),
      { kind: 'maple', points: PITS, min: 0.36, spread: 0.08 },
    ],
    plots: ROWS,
    seed: 131,
  });

const greenBeds = createOutlineField([
  GREEN,
  GROVE,
  TUB,
  SLOPE_BED,
  ...SUNK.map(({ points }) => points),
  ...LAWNS_THERE,
  ...BEDS_THERE,
  ...STRIPS.map(({ points }) => points),
]);

/** @param {number} x @param {number} z @returns {boolean} Whether what grows there is told here, so that nothing else is planted. */
export const isPlantedHere = (x, z) => greenBeds(x, z) >= 0;

// Unmown rings on the grass only. In the beds, shrubs already stand about the trunks.
const rings = () =>
  greenTrees()
    .filter(({ x, z }) => insidePolygon(GREEN, x, z))
    .map(({ x, z, size }) => ({ by: 'unmown', points: roundOutline(x, z, 0.55 + 0.8 * size) }));
const RAMP_CLEAR = placesAlong(RAMP.line, 1.6).map(({ x, z }) => ({ x, z, radius: 1.35 }));

const borderRows = heightAt =>
  plantBeds(
    [...BEDS, ...rings()].map(({ by, points }) => ({ points, layers: PLANTED[by] })),
    {
      heightAt,
      keepOff: RAMP_CLEAR,
      seed: 7,
      step: 13,
    },
  );

/**
 * Stands the shrubs and the flowers.
 * @param {object} world As `createWorld` hands it to `build`.
 * @param {import('three').Group} world.worldGroup What they are added to. @param {object} world.land The ground they stand on, and its lamps' `uniforms`.
 * @param {number} world.seed What they are grown from. @param {object} world.sky Whose `wind` moves them.
 * @returns {(seconds: number) => void} What moves them in the wind.
 */
export const plantGreen = ({ worldGroup, land, seed, sky }) =>
  standGarden(
    worldGroup,
    [
      ...borderRows(land.groundAt),
      { names: ['ivy', 'ivy'], rows: climbingRows(IVY, { yaw: SOUTH, heightAt: land.groundAt, sample: [0, 0.3] }) },
    ],
    { seed, materialSeed: seed * 41 + 3, wind: sky?.wind?.uniforms, lamps: land.uniforms, seenTo: 210 },
  );
