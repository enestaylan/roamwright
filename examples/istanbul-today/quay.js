/**
 * What goes on by the water in Karaköy and on the bridge: the landing hall and the boats, the traffic with its tram, the anglers, the sellers and what lies about on the
 * quay. The lines of the bridge, the shore and Kemeraltı Caddesi are the map's; where each thing stands is an estimate from common knowledge of the place.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { placesBeside, strewBeside } from 'roamwright/geometry/towns/beside-line.js';
import { FERRY_HALLS } from 'roamwright/geometry/towns/ferry-hall.js';
import { bridgeAnglers } from 'roamwright/geometry/towns/landmark-road-bridge.js';
import { tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';
import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';
import { zigzagOver } from 'roamwright/geometry/towns/street-garlands.js';
import { trackLine } from 'roamwright/geometry/towns/tram-line.js';
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { beforeHer, sellingBoat, sellingFolk, sellingGlows } from 'roamwright/geometry/vehicles/selling-boat.js';
import { FERRY_RUN, createFerryRun } from 'roamwright/motion/ships/ferry-run.js';
import { boatsAlong } from 'roamwright/rendering/vehicles/moored-boats.js';
import { BRIDGES } from '../galata-ground/map.js';
import { CAUSEWAY, LEVELS, QUAY_LINE, byBridge } from './karakoy.js';

const chance = createHash(61),
  hash = (a, b, c = 0) => chance(a, b, c);

// ── The bridge ──
const [start, end] = [byBridge(0, 0), byBridge(1, 0, true)],
  LENGTH = Math.hypot(end[0] - start[0], end[1] - start[1]);
/** The bridge as `buildRoadBridge` takes it. */
export const BRIDGE = {
  spec: {
    ...{ x: (start[0] + end[0]) / 2, y: LEVELS.bridge, z: (start[1] + end[1]) / 2, yaw: Math.atan2(end[1] - start[1], end[0] - start[0]) },
    size: [LENGTH, BRIDGES.galata.width],
  },
  form: { trams: true, rooms: true, opens: 60, rods: 60 },
};
/**
 * Its roadway and its two walks as floors one may stand on.
 * @returns {object[]} Rows of a space's `decks`.
 */
export const bridgeDecks = () => {
  const { x, y, z, yaw, size } = BRIDGE.spec,
    [c, s] = [Math.cos(yaw), -Math.sin(yaw)],
    half = size[1] / 2,
    WALK = 3.6,
    floor = (out, wide, lift) => ({ x: x + s * out, z: z + c * out, hx: size[0] / 2, hz: wide / 2, y: y + lift, k: 0, c, s });
  return [floor(0, size[1], 0), ...[1, -1].map(side => floor(side * (half - WALK / 2), WALK, 0.16))];
};

// ── What drives ──
const CARS = ['saloon', 'hatch', 'saloon', 'estate', 'tall', 'taxi', 'taxi', 'van'],
  HEAVY = ['bus', 'van', 'lorry', 'hatch', 'saloon'],
  KEMERALTI = {
    // the way down to the water, and the way up from it, each on its own side of the tram
    down: '364,-40 317,-3 281,30 184,126 148,162 97,216 80,239 66,280 57,322',
    up: '79,325 86,267 90,250 98,236 110,220 143,185 184,138 209,115 269,54 317,10 364,-28',
    tram: '60,352 70,312 78,268 87,238 104,217 146,173 184,132 275,48 317,4 364,-34',
  },
  // Tersane Caddesi, along the foot of the hill
  TERSANE = '-213,284 -195,290 -119,313 -106,315 -87,317 -29,321 21,325';
const back = line => [...line].reverse(),
  onBridge = (out, from = 0, to = LENGTH) => [byBridge(from, out), byBridge(to, out)];
const TRAM = trackLine([byBridge(LENGTH, 0), byBridge(0, 0), ...readMapLine(KEMERALTI.tram)]),
  round = line => trackLine(line, 14),
  lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

