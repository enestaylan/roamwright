/**
 * Karaköy, between the hill and the water: the quay, the square at the head of the bridge, the old merchants' blocks west of it and the banks east. The shore,
 * the bridge and the streets that lead down are the map's; it holds no house here, so the blocks, the lanes between them and every height are
 * estimates from the common knowledge of the place, good to some ten metres.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BRIDGES, NORTH_SHORE } from '../galata-ground/map.js';
import { WORN } from './fronts.js';

/** Metres over the sea: the quay, and the roadway of the bridge with the square it comes from. */
export const LEVELS = Object.freeze({ quay: 1.5, bridge: 6.5 });
const BED = -3.2; // metres, of the harbour along its quays
/** The land that is laid stone by stone, from behind the tower's hill down to the water, metres. */
export const NEAR = Object.freeze({ x0: -256, z0: -256, x1: 256, z1: 448 });

const setts = (name, width, line) => ({ ...(name && { name }), width, surface: 'setts', line: readMapLine(line) });
/** The streets that the map leaves out. */
export const STREETS_BELOW = [
  setts('Fermeneciler Caddesi', 7.4, '-240,352 -190,360 -110,362 30,362'),
  setts('Kemankeş Caddesi', 8, '92,351 144,347 194,336 256,318'),
  ...['-150,322 -150,392', '-75.5,320 -75.5,397.8', '-4,324 -4,397.8', '144,292 144,421.4', '194,288 194,407'].map(line =>
    setts('', 5.6, line),
  ),
];

const [HEAD, FAR_END] = readMapLine(BRIDGES.galata.line),
  AWAY = Math.hypot(FAR_END[0] - HEAD[0], FAR_END[1] - HEAD[1]),
  [ax, az] = [(FAR_END[0] - HEAD[0]) / AWAY, (FAR_END[1] - HEAD[1]) / AWAY],
  half = BRIDGES.galata.width / 2;

/**
 * A place by where it lies about the bridge.
 * @param {number} along - Metres out over the water from its head, or a share of the whole bridge.
 * @param {number} out - Metres to the right of who walks out.
 * @param {boolean} [isShare] - Whether `along` is a share.
 * @returns {number[]} `[x, z]`.
 */
export function byBridge(along, out, isShare = false) {
  const far = isShare ? along * AWAY : along;
  return [HEAD[0] + ax * far - az * out, HEAD[1] + az * far + ax * out];
}
/** The square before the bridge, at its level, and its way on to it. */
export const HEAD_SQUARE = [byBridge(0, half), byBridge(-75, half), [30, 345], [36, 333], [84, 327], [96, 334], [96, 350], byBridge(-75, -half), byBridge(0, -half)]; // prettier-ignore

/** The last of the way on to the bridge, walled over the quay, and the metres behind the bridge's head where it begins. */
export const CAUSEWAY = { from: -46, outline: [byBridge(0, half), byBridge(-46, half), byBridge(-46, -half), byBridge(0, -half)] };
// Two flights lead down from it to the quay, each from a landing of its own beside it.
const LANDINGS = [1, -1].map(side => ({ side, at: [-34.5, -31.5], out: [half * side, (half + 2.6) * side] }));
const PROUD = 0.08; // metres
const stands = LEVELS.bridge + 0.15; // metres over the sea, its two walks
/** Those landings, as areas of the ground. */
export const STAIR_HEADS = LANDINGS.map(({ side, at: [a, b], out: [p, q] }) => {
  const points = [byBridge(a, p), byBridge(b, p), byBridge(b, q), byBridge(a, q)];
  return { points: side > 0 ? points : points.reverse(), y: stands, group: 'head', surface: 'granite', colour: 0x8f8c86 };
});
/** The flights themselves. */
export const QUAY_STAIRS = LANDINGS.map(({ side, at: [, b] }) => ({
  ...{ from: byBridge(b, side * (half + 1.3)), to: byBridge(b + 9.6, side * (half + 1.3)), y0: stands, width: 2.4, steps: 29 },
  ...{ rail: { at: [side > 0 ? 1 : 0] } },
}));
/** Its walls over the quay with their railings: lines with the drop to their right, and where they are open. */
export const HEAD_WALLS = LANDINGS.flatMap(({ side, at, out }) => {
  // a hand's breadth before the ground's own sides
  const [p, q] = out.map(metres => metres + side * PROUD),
    [a, b] = [at[0] - PROUD, at[1] + PROUD],
    [first, last] = [byBridge(CAUSEWAY.from, p), byBridge(0, p)],
    round = [byBridge(a, p), byBridge(a, q), byBridge(b, q)],
    open = [a - CAUSEWAY.from, b - CAUSEWAY.from];
  return side > 0
    ? [{ line: [first, last], open: [open] }, { line: round, open: [] }]
    : [{ line: [last, first], open: [open.map(at => -CAUSEWAY.from - at).reverse()] }, { line: round.reverse(), open: [] }]; // prettier-ignore
});

/** The roadway over the square, from the streets that meet there on to the bridge. */
export const ROADWAY = [byBridge(0, 17.4), byBridge(-47, 17.4), [30.5, 362], [29.3, 333], [20, 330.5], [20, 319], [40, 312], [62, 303], [90, 318], [91, 334], byBridge(-64, -17.4), byBridge(0, -17.4)]; // prettier-ignore

