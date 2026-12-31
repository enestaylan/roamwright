/**
 * The main square with its pool, the round terrace behind it, the planted walk and the science fountain in its bowl of steps.
 * @module
 */
import { COPING } from 'roamwright/geometry/builder/city-surface.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { RILL_BANKS } from './data/promenade.js';
import { WATERS } from './data/map.js';
import { CHEEK, LAWNS, TREADS } from './data/statue-ground.js';
import { LEVELS } from './levels.js';

/** Where the statue stands: the middle of its plinth, metres. */
export const STATUE = { x: -30.3, z: 28.3, y: 0.48 };

const level = name => LEVELS.find(each => each.name === name),
  FANS = { surface: 'setts', colour: 0x999a9a, seed: 4, wear: 0.64, group: 'paving' },
  SEATS = { surface: 'granite', colour: 0xc1c0c1, wear: 0.45 },
  BASIN_FLOOR = { surface: 'concrete', colour: 0x64684c, wear: 0.65 },
  PAVING = { surface: 'granite', colour: 0xbab9b7, wear: 0.48 },
  GREY = { width: 0.45, surface: 'granite', colour: 0x8d8c88, wear: 0.4 };

/** The courses turn with the promenade. The lower square has the same paving on the diagonal. */
export const PANELS = { ...FANS, seed: 5, turn: 0.048 };

// The bowl of the science fountain: rows of stone to sit on round its west and south, each a step up from the last.
/** The bowl of the science fountain: its middle, where its first row begins, how deep and high each is, how many, and its ends in half turns from the east on over the south. */
export const BOWL = { x: -38, z: 135, first: 6.7, deep: 1.03, high: 0.17, rows: 9, from: 0.12, to: 1.18 }; // the ends in half turns from the south-east on to the north-west
/** The low wall with flowers in it round the bowl's highest row: `inner` metres from the middle, `deep` and `high`; its `ends` in half turns, and the `way` left between them. */
export const BOWL_WALL = { inner: 15.94, deep: 1, high: 0.45, way: [1.02, 1.08], ends: [[0.14, 1.02], [1.08, 1.175]] }; // prettier-ignore
/**
 * The wall round the forecourt between the bowl and the science faculty, as the satellite picture of 2026 shows it: `inner` metres from the bowl's middle, `ends` in half turns.
 * Before the travertine screen it holds a strip of red leaves (south-middle 38), before the portico it is a wall to sit on (54), and between the two is the way through.
 */
export const COURT_WALL = {
  ...{ inner: 22, high: 0.55 },
  bed: { deep: 1, ends: [1.09, 1.51] },
  seat: { thick: 0.46, ends: [0.58, 1.035] },
};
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
    ...SEATS,
    ...{ points: sector(first + row * deep), y: y + row * high },
  }));
}

// East and north of the bowl its floor goes on with the ground, slabs in the same rings as the rows, to a pale border against the setts (south-middle 14, 15).
function floorRings() {
  const { x, z, first, deep, rows } = BOWL,
    ring = r => roundOutline(x, z, r, r, 96).concat([[x + r, z]]),
    slabs = Array.from({ length: rows }, (_, i) => ({
      ...{ ...PAVING, line: ring(first + (i + 0.5) * deep), width: deep, follows: true },
      edge: { width: 0.012, surface: 'granite', colour: 0x86847e },
    }));
  return [...slabs, { ...SEATS, line: ring(first + rows * deep + 0.17), width: 0.34, follows: true, edge: false }];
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
    { ...PANELS, points: walk.points, y: walk.y },
    ...RILL_BANKS,
    // Unframed fans run out from the seats as far as the plane trees (south-middle 14–16).
    { ...FANS, points: readMapLine('-35,120 -17.5,120.8 -16.2,145 -27.6,150 -36,144') },
    ...floorRings(),
    ...bowl(),
    // the floor of the bowl lies over its rows, which are cut from the middle out
    { ...PAVING, points: roundOutline(BOWL.x, BOWL.z, BOWL.first), y: science.y },
    // the apse of the statue bites into the pool, three steps up from the square
    ...apse(),
  ];
}

const COPING_STONE = { ...GREY, width: 0.23, seed: COPING, nose: 0.009, y: 0.47, colour: 0x747881 },
  RIBS = { ...PAVING, y: 0.42, colour: 0xb2b3b5, edge: COPING_STONE },
  TURF = { surface: 'grass', y: 0.404, colour: 0x404f27, wear: 0.32 },
  LANDING = { ...PAVING, colour: 0x999b99 };

function apse() {
  const { x, z, y } = STATUE,
    side = (line, sign) => readMapLine(line).map(([d, at]) => [x + sign * d, at + (at - 26.6) * sign * d * 0.03]),
    // The back is cut by the pool, including at its two returns.
    flank = sign => [...side(CHEEK, sign), [x + sign * 3.3, z + 2]],
    bank = { ...RIBS, points: [...flank(-1), ...flank(1).reverse(), [x + 1.48, 26.57], [x - 1.48, 26.57]] },
    beds = LAWNS.flatMap(line => [-1, 1].map(sign => ({ ...TURF, points: side(line, sign) }))),
    steps = TREADS.map(({ step, profile }) => {
      const half = readMapLine(profile),
        edge = sign => half.map(([d, along]) => [x + sign * d, z + along]);
      return { ...LANDING, y: (y * step) / 3, points: [...edge(-1), ...edge(1).reverse()] };
    });
  return [bank, ...beds, ...steps];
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
    {
      points: readMapLine(WATERS.channel),
      y: level('walk').y,
      rise: 0.1,
      depth: 0.25,
      rim: { ...GREY, width: 0.25, nose: 0.012, colour: 0x808088 },
    },
    {
      ...{ points: roundOutline(x, z, 6.1), y: level('science').y, rise: 0.03, depth: 0.55, rim: GREY },
      floor: BASIN_FLOOR,
      jets: [...ring(6, 2.3, 1.9), { x, z, high: 3.2, thick: 0.08, drops: 700 }],
    },
  ];
}