/** The lanes and what drives along each, for `createLineRoad`. */
export const LANES = [
  { line: round([...readMapLine(KEMERALTI.down), byBridge(-30, 8.4), ...onBridge(6)]), out: 0, kinds: CARS, every: 4.6, pace: 9.5 },
  { line: round([...readMapLine(KEMERALTI.down), byBridge(-30, 11.6), ...onBridge(9.6)]), out: 3.2, kinds: HEAVY, every: 9, pace: 8.5 },
  { line: round([...onBridge(-6).reverse(), byBridge(-30, -8), ...readMapLine(KEMERALTI.up)]), out: 0, kinds: CARS, every: 4.9, pace: 9.5 },
  {
    line: round([...onBridge(-9.6).reverse(), byBridge(-30, -11), ...readMapLine(KEMERALTI.up)]),
    out: 3.2,
    kinds: HEAVY,
    every: 10,
    pace: 8.5,
  },
  {
    line: round([...readMapLine(TERSANE), [31, 331], [33.5, 356], byBridge(-40, 13.2), ...onBridge(13.2)]),
    out: 2,
    kinds: CARS,
    every: 11,
    pace: 8,
  },
  { line: TRAM, out: 1.7, kinds: ['tram'], every: 62, stops: [LENGTH + 58], pace: 9 },
  { line: back(TRAM), out: 1.7, kinds: ['tram'], every: 62, stops: [lengthOf(TRAM) - LENGTH - 26], pace: 9 },
];
const alongAndOut = (x, z) => {
  const [dx, dz] = [x - start[0], z - start[1]],
    [ax, az] = [(end[0] - start[0]) / LENGTH, (end[1] - start[1]) / LENGTH];
  return [dx * ax + dz * az, Math.abs(dz * ax - dx * az)];
};
/**
 * Whether a place lies on the bridge.
 * @param {number} x - Metres east of the tower's square.
 * @param {number} z - Metres south of it.
 * @returns {boolean} True between its two rails.
 */
export const isBridge = (x, z) => {
  const [along, out] = alongAndOut(x, z);
  return along > 0 && along < LENGTH && out < BRIDGES.galata.width / 2;
};
/**
 * The height of the roadway where a place lies on the bridge or on the walled way to it, a step beyond the rails too; for the lamps, whose light falls on what lies there.
 * @param {number} x - Metres east of the tower's square.
 * @param {number} z - Metres south of it.
 * @returns {number | null} Metres over the sea; `null` anywhere else.
 */
export const roadwayAt = (x, z) => {
  const [along, out] = alongAndOut(x, z);
  return along > CAUSEWAY.from && along < LENGTH && out < BRIDGES.galata.width / 2 + 2 ? LEVELS.bridge : null;
};

/** The tram's rails: the bridge has its own. */
export const RAILS = [
  { line: [byBridge(LENGTH, 0), byBridge(0, 0), ...readMapLine(KEMERALTI.tram)], tracks: [-1.7, 1.7], posts: 3.6, isBare: isBridge },
];
// ── The landing ──
const [LEFT, RIGHT] = readMapLine('83.2,452.6 128.8,444.5'),
  WIDE = Math.hypot(RIGHT[0] - LEFT[0], RIGHT[1] - LEFT[1]),
  [ax, az] = [(RIGHT[0] - LEFT[0]) / WIDE, (RIGHT[1] - LEFT[1]) / WIDE],
  [nx, nz] = [-az, ax],
  GAP = 2.4,
  offLanding = (along, out) => [(LEFT[0] + RIGHT[0]) / 2 + ax * along + nx * out, (LEFT[1] + RIGHT[1]) / 2 + az * along + nz * out];
/** The hall of the ferries, for `buildFerryHall`. */
export const LANDING = {
  at: { ...asPlace(offLanding(0, GAP)), y: 0, up: LEVELS.quay, ax, az, nx, nz },
  form: { ...FERRY_HALLS.hall, name: 'KARAKÖY' },
  gap: GAP,
};
function asPlace([x, z]) {
  return { x, z };
}
const beside = offLanding(0, GAP + LANDING.form.width + 0.35 + FERRY_FORMS.harbour.beam / 2);
// The steamers go at ten knots and more, the launches at nine, and leave white water behind them.
const STEAMING = { pace: 6.2, aside: 16 },
  CROSSING = { pace: 5, sweep: 40, aside: 9 };