/** The shore as far as it is laid finely, west to east. */
export const QUAY_LINE = readMapLine(NORTH_SHORE).filter(([x, z]) => x > -290 && x < 312 && z > 340);
const BEHIND = readMapLine('256,384 248,388 190,409 140,423 97,428 62,398 -8,398 -80,398 -163,392 -198,386 -290,378');
/** The paving of the quay: all from the edge to the houses. */
export const QUAY = [...QUAY_LINE, ...BEHIND];
/** The open ground under the trees between the square and the banks. */
export const GROVE_GROUND = readMapLine('81,363 96,350 99,357 103,426 97,428 62,398');

/**
 * How the ground is worked here: from the quay it climbs gently to the foot of the hill, and the square is level.
 * @param {(x: number, z: number) => number} shoreAt Metres from the shore.
 * @returns {object[]} `grades` of `createLaidLand`.
 */
export const gradesBelow = shoreAt => [
  {
    points: readMapLine('-300,326 -120,329 40,336 100,330 256,300 300,310 300,460 -300,460'),
    // under the water it is as deep as the bed there
    y: (x, z) => (shoreAt(x, z) < 0 ? BED : Math.min(LEVELS.bridge, LEVELS.quay + 0.1 * Math.max(0, shoreAt(x, z) - 22))),
    blend: 52,
  },
  {
    points: [byBridge(CAUSEWAY.from + 4, half), ...HEAD_SQUARE.slice(2, -2), byBridge(CAUSEWAY.from + 4, -half)],
    y: LEVELS.bridge,
    blend: 24,
    firm: true,
  },
];

const HAN = {
  ...{
    like: 'apartment',
    ...WORN,
    roof: 'hip',
    grounds: [['shop', 1]],
    frames: [0x4a3a2c, 0x39453f, 0xd9d6cc],
    bays: { windows: [1], at: 'middle', depth: 0.5, foot: 'brackets' },
  },
  walls: [['stone', [0xb7a98e, 0xa79a82, 0xc4b699]], ['render', [0xd2bd94, 0xc79a78, 0xbfb7a6]], ['render', [0xa9b2a4, 0xcdbfa2, 0xb98a72]], ['brick', [0x9a5f48, 0xa87358]]], // prettier-ignore
  ...{
    extras: { awnings: 0.55, coolers: 0.45, oriels: 0.12, balconies: 0.08 },
    walling: { arch: 0.7, over: ['surround', 'lintel'], courses: 0.2, quoins: 0.5 },
  },
};
const HANS = [
    // the merchants' hans: stone and plaster, round heads over tall windows, a workshop in every door below
    { weight: 4, use: 'shop', style: HAN, ages: [100, 150], storeys: [2, 4] },
    {
      weight: 3,
      use: 'home',
      style: { like: 'apartment', ...WORN, roof: 'hip', grounds: [['shop', 1]], extras: { balconies: 0.1, awnings: 0.7 } },
      ages: [90, 150],
      storeys: [2, 4],
    },
    { weight: 0.6, use: 'home', style: { like: 'slab', ...WORN, grounds: [['shop', 1]] }, ages: [40, 60], storeys: [3, 5] },
  ],
  BANKS = [
    { weight: 3, use: 'office', style: { like: 'bank', extras: {} }, ages: [95, 130], storeys: [4, 6] },
    { weight: 3, use: 'home', style: { like: 'apartment', ...WORN, grounds: [['shop', 1]] }, ages: [95, 140], storeys: [4, 6] },
    { weight: 2, use: 'home', style: { like: 'infill', ...WORN, grounds: [['shop', 1]] }, ages: [8, 40], storeys: [4, 6] },
  ];
const west = (outline, more) => ({ outline: readMapLine(outline), widths: [7, 13], depth: 12, kinds: HANS, ...more }),
  east = (outline, more) => ({ outline: readMapLine(outline), widths: [12, 22], depth: 16, kinds: BANKS, ...more });
/** The merchants' rows west of the bridge and the banks east of it, each an outline whose houses the engine's planner cuts. */
export const BLOCKS_BELOW = [
  west('-206,325 -153,321 -153,356 -188,355 -210,351'),
  west('-147,321 -79,327 -79,357 -147,357'),
  west('-72,328 -7,329 -7,357 -72,357'),
  west('0,330 27,330 27,357 0,357'),
  west('-206,365 -153,366 -153,390 -163,390 -206,384'),
  west('-147,367 -79,367 -79,396 -147,392', { whole: true, kinds: [{ use: 'works', style: { like: 'works', ...WORN, roof: 'hip', walls: [['render', [0xcdbb98]]], extras: {} }, ages: [120, 140], storeys: [3, 3] }] }), // prettier-ignore
  west('-72,367 -7,367 -7,396 -72,396'),
  west('0,367 27,367 13,394 0,395'),
  east('99,300 141,297 141,342 99,345'),
  east('147,296 191,292 191,332 147,342'),
  east('197,292 246,288 246,317 197,331'),
  east('99,357 141,353 141,420 103,425'),
  east('147,353 191,342 191,406 147,417'),
  east('197,341 246,326 246,386 197,403'),
];
