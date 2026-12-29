/**
 * What lies round the campus: dry steppe in patches with fields and planted plots on it, tracks, the avenue going off over it, and blocks of flats of the city a kilometre off.
 * The avenue is the map's; the patches, the tracks and where the blocks stand are made up after what one sees from the campus.
 * @module
 */
import { countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildFarFlats } from 'roamwright/geometry/towns/far-flats.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { ROADS } from './data/map.js';

/** The campus's own land, metres: laid finely, down to past the avenue behind the art faculty. */
export const LAND = { x0: -416, z0: -416, x1: 416, z1: 480 };
const INNER = 416, // where the country begins
  OUTER = 1640, // how far out something may lie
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

const roads = ROADS.map(({ line, width }) => ({ width, line: readMapLine(line) })),
  isOut = ([x, z], spare = 0) => Math.max(Math.abs(x), z - (LAND.z1 - INNER), -z) > INNER + spare;

const patches = countryPatches({ seed: 61, count: 84, near: INNER + 60, far: OUTER - 200, grounds: GROUNDS });

const TRACKS = [
  '430,-300 560,-420 700,-470 860,-640 1010,-690 1240,-880 1500,-930',
  '700,-470 760,-300 900,-160 930,40 1080,210 1130,430',
  '-430,-330 -560,-380 -640,-540 -820,-650 -900,-860 -1120,-1010',
  '-640,-540 -590,-720 -660,-930 -600,-1180',
  '430,330 590,420 640,600 820,700 900,930',
];

/** @param {number[]} point `[x, z]` @returns {boolean} Whether it lies past the campus's own land. */
export const isBeyond = point => isOut(point);

/** @returns {object[]} The areas of the country round the campus's own land, as `round` of `createLaidLand` takes them. */
export const countryAreas = () => [
  ...patches,
  ...TRACKS.map(line => ({ surface: 'unpaved', colour: 0xa99a7e, wear: 0.5, line: readMapLine(line), width: 5 })),
];

/** @returns {object[]} Trees that stand out there, as `countryTrees` gives them: in the planted plots, along the avenue, and here and there one alone. */
export const treesAround = () =>
  countryTrees({
    ...{ seed: 17, reach: OUTER, roads, planted: patches.filter((_, i) => i % GROUNDS.length === PLANTED) },
    inside: (x, z) => !isOut([x, z], 10) || HOUSES.some(({ line }) => insidePolygon(readMapLine(line), x, z)),
  });

// Quarters of flats on the rises about: the middle of each, how far it spreads, how many blocks, of how many storeys.
const QUARTERS = [
  { x: -1280, z: 420, over: [210, 420], count: 26, storeys: [9, 15] },
  { x: -420, z: -1420, over: [480, 130], count: 20, storeys: [8, 17] },
  { x: 900, z: -1330, over: [330, 170], count: 12, storeys: [5, 12] },
  { x: 1150, z: 640, over: [300, 300], count: 20, storeys: [4, 7] },
  { x: -300, z: 1360, over: [560, 160], count: 18, storeys: [6, 14] },
];

/**
 * Builds the blocks of flats.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces @param {(x: number, z: number) => number} groundAt
 */
export const buildQuarters = (faces, groundAt) => buildFarFlats(faces, { quarters: QUARTERS, groundAt, seed: 29 });
