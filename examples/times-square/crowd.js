/**
 * Who stays where in the square, and what stands there for them: carts, tables with red chairs, the line before the ticket booth, those who play to the
 * public in costumes nobody owns. Where each is, is an estimate from the map and common knowledge of the place.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { plushCostume } from 'roamwright/geometry/people/costume-heads.js';
import { tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';
import { redSteps } from './ground.js';

const rolled = createHash(41),
  hash = (which, salt) => rolled(which, salt, 0),
  TAKEN = 0.6, // of the chairs, with somebody on them
  QUEUE = 0.72, // metres between two who wait for tickets
  RED = [[0.5, 0.02, 0.025]],
  CHAIRS = { chair: 'slats', colour: 0xc01f24, form: 'square', size: 0.62, top: 0x8f9294, isStone: false, laid: 0.45 };

// Where groups of tables stand: the middle, how far they reach, how many, and one in so many under a parasol.
const TABLES = [
  { x: 19, z: -106, wide: 7, deep: 11, count: 15, shade: 5 },
  { x: 2, z: -56, wide: 5, deep: 8, count: 9, shade: 4 },
  { x: -8, z: 52, wide: 4, deep: 10, count: 9, shade: 4 },
  { x: -36, z: 112, wide: 6, deep: 10, count: 12, shade: 4 },
  { x: -61, z: 196, wide: 3, deep: 8, count: 6, shade: 3 },
];
const sets = TABLES.flatMap(({ x, z, wide, deep, count, shade }, group) => {
  const across = Math.max(2, Math.round(Math.sqrt((count * wide) / deep))),
    [sin, cos] = [Math.sin(0.49), Math.cos(0.49)]; // the way the avenue runs
  return Array.from({ length: count }, (_, i) => {
    const own = group * 50 + i,
      u = ((i % across) / (across - 1) - 0.5) * 2 * wide * 0.5 + (hash(own, 1) - 0.5) * 0.9,
      v = (Math.floor(i / across) / Math.max(1, Math.ceil(count / across) - 1) - 0.5) * deep + (hash(own, 2) - 0.5) * 0.9;
    return {
      ...{ kind: 'tables', x: x + u * cos - v * sin, z: z + u * sin + v * cos, yaw: hash(own, 3) * 3, pick: hash(own, 4) },
      ...{ seats: 2 + Math.floor(hash(own, 5) * 2.6), ...CHAIRS, shaded: i % shade === 0 },
    };
  });
});

const CARTS = [
  { x: 7, z: -73.6, yaw: -0.49, form: 'grill' },
  { x: 41.2, z: -95.2, yaw: -2.07, form: { base: 'rings', name: 'PRETZELS', paint: 0x24508c, trim: 0xf0d9a0 } },
  { x: -27.4, z: 92.4, yaw: -0.49, form: { base: 'grill', name: 'HALAL FOOD', roof: { high: 2.12, over: 0.3, paint: 0xd9c23a, hangs: 0.26, stripes: 14, second: 0x2f7d4a, posts: true } } }, // prettier-ignore
  { x: 1.4, z: 23.4, yaw: -0.49, form: { base: 'roaster', name: 'HOT NUTS' } },
  { x: -48.6, z: 32.6, yaw: 1.05, form: 'grill' },
  { x: -68, z: 163.4, yaw: 0.5, form: { base: 'wagon', name: 'COFFEE' } },
  { x: 42.4, z: -142.4, yaw: -0.8, form: { base: 'wagon', name: 'TICKETS TODAY', paint: 0xb3161c, trim: 0xf5efe0 }, isBooth: true },
]; // prettier-ignore

// Bollards along the kerbs of the plazas, where cars are to keep out.
const KERBS = ['60.4,-125.8 37.6,-83.6', '22.6,-62.4 -4.6,-17.4', '-1.6,18.4 -29.4,68.2', '-39.6,88.6 -66,136'];
const bollards = KERBS.flatMap(line => {
  const [[x0, z0], [x1, z1]] = readMapLine(line),
    many = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6);
  return Array.from({ length: many + 1 }, (_, i) => ({ kind: 'bollard', x: x0 + ((x1 - x0) * i) / many, z: z0 + ((z1 - z0) * i) / many }));
});

const BINS = [[31, -87], [15, -84], [9, -70], [-13, -13.6], [-1, 21.4], [-21, 74], [-41, 90], [-52, 150], [-70, 158]]; // prettier-ignore

/** The things, as rows for `placeThings`. */
export const things = [
  ...sets,
  ...sets.filter(({ shaded }) => shaded).map(({ x, z, yaw }) => ({ kind: 'parasol', x: x + 0.5, z: z + 0.3, yaw, colours: RED, sides: 8, reach: 1.5 })), // prettier-ignore
  ...CARTS.map(cart => ({ kind: 'cart', ...cart })),
  ...bollards,
  ...BINS.map(([x, z]) => ({ kind: 'bin', x, z })),
];

