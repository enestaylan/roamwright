/**
 * The main square with its pool, the round terrace behind it, the planted walk and the science fountain in its bowl of steps.
 * @module
 */
import { COPING } from 'roamwright/geometry/builder/city-surface.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { WATERS } from './data/map.js';
import { LEVELS } from './levels.js';

/** Where the statue stands: the middle of its plinth, metres. */
export const STATUE = { x: -30.3, z: 28.3, y: 0.4 };

/** Heights of the short turf and the pool coping beside the plinth, metres above the square. */
export const LAWN_TOP = STATUE.y - 0.025,
  POOL_LIP = 0.42;

const level = name => LEVELS.find(each => each.name === name),
  FANS = { surface: 'setts', colour: 0x999a9a, seed: 4, wear: 0.64, group: 'paving' },
  GREY = { width: 0.45, surface: 'granite', colour: 0x8d8c88, wear: 0.4 };

/** The courses turn with the promenade. The lower square has the same paving on the diagonal. */
export const PANELS = { ...FANS, seed: 5, turn: 0.048 };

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
    { ...PANELS, turn: PANELS.turn + Math.PI / 4, points: square.points, y: square.y, edge: { width: 0.35, colour: 0xb09d92 } },
    {
      ...FANS,
      seed: 6,
      turn: PANELS.turn - Math.PI / 4,
      points: terrace.points,
      y: terrace.y,
      edge: { width: 0.35, rise: 0.02, colour: 0x96938c },
    },
    { ...PANELS, points: walk.points, y: walk.y, edge: { width: 0.2, colour: 0xb09d92 } },
    ...bowl(),
    // the floor of the bowl lies over its rows, which are cut from the middle out
    { ...FANS, points: roundOutline(BOWL.x, BOWL.z, BOWL.first), y: science.y },
    ...apse(),
  ];
}

// The lip goes round the two lawns and on into the coping of the pool. The pale ribs between the beds
// are part of the same stone as the approach. The pool cuts the back to the shape of its recess.
function apse() {
  const { x, z, y } = STATUE,
    stone = { surface: 'granite', colour: 0xd7d0bf, wear: 0.32, y },
    front = (wide, deep) => [...roundOutline(x, z, wide, deep, 64).slice(32), [x + wide, z], [x + wide, z + 2.3], [x - wide, z + 2.3]],
    beds = [
      // Offsets from the centre of the plinth, out towards either lamp.
      '1.15,-0.78 1.46,-2.06 1.86,-1.92 2.22,-1.73 2.52,-1.51 2.8,-1.26 2.99,-1.03',
      '1.1,-0.63 3.08,-0.9 3.25,-0.61 3.34,-0.3 3.37,0.08 1.1,-0.07',
      '1.1,0.08 2.83,0.2 2.83,1.02 2.66,1.02',
      '1.1,0.25 2.36,1.02 1.1,1.02',
    ];
  return [
    { ...stone, colour: GREY.colour, points: front(3.8, 2.85), y: POOL_LIP },
    { ...stone, points: front(3.46, 2.51) },
    ...[-1, 1].flatMap(side =>
      beds.map(line => ({
        surface: 'grass',
        colour: 0x727842,
        wear: 0.36,
        y: LAWN_TOP,
        points: readMapLine(line).map(([out, along]) => [x + side * out, z + along]),
      })),
    ),
    {
      surface: 'flags',
      colour: 0xc6bdac,
      seed: 3,
      wear: 0.3,
      y,
      points: readMapLine('-31.9,24.7 -31.34,27.45 -31.34,29.5 -29.26,29.5 -29.26,27.45 -28.7,24.7'),
      meet: [x, 27.45, x, 24.7],
      meetY: level('square').y,
    },
  ];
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
      points: bentOutline(readMapLine(WATERS.square), { spacing: 0.82 }),
      y: 0,
      rise: POOL_LIP,
      depth: 0.6,
      full: 0.72,
      rim: { ...GREY, bank: { surface: 'granite', colour: 0x757778, crown: 0.12, rib: 0.029, mouth: 0.047 } },
      // Short bubblers behind the island and paired fans thrown in from the long sides.
      jets: [
        { x: -34.9, z: 30.8, high: 0.24, thick: 0.065, drops: 140 },
        { x: -25.7, z: 31.2, high: 0.29, thick: 0.068, drops: 150 },
        { x: -43.75, z: 32, toX: -40.6, toZ: 32.1, high: 1.32, thick: 0.028, drops: 260 },
        { x: -44.1, z: 38.1, toX: -41.2, toZ: 38.2, high: 1.24, thick: 0.029, drops: 260 },
        { x: -15.85, z: 33.3, toX: -19, toZ: 33.2, high: 1.28, thick: 0.028, drops: 260 },
        { x: -16.2, z: 39.3, toX: -19.1, toZ: 39.2, high: 1.22, thick: 0.029, drops: 260 },
      ],
      floor: { surface: 'tile', colour: 0x66858a, seed: 10, wear: 0.8 },
    },
    {
      points: bentOutline(readMapLine(WATERS.bubble), { spacing: 0.21 }),
      y: level('terrace').y,
      rise: 0.25,
      depth: 0.45,
      full: 0.62,
      floor: { surface: 'concrete', colour: 0x424d40, wear: 0.55 },
      rim: { ...GREY, width: 0.2, colour: 0x83817f, seed: COPING, nose: 0.009 },
      jets: [{ x: -30.8, z: 49.8, high: 0.45, thick: 0.16, drops: 320 }],
    },
    { points: readMapLine(WATERS.channel), y: level('walk').y, rise: 0.1, depth: 0.25, rim: { ...GREY, width: 0.25 } },
    {
      ...{ points: roundOutline(x, z, 6.1), y: level('science').y, rise: 0.4, depth: 0.55, rim: GREY },
      jets: [...ring(6, 2.3, 1.9), { x, z, high: 3.2, thick: 0.08, drops: 700 }],
    },
  ];
}
