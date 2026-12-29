/**
 * Who stays where in the square, and what stands there for them: carts, tables with red chairs, the line before the ticket booth, those who play to the
 * public in costumes nobody owns. Where each is, is an estimate from the map and common knowledge of the place.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { plushCostume } from 'roamwright/geometry/people/costume-heads.js';
import { tableGroups, tableGuests } from 'roamwright/geometry/towns/table-groups.js';
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';
import { atCart, waitingLine } from 'roamwright/geometry/towns/who-waits.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { redSteps } from './ground.js';
import { atWork, goods, standing } from './pavement.js';

const RED = [[0.5, 0.02, 0.025]],
  CHAIRS = { chair: 'slats', colour: 0xc01f24, form: 'square', size: 0.62, top: 0x8f9294, isStone: false, laid: 0.45 };

// Where groups of tables stand: the middle, how far they reach, how many, and one in so many under a parasol.
const TABLES = [
  { x: 19, z: -106, wide: 7, deep: 11, count: 15, shade: 5 },
  { x: -0.5, z: -57.3, wide: 5, deep: 8, count: 9, shade: 4 },
  { x: -8, z: 52, wide: 4, deep: 10, count: 9, shade: 4 },
  { x: -36, z: 112, wide: 6, deep: 10, count: 12, shade: 4 },
  { x: -61, z: 196, wide: 3, deep: 8, count: 6, shade: 3 },
];
// Their rows run as the avenue does.
const { tables, parasols } = tableGroups(TABLES, { turn: 0.49, set: CHAIRS, parasol: { colours: RED, sides: 8, reach: 1.5 } });

const CARTS = [
  { x: 7, z: -73.6, yaw: -0.49, queue: 4, form: 'grill' },
  { x: 41.2, z: -95.2, yaw: -2.07, queue: 3, form: { base: 'rings', name: 'PRETZELS', paint: 0x24508c, trim: 0xf0d9a0 } },
  { x: -27.4, z: 92.4, yaw: -0.49, queue: 6, form: { base: 'grill', name: 'HALAL FOOD', roof: { high: 2.12, over: 0.3, paint: 0xd9c23a, hangs: 0.26, stripes: 14, second: 0x2f7d4a, posts: true } } }, // prettier-ignore
  { x: 1.4, z: 23.4, yaw: -0.49, form: { base: 'roaster', name: 'HOT NUTS' } },
  { x: -48.6, z: 32.6, yaw: 1.05, form: 'grill' },
  { x: -68, z: 163.4, yaw: 0.5, form: { base: 'wagon', name: 'COFFEE' } },
  { x: 42.4, z: -142.4, yaw: -0.8, form: { base: 'wagon', name: 'TICKETS TODAY', paint: 0xb3161c, trim: 0xf5efe0 }, isBooth: true },
]; // prettier-ignore

// Bollards along the kerbs of the plazas, where cars are to keep out.
const KERBS = ['60.4,-125.8 37.6,-83.6', '22.6,-62.4 -4.6,-17.4', '-1.6,18.4 -29.4,68.2', '-39.6,88.6 -66,136'];
const bollards = KERBS.flatMap(line => placesAlong(readMapLine(line), 1.6)).map(({ x, z }) => ({ kind: 'bollard', x, z }));

const BINS = [[31, -87], [15, -84], [9, -70], [-13, -13.6], [-1, 21.4], [-21, 74], [-41, 90], [-52, 150], [-70, 158]]; // prettier-ignore

/** The things, as rows for `placeThings`. */
export const things = [
  ...goods,
  ...tables,
  ...parasols,
  ...CARTS.map(({ queue: _queue, ...cart }) => ({ kind: 'cart', ...cart })),
  ...bollards,
  ...BINS.map(([x, z]) => ({ kind: 'bin', x, z })),
];

/** Where steam rises: over the carts, and from under the avenue. */
export const steam = [
  ...CARTS.filter(({ isBooth }) => !isBooth).map(({ x, z }) => ({ x: x - 0.5, y: 2.5, z, wide: 0.14, high: 1.9, seconds: 3, much: 0.8 })),
  ...[[47.6, -86.8], [10.2, -21.6], [-34, 61.8], [-58, 102.4]].map(([x, z]) => ({ x, y: 0, z, wide: 0.42, high: 4.2, seconds: 6.5, much: 1.1 })), // prettier-ignore
  { x: 1.7, y: 3, z: -22.6, wide: 0.5, high: 6, seconds: 7, much: 1.5 },
];

