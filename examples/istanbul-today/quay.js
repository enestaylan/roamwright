/**
 * What goes on by the water in Karaköy and on the bridge: the landing hall and the boats, the traffic with its tram, the anglers, the sellers and what lies about on the
 * quay. The lines of the bridge, the shore and Kemeraltı Caddesi are the map's; where each thing stands is an estimate from common knowledge of the place.
 * @module
 */
import { createHash } from 'roamwright/math/numbers/random.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { FERRY_HALLS } from 'roamwright/geometry/towns/ferry-hall.js';
import { bridgeAnglers } from 'roamwright/geometry/towns/landmark-road-bridge.js';
import { trackLine } from 'roamwright/geometry/towns/tram-line.js';
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { boatsAlong } from 'roamwright/rendering/vehicles/moored-boats.js';
import { BRIDGES } from '../galata-ground/map.js';
import { LEVELS, QUAY_LINE, byBridge } from './karakoy.js';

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
const KEMERALTI = {
    // the way down to the water, and the way up from it, each on its own side of the tram
    down: '364,-40 317,-3 281,30 184,126 148,162 97,216 80,239 66,280 57,322',
    up: '79,325 86,267 90,250 98,236 110,220 143,185 184,138 209,115 269,54 317,10 364,-28',
    tram: '60,352 70,312 78,268 87,238 104,217 146,173 184,132 275,48 317,4 364,-34',
  },
  // Tersane Caddesi, along the foot of the hill
  TERSANE = '-213,284 -195,290 -119,313 -106,315 -87,317 -29,321 21,325',
  CARS = ['saloon', 'hatch', 'saloon', 'estate', 'tall', 'taxi', 'taxi', 'van'],
  HEAVY = ['bus', 'van', 'lorry', 'hatch', 'saloon'],
  back = line => [...line].reverse(),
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
  { line: TRAM, out: 1.7, kinds: ['tram'], every: 105, stops: [LENGTH + 58], pace: 9 },
  { line: back(TRAM), out: 1.7, kinds: ['tram'], every: 105, stops: [lengthOf(TRAM) - LENGTH - 26], pace: 9 },
];
/**
 * Whether a place lies on the bridge.
 * @param {number} x - Metres east of the tower's square.
 * @param {number} z - Metres south of it.
 * @returns {boolean} True between its two rails.
 */
export const isBridge = (x, z) => {
  const [dx, dz] = [x - start[0], z - start[1]],
    [ax, az] = [(end[0] - start[0]) / LENGTH, (end[1] - start[1]) / LENGTH],
    along = dx * ax + dz * az;
  return along > 0 && along < LENGTH && Math.abs(dz * ax - dx * az) < BRIDGES.galata.width / 2;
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
/** From where to where the ferries go: those of Karaköy lie at its hall. */
export const FERRY_LINES = [
  { from: asPlace(beside), to: { x: 1500, z: 1300 }, stream: [ax, az], form: 'harbour', late: 5 },
  { from: { x: -60, z: 905 }, to: { x: 1700, z: 700 }, stream: [0.86, 0.5], form: 'harbour', late: 160 },
  { from: { x: -330, z: 640 }, to: { x: -900, z: 280 }, stream: [0.86, 0.5], form: 'launch', late: 20 },
  { from: { x: 330, z: 470 }, to: { x: 120, z: 860 }, stream: [0.86, 0.5], form: 'launch', late: 60 },
];

// ── The boats ──
const west = QUAY_LINE.filter(([x]) => x < 2),
  east = QUAY_LINE.filter(([x]) => x > 128 && x < 200),
  PAINTS = [0xe9e6da, 0xe9e6da, 0x2c5f86, 0x2f6a5a, 0xb5482c, 0xdccf9a, 0x3a6a94];
/** The boats that lie at the quay, for `createMooredBoats`. */
export const BOATS = [
  ...boatsAlong(west, { out: 0.5, forms: ['fishing', 'fishing', 'launch', 'dinghy', 'fishing'], every: 11.5, taken: 0.86, paints: PAINTS, post: LEVELS.quay + 0.35, seed: 5 }), // prettier-ignore
  // a second row outside the first
  ...boatsAlong(west, { out: 4.4, forms: ['dinghy', 'fishing'], every: 14, taken: 0.45, paints: PAINTS, seed: 8 }),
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
// Places so far behind the quay's edge, one every so many metres: `[x, z, yaw]`, looking out over the water.
function behind(line, inland, every, first = every / 2) {
  const places = [];
  let left = first;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]],
      long = Math.hypot(x1 - x0, z1 - z0),
      [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
    let at = left;
    for (; at < long; at += every) places.push([x0 + dx * at + dz * inland, z0 + dz * at - dx * inland, Math.atan2(-dz, dx)]);
    left = at - long;
  }
  return places;
}
/**
 * Places along the whole quay, looking out over the water.
 * @param {number} inland - Metres behind its edge.
 * @param {number} every - Metres from one to the next.
 * @param {number} [first] - Metres to the first; half of `every` if not given.
 * @returns {number[][]} `[x, z, yaw]` of each.
 */