/** Where steam rises: over the carts, and from under the avenue. */
export const steam = [
  ...CARTS.filter(({ isBooth }) => !isBooth).map(({ x, z }) => ({ x: x - 0.5, y: 2.5, z, wide: 0.14, high: 1.9, seconds: 3, much: 0.8 })),
  ...[[47.6, -86.8], [14.2, -21.6], [-34, 61.8], [-58, 102.4]].map(([x, z]) => ({ x, y: 0, z, wide: 0.42, high: 4.2, seconds: 6.5, much: 1.1 })), // prettier-ignore
];

// One who plays to the public: where, which costume, and which way.
const PLAYERS = [
  { x: 30.4, z: -104, yaw: -0.4, role: 'beckon' },
  { x: 28.6, z: -103, yaw: 0.2, role: 'beckon' },
  { x: 35.4, z: -113.4, yaw: -2, role: 'beckon' },
  { x: 10.4, z: -52, yaw: 0.6, role: 'beckon' },
  { x: -15.4, z: 48, yaw: 2.4, role: 'beckon' },
  { x: -17, z: 49.6, yaw: 2, role: 'beckon' },
  { x: -46, z: 104, yaw: 0.9, role: 'beckon' },
  { x: 23.4, z: -91, yaw: 0.5, role: 'statue' },
];
/** The costumes, which nobody owns, for `createStreetLife`. */
export const characters = [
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
function queue() {
  const waiting = [];
  let left = 0.4;
  LINE.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = LINE[i],
      long = Math.hypot(x1 - x0, z1 - z0);
    for (; left < long; left += QUEUE * (0.8 + 0.5 * hash(waiting.length, 21))) {
      const share = left / long,
        own = waiting.length,
        isPair = hash(own, 23) < 0.35;
      waiting.push({
        ...{ x: x0 + (x1 - x0) * share + (hash(own, 25) - 0.5) * 0.3, z: z0 + (z1 - z0) * share + (hash(own, 27) - 0.5) * 0.3 },
        yaw: Math.atan2(x0 - x1, z0 - z1) + (isPair ? (hash(own, 29) < 0.5 ? 1.2 : -1.2) : (hash(own, 29) - 0.5) * 0.5),
        role: isPair ? 'talk' : hash(own, 31) < 0.4 ? 'phone' : 'wait',
      });
    }
    left -= long;
  });
  return waiting;
}

/**
 * @param {(x: number, z: number) => number} heightAt The ground's height, metres.
 * @returns {object[]} Who sits and stands where, for `createOpenWalkers`' `seats`.
 */
export const staying = heightAt => [
  ...redSteps.seats({ taken: 0.42, seed: 5 }),
  ...sets.flatMap(({ yaw, ...set }, table) =>
    tableSeats({ ...set, y: heightAt(set.x, set.z), turn: -yaw }).filter((_, i) => hash(table * 7 + i, 5) < TAKEN),
  ),
  ...queue(),
  ...CARTS.flatMap(({ x, z, yaw, isBooth }, cart) => [
    { x: x - Math.sin(yaw) * 0.95, z: z - Math.cos(yaw) * 0.95, yaw, role: 'sell' },
    ...(isBooth ? [] : [0.3, -0.5]).map((aside, i) => ({
      ...{
        x: x + Math.sin(yaw) * (1.15 + i * 0.4) + Math.cos(yaw) * aside,
        z: z + Math.cos(yaw) * (1.15 + i * 0.4) - Math.sin(yaw) * aside,
      },
      ...{ yaw: yaw + Math.PI + 0.2 * (hash(cart, i) - 0.5), role: 'buy' },
    })),
  ]),
  ...PLAYERS,
];

/** What people stop for: the towers of light at both ends, and those who play. */
export const sights = [
  ...[[45, 130, 70], [130, 215, 70], [215, 300, 65], [300, 370, 40]].map(([near, far, crowd]) => ({ x: -86, z: 200, up: 70, from: [near, far], crowd })), // prettier-ignore
  ...[[100, 180, 45], [180, 260, 40], [260, 340, 40]].map(([near, far, crowd]) => ({ x: 66, z: -250, up: 80, from: [near, far], crowd })), // prettier-ignore
  ...PLAYERS.map(({ x, z }) => ({ x, z, up: 0.2, from: [1.5, 3.4], crowd: 7 })),
];

/** Round things nobody walks through. */
export const blocks = [
  { x: 48.7, z: -128.6, r: 10.4 },
  ...sets.map(({ x, z }) => ({ x, z, r: 1 })),
  ...CARTS.map(({ x, z }) => ({ x, z, r: 1.7 })),
  ...PLAYERS.map(({ x, z }) => ({ x, z, r: 0.9 })),
  ...BINS.map(([x, z]) => ({ x, z, r: 0.6 })),
];
