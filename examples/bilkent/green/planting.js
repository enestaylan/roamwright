/**
 * What grows on the plaza, on the green and on the place between the three houses: shrubs and lavender in the strips, petunias along the walk, the trees one by one.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { plantBed } from 'roamwright/geometry/plants/planted-bed.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { ANY_WORLD, putUnderLamps } from 'roamwright/rendering/light/lamp-light.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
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

const LONG = 0.02; // metres
// A strip beside a line, from `near` to `far` metres off its middle on one side.
function beside(line, near, far) {
  const at = off =>
    line.map(([x, z], i) => {
      const [[ax, az], [bx, bz]] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
        long = Math.hypot(bx - ax, bz - az) || LONG;
      return [x - ((bz - az) / long) * off, z + ((bx - ax) / long) * off];
    });
  return [...at(near), ...at(far).reverse()];
}

/** Every bed: where it lies, what is planted there. */
const BEDS = [
  ...STRIPS,
  { by: 'tub', points: TUB },
  ...WEDGES.map(points => ({ by: 'clipped', points })),
  { by: 'grove', points: GROVE },
  { by: 'grove', points: SLOPE_BED },
  { by: 'thicket', points: beside(SLAB_WALK.line.slice(1, 3), -3.6, -1.7) },
  // the flowers break off where one steps on to the lawn
  ...[-1, 1].map(side => ({ by: 'petunias', points: beside(SLAB_WALK.line.slice(0, 4), side * 1.02, side * 1.44) })),
  { by: 'dark', points: beside(RED_HEDGE.line, -0.7, 0.7) },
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
  SOUTH = 0.243, // radians, the way that wall faces
  GROWN = 0.95; // metres between two of them up the wall
const ivyRows = groundAt =>
  IVY.flatMap(([x, z, high], k) =>
    Array.from({ length: Math.ceil(high / GROWN) }, (_, i) => {
      const aside = i ? 0.34 * Math.sin(k * 7 + i * 2.4) : 0;
      return [x + Math.cos(SOUTH) * aside, groundAt(x, z + 0.3) + i * GROWN, z - Math.sin(SOUTH) * aside, 1.15 - 0.08 * i, SOUTH];
    }),
  );

/** @returns {{ kind: string, x: number, z: number, size: number }[]} Every tree that stands here. */
export function greenTrees() {
  const random = mulberry32(131),
    rows = Object.entries(SINGLE).flatMap(([kind, [line, size]]) =>
      readMapLine(line).map(([x, z]) => ({ kind, x, z, size: size * (0.88 + 0.24 * random()) })),
    );
  for (const [x, z] of PITS) rows.push({ kind: 'maple', x, z, size: 0.36 + 0.08 * random() });
  for (const { points, apart, kinds, size, chance = 0.92 } of ROWS) {
    const [xs, zs] = [0, 1].map(axis => points.map(point => point[axis]));
    for (let x = Math.min(...xs) + apart / 3; x < Math.max(...xs); x += apart)
      for (let z = Math.min(...zs) + apart / 3; z < Math.max(...zs); z += apart) {
        const [px, pz] = [x + (random() - 0.5) * apart * 0.45, z + (random() - 0.5) * apart * 0.45],
          kind = kinds[Math.floor(random() * kinds.length)],
          tall = size[0] + (size[1] - size[0]) * random();
        // none at the very rim
        const isWithin = [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([dx, dz]) => insidePolygon(points, px + dx, pz + dz)); // prettier-ignore
        if (random() < chance && isWithin) rows.push({ kind, x: px, z: pz, size: tall });
      }
  }
  return rows;
}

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

/**
 * Stands the shrubs and the flowers.
 * @param {object} world As `createWorld` hands it to `build`.
 * @param {import('three').Group} world.worldGroup What they are added to. @param {object} world.land The ground they stand on, and its lamps' `uniforms`.
 * @param {number} world.seed What they are grown from. @param {object} world.sky Whose `wind` moves them.
 * @returns {(seconds: number) => void} What moves them in the wind.
 */
export function plantGreen({ worldGroup: group, land, seed, sky }) {
  const [a, b] = RAMP.line,
    // nothing leans over the ramp
    keepOff = Array.from({ length: 16 }, (_, i) => ({
      x: a[0] + ((b[0] - a[0]) * i) / 15,
      z: a[1] + ((b[1] - a[1]) * i) / 15,
      radius: 1.35,
    })),
    beds = new Map();
  // (not in the slabs' beds, where shrubs stand about the trunks)
  const rings = greenTrees()
    .filter(({ x, z }) => insidePolygon(GREEN, x, z))
    .map(({ x, z, size }) => ({ by: 'unmown', points: roundOutline(x, z, 0.55 + 0.8 * size) }));
  [...BEDS, ...rings].forEach(({ by, points }, i) => {
    for (const { names, rows } of plantBed(points, { layers: PLANTED[by], heightAt: land.groundAt, keepOff, seed: 7 + i * 13 })) {
      const key = names.join();
      if (!beds.has(key)) beds.set(key, { names, rows: [] });
      beds.get(key).rows.push(...rows);
    }
  });
  beds.set('ivy', { names: ['ivy', 'ivy'], rows: ivyRows(land.groundAt) });
  const uTime = { value: 0 },
    { shrubBatchMaterial, castMaterial } = createSmallPlants({ seed: seed * 41 + 3, uTime, ...sky?.wind?.uniforms }),
    { uNight, uLampMap, uLampRect, uLampColour } = land.uniforms;
  createPlantBeds({
    material: batch => putUnderLamps(shrubBatchMaterial(batch), { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD),
    casts: castMaterial,
    seed,
  }).standRows(group, [...beds.values()], { seenTo: 210 });
  return seconds => (uTime.value += seconds);
}
