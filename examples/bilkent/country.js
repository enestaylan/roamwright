/**
 * What lies round the campus: dry steppe in patches with fields and planted plots on it, the map's roads, woods and houses (`outskirts.js`), and blocks of flats past what the map was
 * asked for. The patches and where those blocks stand are made up after what one sees from the campus.
 * @module
 */
import { countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildFarFlats } from 'roamwright/geometry/towns/far-flats.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { FAR_ROADS, PLAIN, ROUND_ROADS, cityAreas, farWoods } from './outskirts.js';

/** The campus's own land, metres: laid finely, down to past the dormitories. */
export const LAND = { x0: -416, z0: -416, x1: 416, z1: 736 };
const INNER = 416, // where the country begins
  OUTER = 2340, // how far out something may lie
  // straw, thin green after rain, bare clay, stubble, stony ground, young pines set in rows
  GROUNDS = [
    { surface: 'grass', colour: 0xa3966a, wear: 0.7 },
    { surface: 'grass', colour: 0x86855a, wear: 0.6 },
    { surface: 'soil', colour: 0x8f7859, wear: 0.5 },
    { surface: 'grass', colour: 0xb3a272, wear: 0.4 },
    { surface: 'unpaved', colour: 0x9b8f7a, wear: 0.6 },
    { surface: 'grass', colour: 0x5f6a42, wear: 0.6 },
  ],
  PLANTED = GROUNDS.length - 1;

const roads = [...ROUND_ROADS, ...FAR_ROADS],
  isOut = ([x, z], spare = 0) => Math.max(Math.abs(x), z - (LAND.z1 - INNER), -z) > INNER + spare;

const patches = countryPatches({ seed: 61, count: 150, near: INNER + 60, far: OUTER - 200, grounds: GROUNDS });

/** @param {number[]} point `[x, z]` @returns {boolean} Whether it lies past the campus's own land. */
export const isBeyond = point => isOut(point);

// The campus's own grass runs on past the land that is laid finely, to a border that wanders as the scrub does: farthest in the north, round the market.
const BELT = { colour: 0x666a4b, straw: 0x7d7a54, every: 24 }; // of the grass within, and what it goes over into
function belt(out) {
  const { x0, x1, z0, z1 } = LAND,
    sides = [[x0, z0, x1, z0, 0, -1, 2.1], [x1, z0, x1, z1, 1, 0, 0.9], [x1, z1, x0, z1, 0, 1, 1], [x0, z1, x0, z0, -1, 0, 0.8]]; // prettier-ignore
  return sides.flatMap(([ax, az, bx, bz, nx, nz, far], side) => {
    const count = Math.round(Math.hypot(bx - ax, bz - az) / BELT.every);
    return Array.from({ length: count }, (_, i) => {
      const t = i / count,
        wave = 1 + 0.3 * Math.sin(i * 0.9 + side) + 0.24 * Math.sin(i * 0.37 + side * 2 + out) + 0.12 * Math.sin(i * 2.3),
        away = out * far * wave;
      return [ax + (bx - ax) * t + nx * away, az + (bz - az) * t + nz * away];
    });
  });
}

/** @returns {object[]} The areas of the country round the campus's own land, as `round` of `createLaidLand` takes them. */
export const countryAreas = () => [
  ...patches,
  { points: belt(105), surface: 'grass', colour: BELT.straw, wear: 0.6, seed: 4 },
  { points: belt(66), surface: 'grass', colour: BELT.colour, wear: 0.5, seed: 4 },
  ...cityAreas(),
];

let around = null;
/** @returns {object[]} Trees that stand out there, as `countryTrees` gives them: in the planted plots, along the avenue, and here and there one alone. */
export const treesAround = () => (around ??= standAround());
function standAround() {
  const outlines = [...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)].map(points => ({
    points,
    x: points[0][0],
    z: points[0][1],
    long: Math.max(...points.map(([x, z]) => Math.hypot(x - points[0][0], z - points[0][1]))) + 3,
  }));
  return countryTrees({
    ...{ seed: 17, reach: OUTER, roads, alone: 420 },
    planted: [...patches.filter((_, i) => i % GROUNDS.length === PLANTED), ...farWoods().map(points => ({ points }))],
    inside: (x, z) =>
      !isOut([x, z], 10) || outlines.some(house => Math.hypot(x - house.x, z - house.z) < house.long && insidePolygon(house.points, x, z)),
  });
}

// Quarters of flats on the rises about: the middle of each, how far it spreads, how many blocks, of how many storeys.
const QUARTERS = [
  { x: -1980, z: 420, over: [240, 700], count: 30, storeys: [9, 15] },
  { x: -1850, z: -1500, over: [260, 500], count: 20, storeys: [6, 14] },
  { x: -300, z: 2140, over: [900, 160], count: 30, storeys: [8, 17] },
  { x: 2150, z: 700, over: [140, 700], count: 22, storeys: [5, 14] },
];

/**
 * Builds the blocks of flats.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {(x: number, z: number) => number} groundAt
 */
export const buildQuarters = (faces, groundAt) => buildFarFlats(faces, { quarters: QUARTERS, groundAt, seed: 29 });