export const behindQuay = (inland, every, first) => behind(QUAY_LINE.filter(([x]) => x < 2 || (x > 40 && x < 200)), inland, every, first); // prettier-ignore
const row = (kind, places, more = () => ({})) =>
    places.map(([x, z, yaw], i) => ({ kind, x, z, yaw, pick: hash(i, kind.length * 7), ...more(i) })),
  strewn = (kind, line, every, inland, more, taken = 0.7) =>
    behind(line, 0, every)
      .filter((_, i) => hash(i, every, 3) < taken)
      .map(([x, z, yaw], i) => {
        const back = inland[0] + (inland[1] - inland[0]) * hash(i, every, 4);
        return {
          kind,
          x: x - Math.sin(yaw) * back,
          z: z - Math.cos(yaw) * back,
          yaw: yaw + (hash(i, every, 5) - 0.5) * 1.6,
          pick: hash(i, every, 6),
          ...more(i),
        };
      }),
  market = QUAY_LINE.filter(([x]) => x > -90 && x < 2),
  works = QUAY_LINE.filter(([x]) => x < -84),
  whole = [...west];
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
  STALLS = [-74, -68.5, -63, -52, -46.5, -41].map((x, i) => ({ x, z: 409 + 0.1 * (x + 74) * -0.2, yaw: 0.05, pick: hash(i, 71) }));
/** The things, as rows for `planMappedQuarter`. */
export const quayThings = [
  ...row('lamp', behind(whole, 7.2, 24)),
  ...row(
    'lamp',
    behind(
      QUAY_LINE.filter(([x]) => x > 40 && x < 192),
      6,
      26,
      9,
    ),
  ),
  ...row(
    'bench',
    behind(
      QUAY_LINE.filter(([x]) => x > 40 && x < 192),
      3.1,
      9,
    ),
  ).map(bench => ({ ...bench, yaw: bench.yaw + Math.PI })),
  ...row(
    'bin',
    behind(
      QUAY_LINE.filter(([x]) => x > 40 && x < 192),
      3.4,
      27,
      14,
    ),
  ),
  // fish on ice under red cloths, one stall beside the other
  ...STALLS.flatMap(({ x, z, yaw, pick }, i) => [
    { kind: 'crates', x, z, yaw, pick, across: 5, high: 3, fish: true, ice: true },
    { kind: 'crates', x: x + 0.02, z: z - 0.5, yaw, pick: (pick + 0.31) % 1, across: 5, high: 4, fish: true, ice: true },
    {
      kind: 'parasol',
      x: x - 0.6,
      z: z - 1.2,
      yaw,
      sides: 4,
      reach: 1.9,
      colours: i % 3 === 1 ? [[0.03, 0.12, 0.3]] : [[0.42, 0.03, 0.035]],
    },
  ]),
  ...SELLERS.map(seller => ({ kind: 'cart', ...seller })),
  // stools and low tables by the fish sellers
  ...Array.from({ length: 9 }, (_, i) => ({
    ...{
      kind: 'tables',
      chair: 'stool',
      colour: [0x2c5f9a, 0xb5402c, 0xe4e2d8][i % 3],
      size: 0.6,
      height: 0.48,
      seats: 4,
      isStone: false,
      top: 0xd8d4c8,
    },
    ...{
      x: -26 + (i % 5) * 2.7 + hash(i, 81) * 0.4,
      z: 411.4 + Math.floor(i / 5) * 2.5 + hash(i, 82) * 0.3,
      yaw: hash(i, 83),
      pick: hash(i, 84),
    },
  })),
  // what is worked with, along the boats
  ...strewn('nets', works, 9.5, [1.4, 4.5], i => ({ long: 1.8 + hash(i, 91) * 1.9, high: 0.4 + hash(i, 92) * 0.45 })),
  ...strewn('nets', market, 17, [1.2, 2.4], i => ({ long: 1.5 + hash(i, 93), high: 0.45 }), 0.6),
  ...strewn(
    'crates',
    whole,
    7.5,
    [1.6, 5.6],
    i => ({ across: 1 + Math.floor(hash(i, 94) * 4), high: 2 + Math.floor(hash(i, 95) * 4), wood: hash(i, 96) < 0.25 }),
    0.75,
  ),
  ...strewn('coil', whole, 6.5, [0.7, 1.6], i => ({ radius: 0.24 + hash(i, 97) * 0.16, turns: 3 + Math.floor(hash(i, 98) * 3) }), 0.7),
  ...strewn('drums', works, 21, [3, 6.5], i => ({ count: 1 + Math.floor(hash(i, 99) * 4) })),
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
/** Trees on the square and before the hall. */
export const quayTrees = [
  ...[...GROVE, [62, 424], [90, 436], [118, 432], [146, 426], [170, 420]].map(asPlace), // prettier-ignore
];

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
  ...behind(west, 0.55, 19, 6)
    .filter((_, i) => hash(i, 111) < 0.7)
    .map(([x, z, yaw]) => ({ x, z, yaw: yaw + (hash(x, 112) - 0.5) * 0.5, role: 'fish' })),
  ...behind(
    QUAY_LINE.filter(([x]) => x > 40 && x < 84),
    0.55,
    5,
    2,
  ).map(([x, z, yaw], i) => ({ x, z, yaw: yaw + (hash(i, 113) - 0.5) * 0.4, role: 'fish' })),
  ...SELLERS.map(({ x, z, yaw, form: { base } }) => {
    const back = base === 'wagon' ? 0.1 : 0.85;
    return { x: x - Math.sin(yaw) * back, z: z - Math.cos(yaw) * back, yaw, role: 'sell' };
  }),
  ...STALLS.map(({ x, z, yaw }) => ({ x: x + 0.3, z: z - 1.05, yaw, role: 'sell' })),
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