const LINES = {
    // from Karaköy's hall and from Eminönü down to the strait, and over the Horn on either side of the bridge
    hall: { from: asPlace(beside), to: { x: 1600, z: 1100 }, stream: [ax, az], run: STEAMING, form: 'harbour' },
    south: { from: { x: 250, z: 877 }, to: { x: 1700, z: 850 }, stream: [0.99, -0.08], run: STEAMING, form: 'harbour' },
    horn: { from: { x: -228, z: 410.4 }, to: { x: -377, z: 650 }, stream: [1, 0], run: CROSSING, form: 'launch' },
    mole: { from: { x: 236.4, z: 485 }, to: { x: 150, z: 880 }, stream: [0.234, 0.972], run: { ...CROSSING, sweep: 90 }, form: 'launch' },
  },
  // she lies so long that she goes as many whole rounds as the other: where their ways cross they never meet
  inStep = (line, other) => {
    const { round } = createFerryRun(line),
      whole = createFerryRun(other).round,
      { lies = FERRY_RUN.lies } = line.run;
    return { ...line, run: { ...line.run, lies: lies + (whole / Math.floor(whole / round) - round) / 2 } };
  },
  // so many on one line, evenly apart: one goes as another comes
  sail = (line, late, count = 1) =>
    Array.from({ length: count }, (_, i) => ({ ...line, late: late + (i / count) * createFerryRun(line).round }));
/** From where to where the ferries go and how far ahead of the clock each is: those of Karaköy lie at its hall, the launches along the mole and the quay. */
export const FERRY_LINES = [
  ...sail(LINES.hall, 5, 2),
  ...sail(inStep(LINES.south, LINES.hall), 150),
  ...sail(LINES.horn, 20, 2),
  ...sail(inStep(LINES.mole, LINES.hall), 120),
];

// ── The boats ──
const west = QUAY_LINE.filter(([x]) => x < 2),
  east = QUAY_LINE.filter(([x]) => x > 128 && x < 200),
  PAINTS = [0xe9e6da, 0xe9e6da, 0x2c5f86, 0x2f6a5a, 0xb5482c, 0xdccf9a, 0x3a6a94];
const SHORE = x => QUAY_LINE.findIndex(([at], i) => at <= x && QUAY_LINE[i + 1][0] > x),
  onShore = x => QUAY_LINE.slice(SHORE(x), SHORE(x) + 2);
// The boats that fry fish and mussels aboard and hand them up to the quay, lit all evening.
const COOK_BOATS = [
    sellingBoat('fryer', { on: onShore(-15), at: 6.6, name: 'BALIK EKMEK' }),
    sellingBoat('fryer', { on: onShore(-45), at: 11.5, name: 'MİDYE TAVA', paint: 0x1d5a6a, second: 0xf0ece0, hull: 0xa3161a }),
  ],
  isClear = ({ x, z }) =>
    COOK_BOATS.every(cook => Math.hypot(cook.x - x, cook.z - z) > 9) &&
    FERRY_LINES.every(({ from }) => Math.hypot(from.x - x, from.z - z) > 15);
/** What fries on the quay itself, for the smoke over it. */
export const quayGrills = () =>
  SELLERS.flatMap(({ x, z, yaw, form }) => buildStreetCart(new CityFaces(), form, { x, y: LEVELS.quay, z, turn: yaw }).smoke);
/** What lights the quay before them by night, for `lightStreets`. */
export const cookGlows = COOK_BOATS.flatMap(boat => sellingGlows(boat));
/** The boats that lie at the quay, for `createMooredBoats`. */
export const BOATS = [
  ...COOK_BOATS,
  ...boatsAlong(west, { out: 0.5, forms: ['fishing', 'fishing', 'launch', 'dinghy', 'fishing'], every: 11.5, taken: 0.86, paints: PAINTS, post: LEVELS.quay + 0.35, seed: 5 }).filter(isClear), // prettier-ignore
  // a second row outside the first
  ...boatsAlong(west, { out: 4.4, forms: ['dinghy', 'fishing'], every: 14, taken: 0.45, paints: PAINTS, seed: 8 }).filter(isClear),
  ...boatsAlong(east, {
    out: 0.5,
    forms: ['launch', 'fishing', 'dinghy'],
    every: 13,
    taken: 0.7,
    paints: PAINTS,
    post: LEVELS.quay + 0.35,
    seed: 9,
  }),
];

// ── What stands and lies on the quay ──
const EAST = QUAY_LINE.filter(([x]) => x > 40 && x < 192),
  MARKET = QUAY_LINE.filter(([x]) => x > -90 && x < 2),
  WORKS = QUAY_LINE.filter(([x]) => x < -84);