/** Where a siren goes by behind the houses, now and then. */
export const SIRENS = [[90, 3, -30], [-120, 3, 60], [40, 3, 190], [-10, 3, -260]]; // prettier-ignore

/** Pigeons, where there is something to peck. */
export const flocks = [[21, -91, 26, 5], [5, -66, 18, 4], [-3, -9, 16, 4], [-14, 60, 22, 5], [-44, 118, 18, 5]].map(([x, z, count, reach]) => ({ x, z, count, reach })); // prettier-ignore

// One who plays to the public: where, which costume, and which way.
const PLAYERS = [
  { x: 30.4, z: -104, yaw: -0.4, role: 'beckon' },
  { x: 28.6, z: -103, yaw: 0.2, role: 'beckon' },
  { x: 32.6, z: -108.6, yaw: -2, role: 'beckon' },
  { x: 7.6, z: -43.6, yaw: 0.6, role: 'beckon' },
  { x: -15.4, z: 48, yaw: 2.4, role: 'beckon' },
  { x: -17, z: 49.6, yaw: 2, role: 'beckon' },
  { x: -42, z: 102, yaw: 0.9, role: 'beckon' },
  { x: 23.4, z: -91, yaw: 0.5, role: 'statue' },
];
/** The costumes, which nobody owns, for `createStreetLife`. */
export const characters = [
  ...tradesOf('police officer', 'officer in the cold', 'ticket seller'),
  plushCostume({ name: 'blue bear', colour: 0x2f6fc0, ears: 'round', face: 0xf0e4c8 }),
  plushCostume({ name: 'red imp', colour: 0xb3262c, ears: 'horns', trim: 0xe8c65a, snout: 0.2, eyes: 0.055 }),
  plushCostume({ name: 'pale hare', colour: 0xdfd6c6, ears: 'long', face: 0xf3b9c4, snout: 0.7 }),
  plushCostume({ name: 'green gill', colour: 0x3d9a55, ears: 'fin', trim: 0xf08a24, face: 0xd9ecb0, snout: 0.9 }),
  {
    ...{ name: 'silver lady', fem: true, does: ['statue'], skin: 0xa9b0b6, hairStyle: 'bob' },
    wears: [
      { cut: 'shoes', colour: 0xa0a7ad, kind: 'flat', worn: 0 },
      { cut: 'dress', colour: 0xaab1b8, worn: 0 },
    ],
    has: [],
  },
];

// The line for tickets, to and fro beside the steps.
const LINE = readMapLine('41.3,-141.2 39.4,-138.6 33.4,-121.6 32,-122.2 38,-140.2 36.6,-140.8 30.6,-122.8');
/**
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {object[]} Who sits and stands where, for `createOpenWalkers`' `seats`.
 */
export const staying = heightAt => [
  ...redSteps.seats({ taken: 0.42, seed: 5 }),
  ...tableGuests(tables, { heightAt, taken: 0.6 }),
  ...waitingLine(LINE),
  ...CARTS.flatMap(({ isBooth, queue, ...cart }, seed) => atCart(cart, { seed, queue, ...(isBooth && { buyers: [] }) })),
  ...PLAYERS,
  ...atWork,
];

/** What people stop for: the towers of light at both ends, and those who play. */
export const sights = [
  ...[[45, 130, 70], [130, 215, 70], [215, 300, 65], [300, 370, 40]].map(([near, far, crowd]) => ({ x: -86, z: 200, up: 70, from: [near, far], crowd })), // prettier-ignore
  ...[[100, 180, 45], [180, 260, 40], [260, 340, 40]].map(([near, far, crowd]) => ({ x: 66, z: -250, up: 80, from: [near, far], crowd })), // prettier-ignore
  ...PLAYERS.map(({ x, z }) => ({ x, z, up: 0.2, from: [1.5, 3.4], crowd: 7 })),
];

/** Round things nobody walks through. */
export const blocks = [
  ...standing,
  { x: 48.7, z: -128.6, r: 10.4 },
  ...tables.map(({ x, z }) => ({ x, z, r: 1 })),
  ...CARTS.map(({ x, z }) => ({ x, z, r: 1.7 })),
  ...PLAYERS.map(({ x, z }) => ({ x, z, r: 0.9 })),
  ...BINS.map(([x, z]) => ({ x, z, r: 0.6 })),
];
