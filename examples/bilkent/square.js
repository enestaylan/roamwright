/**
 * The main square with its pool, the round terrace behind it, the planted walk and the science fountain in its bowl of steps.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { WATERS } from './data/map.js';
import { LEVELS } from './levels.js';

/** Where the statue stands: the middle of its plinth, metres. */
export const STATUE = { x: -30.3, z: 28.3, y: 0.48 };

const level = name => LEVELS.find(each => each.name === name),
  FANS = { surface: 'setts', colour: 0x9c948b, seed: 4, wear: 0.45, group: 'paving' },
  BAND = { surface: 'granite', colour: 0xb09d92, wear: 0.35, group: 'paving' },
  GREY = { width: 0.45, surface: 'granite', colour: 0x8d8c88, wear: 0.4 };

// Panels of setts laid in fans between smooth bands, over a rectangle turned with the square.
const EVERY = 2.6, // metres from band to band
  WIDE = 0.35;
function panels({ from: [x0, z0], to: [x1, z1], lean, y }) {
  const at = (x, z) => [x - (z - z0) * lean, z + (x - x0) * lean],
    strip = (ax, az, bx, bz) => ({ ...BAND, y, points: [at(ax, az), at(ax, bz), at(bx, bz), at(bx, az)] }),
    count = (from, to) => Array.from({ length: Math.floor((to - from) / EVERY) + 1 }, (_, i) => from + i * EVERY);
  return [
    ...count(x0, x1).map(x => strip(x - WIDE / 2, z0, x + WIDE / 2, z1)),
    ...count(z0, z1).map(z => strip(x0, z - WIDE / 2, x1, z + WIDE / 2)),
  ];
}

// The bowl of the science fountain: rows of stone to sit on round its west and south, each a step up from the last.
/** The bowl of the science fountain: its middle, where its first row begins, how deep and high each is, how many, and its ends in half turns from the east on over the south. */
export const BOWL = { x: -38, z: 135, first: 8.6, deep: 0.82, high: 0.17, rows: 9, from: 0.12, to: 1.18 }; // the ends in half turns from the south-east on to the north-west
const BENDS = 72; // pieces its curve is cut into: some 0.6 m, which no eye finds corners in
function bowl() {
  const { x, z, first, deep, high, rows, from, to } = BOWL,
    y = level('science').y,
    sector = r => [
      [x, z],
      ...Array.from({ length: BENDS + 1 }, (_, i) => {
        const turn = (from + ((to - from) * i) / BENDS) * Math.PI;
        return [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
      }),
    ];
  return Array.from({ length: rows }, (_, i) => rows - i).map(row => ({
    ...{ surface: 'granite', colour: 0xa39e95, wear: 0.45, group: undefined },
    ...{ points: sector(first + row * deep), y: y + row * high },
  }));
}

/** @returns {object[]} Areas for `layGround`, over those of the campus. */
export function squareAreas() {
  const [square, terrace, walk, science] = ['square', 'terrace', 'walk', 'science'].map(level);
  return [
    { ...FANS, points: square.points, y: square.y, edge: { width: 0.35, colour: 0xb09d92 } },
    ...panels({ from: [-52, 13], to: [-9.5, 25.6], lean: 0.055, y: square.y }),
    { ...FANS, points: terrace.points, y: terrace.y, edge: { width: 0.35, rise: 0.02, colour: 0x96938c } },
    ...panels({ from: [-52, 57.5], to: [-13, 63], lean: 0.055, y: terrace.y }),
    { ...FANS, points: walk.points, y: walk.y, seed: 3, edge: { width: 0.2, colour: 0xb09d92 } },
    ...bowl(),
    // the floor of the bowl lies over its rows, which are cut from the middle out
    { ...FANS, points: roundOutline(BOWL.x, BOWL.z, BOWL.first), y: science.y },
    // the apse of the statue bites into the pool, three steps up from the square
    ...apse(),
  ];
}
function apse() {
  const { x, z, y } = STATUE,
    slab = (half, back, up) => ({
      ...{ surface: 'granite', colour: 0xa9a39a, wear: 0.35, y: up },
      points: [[x - half, z - back], [x - half, z + 2], [x + half, z + 2], [x + half, z - back]], // prettier-ignore
    });
  return [3, 2, 1].map(step => slab(1.6, 1.7 + step * 0.34 - 0.34, (y / 3) * (4 - step)));
}

/** @returns {object[]} Pools, as `basinArea` takes them. */
export function squareBasins() {
  const { x, z } = BOWL,
    ring = (count, r, high) =>
      Array.from({ length: count }, (_, i) => {
        const turn = (i / count) * 2 * Math.PI;
        return { x: x + Math.cos(turn) * r, z: z + Math.sin(turn) * r, high, thick: 0.05, drops: 380 };
      });
  return [
    {
      points: bentOutline(readMapLine(WATERS.square)),
      y: 0,
      rise: 0.42,
      depth: 0.6,
      full: 0.72,
      rim: GREY,
      floor: { surface: 'tile', colour: 0x8aa6a2, seed: 10, wear: 0.8 },
    },
    {
      points: bentOutline(readMapLine(WATERS.bubble), { spacing: 0.25 }),
      y: level('terrace').y,
      rise: 0.4,
      depth: 0.5,
      rim: GREY,
      jets: [{ x: -30.8, z: 49.8, high: 0.45, thick: 0.16, drops: 320 }],
    },
    { points: readMapLine(WATERS.channel), y: level('walk').y, rise: 0.1, depth: 0.25, rim: { ...GREY, width: 0.25 } },
    {
      ...{ points: roundOutline(x, z, 6.1), y: level('science').y, rise: 0.4, depth: 0.55, rim: GREY },
      jets: [...ring(6, 2.3, 1.9), { x, z, high: 3.2, thick: 0.08, drops: 700 }],
    },
  ];
}