/** The whole quay, for who sits on its edge. */
export const QUAY_WALK = QUAY_LINE.filter(([x]) => x < 2 || (x > 40 && x < 200));
const row = (kind, places) => places.map(([x, z, yaw], i) => ({ kind, x, z, yaw, pick: hash(i, kind.length * 7) }));
const GROVE = [[70, 402], [81, 392], [93, 388], [86, 409], [74, 416], [94, 366], [95, 406]], // prettier-ignore
  SELLERS = [
    {
      ...asPlace([-14, 408]),
      yaw: 0.1,
      form: { base: 'wagon', paint: 0x20497a, trim: 0xe9e2c8, name: 'BALIK EKMEK', pictures: [], boards: [] },
    },
    { ...asPlace([14, 401]), yaw: 0.6, form: { base: 'rings', name: 'SİMİT', paint: 0xa3161a, trim: 0xe0a91f } },
    { ...asPlace([58, 420]), yaw: -0.5, form: { base: 'chest', name: 'ÇAY', trim: 0xa3161a, pictures: [], boards: [] } },
    { ...asPlace([76, 434]), yaw: -0.35, form: { base: 'roaster', name: 'KESTANE' } },
    { ...asPlace([-34, 405]), yaw: 0.05, form: { base: 'barrow', name: 'LİMON' } },
  ],
  TREES = [...GROVE, [62, 424], [90, 436], [118, 432], [146, 426], [170, 420]], // prettier-ignore
  CLOTHS = [[0.42, 0.03, 0.035], [0.03, 0.12, 0.3], [0.42, 0.03, 0.035]], // prettier-ignore
  STOOLS = [0x2c5f9a, 0xb5402c, 0xe4e2d8],
  STOOL_TABLE = { kind: 'tables', chair: 'stool', size: 0.6, height: 0.48, seats: 4, isStone: false, top: 0xd8d4c8 };
const cratesOf = own => ({ across: 1 + Math.floor(own(1) * 4), high: 2 + Math.floor(own(2) * 4), wood: own(3) < 0.25 });
const STALLS = [-74, -68.5, -63, -52, -46.5, -41].map((x, i) => ({ x, z: 409 - 0.02 * (x + 74), yaw: 0.05, pick: hash(i, 71) }));
/** The things, as rows for `planMappedQuarter`. */
export const quayThings = [
  ...row('lamp', [...placesBeside(west, 7.2, 19), ...placesBeside(EAST, 6, 21, 9)]),
  ...row('bench', placesBeside(EAST, 3.1, 9)).map(bench => ({ ...bench, yaw: bench.yaw + Math.PI })),
  ...row('bin', [...placesBeside(EAST, 3.4, 27, 14), ...placesBeside(MARKET, 7.6, 31, 20)]),
  // fish on ice under red cloths, one stall beside the other
  ...STALLS.flatMap(({ x, z, yaw, pick }, i) => [
    { kind: 'crates', x, z, yaw, pick, across: 5, high: 3, fish: true, ice: true },
    { kind: 'crates', x: x + 0.02, z: z - 0.5, yaw, pick: (pick + 0.31) % 1, across: 5, high: 4, fish: true, ice: true },
    { kind: 'parasol', x: x - 0.6, z: z - 1.2, yaw, sides: 4, reach: 1.9, colours: [CLOTHS[i % 3]] },
  ]),
  ...SELLERS.map(seller => ({ kind: 'cart', ...seller })),
  // stools and low tables by the fish sellers, some of them under a cloth
  ...Array.from({ length: 14 }, (_, i) => ({
    ...{
      ...STOOL_TABLE,
      colour: STOOLS[i % 3],
      x: -31 + (i % 7) * 2.6 + hash(i, 81) * 0.4,
      z: 410.6 + Math.floor(i / 7) * 2.6 + hash(i, 82) * 0.3,
    },
    ...{ yaw: hash(i, 83), pick: hash(i, 84) },
  })),
  // and beside each boat that cooks, for who eats there
  ...COOK_BOATS.flatMap(
    (boat, b) =>
    [[2.4, -4.6], [4.2, -3.6], [4, -6], [2.2, -6.6], [5.9, -4.9]].map(([out, ahead], i) => ({ ...STOOL_TABLE, ...beforeHer(boat, out, ahead), colour: STOOLS[(i + b) % 3], yaw: hash(i, 85, b), pick: hash(i, 86, b) })), // prettier-ignore
  ),
  ...[-29.6, -24.4, -19.2].map((x, i) => ({
    kind: 'parasol',
    x,
    z: 412.1,
    yaw: 0.05,
    sides: 4,
    reach: 1.7,
    colours: [CLOTHS[(i + 1) % 3]],
  })),
  // what is worked with, along the boats
  ...strewBeside(WORKS, {
    kind: 'nets',
    every: 9.5,
    back: [1.4, 4.5],
    seed: 91,
    more: own => ({ long: 1.8 + own(1) * 1.9, high: 0.4 + own(2) * 0.45 }),
  }),
  ...strewBeside(MARKET, { kind: 'nets', every: 13, back: [1.2, 2.4], seed: 92, more: own => ({ long: 1.5 + own(1), high: 0.45 }) }),
  ...strewBeside(west, { kind: 'crates', every: 6.5, back: [1.6, 5.6], taken: 0.8, seed: 93, more: cratesOf }),
  ...strewBeside(west, {
    kind: 'coil',
    every: 5.5,
    back: [0.7, 1.6],
    seed: 94,
    more: own => ({ radius: 0.24 + own(1) * 0.16, turns: 3 + Math.floor(own(2) * 3) }),
  }),
  ...strewBeside(WORKS, { kind: 'drums', every: 21, back: [3, 6.5], seed: 95, more: own => ({ count: 1 + Math.floor(own(1) * 4) }) }),
  // what the day leaves about: stools with a glass, bags, cones where a stone is loose, bowls for the cats
  ...strewBeside(west, { kind: 'stool', every: 17, back: [1.1, 3.4], seed: 96 }),
  ...strewBeside(west, { kind: 'bowls', every: 23, back: [6.4, 7.4], seed: 97 }),
  ...strewBeside(MARKET, { kind: 'bags', every: 21, back: [7, 8], seed: 98, more: own => ({ count: 1 + Math.floor(own(1) * 4) }) }),
  ...strewBeside(QUAY_WALK, { kind: 'cones', every: 41, back: [2.2, 6], taken: 0.5, seed: 99, more: () => ({ count: 2 }) }),
  // rings to make fast to, some with an end of rope, and gullies where the fish water runs off
  ...strewBeside(QUAY_WALK, {
    kind: 'ring',
    every: 6.5,
    back: [0.55, 0.62],
    taken: 0.9,
    seed: 101,
    more: own => ({ radius: 0.11 + own(1) * 0.05, tied: own(2) < 0.35 ? 0.5 + own(3) : 0 }),
  }),
  ...strewBeside(QUAY_WALK, { kind: 'gully', every: 17, back: [6.1, 6.3], seed: 102 }),
  // the square: bollards along the roadway, bins, benches under its trees
  ...[-1, 1].flatMap(side => Array.from({ length: 30 }, (_, i) => ({ kind: 'bollard', ...asPlace(byBridge(-4 - i * 1.9, side * 18)) }))),
  ...[-10, -38, -62].flatMap(along =>
    [1, -1].map(side => ({ kind: 'lamp', ...asPlace(byBridge(along, side * 19.9)), yaw: side > 0 ? -1.07 : 2.07 })),
  ),
  ...[[-22, 19.9], [-50, -19.9]].map(([along, out]) => ({ kind: 'bin', ...asPlace(byBridge(along, out)) })), // prettier-ignore
  { kind: 'cabinet', ...asPlace(byBridge(-55, 20)), yaw: -1.07 },
  { kind: 'letters', ...asPlace(byBridge(-46, -20)), yaw: 2.07 },
  // under the trees between the square and the hall
  ...GROVE.map(([x, z], i) => ({ kind: 'bench', x: x + 1.6, z: z + 1.4, yaw: hash(i, 141) * 6.3 })),
  ...[[78, 398], [90, 380]].map(([x, z]) => ({ kind: 'bin', x, z })), // prettier-ignore
];
/** Strings of bulbs in a zigzag over the fish stalls and the low tables, on posts, for `buildGarland`. */
export const quayGarlands = [
  [
    [-76, 411],
    [-38, 410.6],
  ],
  [
    [-33, 411.4],
    [-13, 411.2],
  ],
].flatMap(line =>
  // prettier-ignore
  zigzagOver({ line, wide: 8, y: LEVELS.quay, more: { every: 0.75 } }),
);
/** Trees on the square and before the hall. */
export const quayTrees = TREES.map((at, i) => ({ ...asPlace(at), species: ['plane', 'plane', 'locust', 'plane', 'heaven'][i % 5] }));

// ── Who is about ──
const WALKS = [
  '-250,399 -196,399 -160,407 -118,422 -84,424 -50,414 -20,413 4,406 16,398',
  '52,421 82,441 128,434 188,417',
  '4,406 -4,399 -7,392',
  '52,421 97,428',
];
/** The ways on foot by the water, over the bridge and across the square, for `createOpenWalkers`. */
export const quayWays = [
  ...WALKS.map(line => ({ line: readMapLine(line), width: 5, crowded: 1.4 })),
  ...[1, -1].map(side => ({
    line: Array.from({ length: 24 }, (_, i) => byBridge(-70 + (i * (LENGTH + 66)) / 23, side * 18.7)),
    width: 1.8,
    crowded: 1.6,
  })),
];
const facing = Math.atan2(nx, nz);
/**
 * Who stays where they are: at the rails and on the quay with rods, behind their stalls, and those who wait for the ferry.
 * @param {(x: number, z: number) => number} heightAt - The ground's height, metres.
 * @returns {object[]} Rows of `createOpenWalkers`' `seats`.
 */
export const quayStaying = heightAt => [
  // those who hold their rods stand between the rods that lean there, an elbow apart
  ...bridgeAnglers(BRIDGE.spec, { ...BRIDGE.form, rods: 90, seed: 5 })
    .filter(({ x, z }, i, all) => all.slice(0, i).every(other => Math.hypot(other.x - x, other.z - z) > 1))
    .map(({ yaw, ...place }, i) => ({ ...place, yaw: yaw + (hash(i, 109) - 0.5) * 0.5, role: 'fish' })),
  ...placesBeside(west, 0.55, 14, 6)
    .filter(([x, z], i) => hash(i, 111) < 0.7 && isClear({ x, z }))
    .map(([x, z, yaw]) => ({ x, z, yaw: yaw + (hash(x, 112) - 0.5) * 0.5, role: 'fish', home: 0.3 + 0.7 * hash(x, 114) })),
  ...placesBeside(
    QUAY_LINE.filter(([x]) => x > 40 && x < 84),
    0.55,
    5,
    2,
  ).map(([x, z, yaw], i) => ({ x, z, yaw: yaw + (hash(i, 113) - 0.5) * 0.4, role: 'fish' })),
  ...SELLERS.map(({ x, z, yaw, form: { base } }) => {
    const back = base === 'wagon' ? 0.1 : 0.85;
    return { x: x - Math.sin(yaw) * back, z: z - Math.cos(yaw) * back, yaw, role: 'sell' };
  }),
  ...STALLS.map(({ x, z, yaw }) => ({ x: x + 0.3, z: z - 1.05, yaw, role: 'sell', home: 1 })),
  // two behind the counter of each boat, and on the quay those who wait for theirs or eat it standing
  ...COOK_BOATS.flatMap(boat => sellingFolk(boat)),
  // who looks at the fish, and who eats at the low tables
  ...STALLS.flatMap(({ x, z, yaw }, i) =>
    [-0.8, 0.1, 0.9].slice(i % 2).map((aside, k) => ({
      x: x + aside,
      z: z + 0.95 + 0.4 * hash(i, k, 141),
      yaw: yaw + Math.PI,
      role: ['wait', 'talk', 'shop'][(i + k) % 3],
    })),
  ),
  ...quayThings
    .filter(({ chair }) => chair)
    .flatMap(({ yaw, ...set }, i) =>
      tableSeats({ ...set, y: heightAt(set.x, set.z), turn: -yaw })
        .filter((_, k) => hash(i, k, 151) < 0.6)
        // the later it is, the fuller the tables under the bulbs
        .map((seat, k) => ({ ...seat, home: 0.35 + 0.65 * hash(i, k, 152) })),
    ),
  // on the landing, along its rail and before its doors
  ...Array.from({ length: 22 }, (_, i) => {
    const [x, z] = offLanding((hash(i, 121) - 0.5) * 38, GAP + 9.6 + hash(i, 122) * 2.6);
    return { x, z, yaw: facing + (hash(i, 123) - 0.5) * 2.2, role: ['wait', 'phone', 'wait', 'talk'][i % 4] };
  }),
  ...quayThings
    .filter(({ kind }) => kind === 'bench')
    .filter((_, i) => hash(i, 131) < 0.62)
    // a bench has its back where it looks to as a thing
    .map(({ x, z, yaw }, i) => ({
      x: x + Math.cos(yaw) * (hash(i, 132) - 0.5),
      z: z - Math.sin(yaw) * (hash(i, 132) - 0.5),
      y: heightAt(x, z),
      yaw: yaw + Math.PI,
      role: 'sit',
    })),
];
