/**
 * The mosque's roads as they are laid and planted: the finish of the drive and of the way out, the car park with its rows and planted heads, the bank under 1597. Cadde towards the Center's yard,
 * the lamps, the parapets and the woods. Where each lies is told in `../data/mosque-way.js`; their asphalt and kerbs are the road sheet's (`../outskirts.js`).
 * @module
 */
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { mouthFinishes, mouthKerbs } from 'roamwright/geometry/ground/road-mouths.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';
import { standWoods } from 'roamwright/geometry/plants/wood-stands.js';
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
import { nearestOnLine, placesAlong } from 'roamwright/math/plane/along-line.js';
import {
  CADDE_WEST,
  DRIVES,
  DRIVE_ROW,
  FOOT_WALK,
  GREENS,
  LODGE,
  LOT,
  PARAPETS,
  SINGLES,
  BANK,
  FLAT_BANK,
  STOP_SLABS,
  TRACKS,
  WALK_SOUTH,
  WOODS,
} from '../data/mosque-way.js';
import { trees as inGardens } from './gardens.js';
import { onMap, TERRACE, west } from './site.js';

const KERB = 0.13,
  EARTH = { surface: 'unpaved', colour: 0xa99a7e, wear: 0.5 },
  LAWN = { surface: 'grass', colour: 0x7b854a, wear: 0.24, seed: 4 },
  BED = { surface: 'soil', colour: 0x75684f, wear: 0.55, seed: 4, rise: 0.02, edge: { width: 0.16, surface: 'granite', colour: 0xb3aa9a } },
  RED_WALK = { surface: 'setts', colour: 0xb09485, wear: 0.42, seed: 3, group: 'paving', follows: true },
  DRIVEN = { colour: 0x8b8780, wear: 0.42 },
  FLAGS = { surface: 'flags', colour: 0xa19d92, wear: 0.15 },
  CONCRETE = ['concrete', 0xd9d6cd, 0.4],
  roads = DRIVES.map(({ line, ...row }) => ({ ...row, line: read(line) })),
  cadde = CADDE_WEST.map(({ line, ...row }) => ({ ...row, line: read(line) })),
  spines = LOT.spines.map(read),
  yard = read(GREENS.yard),
  heads = LOT.heads.map(([line, width]) => ({ line: read(line), width }));

// Rows of cars with their heads at a spine, on both sides of it: a bay's depth and half the bed from its middle line. None within a planted head.
const DEEP = 5,
  SPINE = 1.7,
  outline = read(LOT.outline),
  isFree = (x, z) => heads.every(({ line, width }) => nearestOnLine(line, x, z).away > width / 2 + 0.4),
  rows = spines.flatMap(line =>
    [line, line.toReversed()].map(way => {
      const [from, to] = besideLine(way, SPINE / 2 + DEEP + 0.1);
      return carPark({
        lot: 'mosque',
        points: parkingStrip(from, to, DEEP + 0.1),
        aisles: [{ line: [from, to], width: 0 }],
        isFree,
        rise: -KERB + 0.004,
      });
    }),
  );

const [low, high] = LOT.fall,
  across = [low[0] - high[0], low[1] - high[1]],
  long = across[0] ** 2 + across[1] ** 2;
/** @param {number} x @param {number} z Metres. @returns {number} How high the car park lies there: it falls evenly across its rows. */
export const lotHeight = (x, z) => high[2] + ((low[2] - high[2]) * ((x - high[0]) * across[0] + (z - high[1]) * across[1])) / long;

/** The outline of the car park, for the road sheet and for the ground under it. */
export const lotGrade = { points: outline, y: lotHeight, first: true, flat: 5, blend: 9, bank: 2 };

/** What lies under the roads: lawn, walks, tracks of earth, and the concrete that holds the bank under 1597. Cadde. */
export const underWays = [
  ...TRACKS.map(line => ({ ...EARTH, line: read(line), width: 3 })),
  { ...LAWN, points: read(GREENS.wedge) },
  ...GREENS.islands.map(line => ({ ...LAWN, colour: 0x7a7f4c, points: read(line) })),
  { surface: 'flags', colour: 0xd2ccbf, wear: 0.35, seed: 2, line: read(FOOT_WALK), width: 1.3, follows: true },
  ...[[...read(BANK.top), ...read(BANK.foot).toReversed()], read(FLAT_BANK)].map(points => ({
    surface: 'concrete',
    colour: 0xd3cfc4,
    wear: 0.45,
    points,
  })),
  { ...RED_WALK, line: read(WALK_SOUTH), width: 2.1 },
  ...STOP_SLABS.map(line => ({ surface: 'flags', colour: 0xb9b3a6, wear: 0.35, points: read(line) })),
];

/**
 * @param {object} asphalt The boulevard's, with its height and its group.
 * @returns {object[]} What lies over the road sheet: the drives' own asphalt, the marks of the bays, the planted spines and heads.
 */
export const overWays = asphalt => [
  // under the corners that go round where one way runs into another
  ...cadde.flatMap(({ line }) => [line[0], line.at(-1)]).map(([x, z]) => ({ ...asphalt, points: roundOutline(x, z, 15) })),
  ...roads.flatMap(({ line }) => [line[0], line.at(-1)]).map(([x, z]) => ({ ...asphalt, ...DRIVEN, points: roundOutline(x, z, 14) })),
  ...mouthFinishes(roads, cadde, { between: asphalt, stuffOf: () => ({ ...asphalt, ...DRIVEN }) }),
  { ...asphalt, colour: 0xa09c93, wear: 0.46, points: outline },
  { ...asphalt, colour: 0xa49f95, wear: 0.5, points: yard },
  ...rows.flatMap(({ marks }) => marks),
  ...spines.map(line => ({ ...BED, line, width: SPINE })),
  ...heads.map(head => ({ ...BED, ...LAWN, colour: 0x74804a, ...head })),
];

// Where the drives run out upon the forecourt, and on into it.
const GATES = [
  { width: 7.4, line: [roads[0].line.at(-1), [985, -1848]] },
  { width: 6.4, line: [roads[2].line[0], [1036, -1870]] },
];
/** @param {(x: number, z: number) => boolean} isOnRoad @param {number} rise How the asphalt lies to the land. @returns {object[]} The kerbs lowered where one drives up on the forecourt. */
export const forecourtMouths = (isOnRoad, rise) => mouthKerbs(GATES, isOnRoad, { rise, run: 1.6, back: 4, paving: FLAGS });

/** The bays, for the cars that stand in them. */
export const bays = rows.flatMap(row => row.bays);
/** How many of them. */
export const TAKEN = [0.25, 0.36];

const lampsBeside = (line, off, apart, from) =>
  placesAlong(besideLine(line, off), () => apart, from).map(({ x, z }) => {
    const [dx, dz] = nearestOnLine(line, x, z).aside;
    return { kind: 'roadLamp', x, z, ax: -dz * Math.sign(off), az: dx * Math.sign(off), up: 7.2, arm: 2.1, colour: 0x565b5d };
  });
/** The lamps along the ways and in the car park, for whoever stands them and keeps clear of them. */
export const lamps = [
  ...lampsBeside(read(WALK_SOUTH), 0.8, 32, 12),
  ...lampsBeside(roads[0].line, -5.1, 30, 34),
  ...lampsBeside(roads[2].line, 4.7, 32, 18),
  ...heads.slice(1, 8).map(({ line: [[x, z]] }) => ({
    kind: 'lamp',
    twin: true,
    coat: 0xd6d8d9,
    up: 8.6,
    arm: 1.5,
    armRise: 0.2,
    x,
    z,
    ax: 0.41,
    az: -0.91,
  })),
];

/** The concrete on the bank under 1597. Cadde, for `buildBankFacing`. */
export const bankFacing = { top: read(BANK.top), foot: read(BANK.foot), colour: 0xd3cfc4, seed: 4 };

/** The low walls: along the bank by 1597. Cadde with its red rail, round the forecourt's bay and at the edge of the car park, as `buildIronFence` takes them. */
export const parapets = PARAPETS.map(({ line, rail }) => ({
  ...{
    high: rail ? 0.62 : 0.02,
    post: 2.6,
    bar: rail ? 2.6 : 9,
    heads: 'plain',
    colour: 0x9c4a3c,
    wear: 0.4,
    wall: { high: rail ? 0.42 : 0.86, thick: 0.3, stuff: CONCRETE },
  },
  line: read(line),
}));

const WOODED = { soft: 7, dry: 0.5, damp: 0.1, worn: 0.32, stony: 0.05, tones: { grass: 0x59603a, straw: 0x7d6f4c, earth: 0x6b5a46 } },
  MOWN = { soft: 4.5, dry: 0.1, damp: 0.12, worn: 0.05, tones: { grass: 0x7b854a, straw: 0x8d8c55, earth: 0x8a7a55 } },
  TRODDEN = { soft: 5, dry: 0.62, damp: 0.04, worn: 0.3, tones: { grass: 0x7b854a, straw: 0x9a8a60, earth: 0x8a7a55 } };
/** The ground of the gardens and the woods, each running out into the dry land beside it: as `createNaturalCover` takes them. */
export const gardenCover = [
  ...WOODS.map(({ line }) => ({ points: read(line), ...WOODED })),
  { points: TERRACE.points, ...MOWN, soft: 6 },
  { points: read(GREENS.founder), ...MOWN, soft: 2.5 },
  ...west.areas.map(({ points }) => ({ points, ...MOWN, soft: 7, tones: { ...MOWN.tones, grass: 0x829150 } })),
  { points: read(GREENS.grove), ...TRODDEN },
];

const isClear = clearGround({
  roads: [...roads, ...cadde],
  houses: [{ footprint: outline }, { footprint: yard }, { footprint: read(LODGE.line) }],
  verge: 1.6,
  apart: 3,
});
// the trees told one by one with the gardens, which the woods leave room for
const told = inGardens.flatMap(({ places }) => places.map(([x, z]) => onMap(x, z)));
/**
 * The trees and shrubs along the ways.
 * @param {(x: number, z: number) => boolean} isOpen Whether something may grow there.
 * @returns {{ kind: string, x: number, z: number, size: number }[]}
 */
export function wayTrees(isOpen) {
  const singles = SINGLES.flatMap(([kind, size, line]) =>
      read(line).map(([x, z], i) => ({ kind, x, z, size: size * (0.88 + ((i * 0.37) % 0.26)) })),
    ),
    row = placesAlong(besideLine(roads[0].line, DRIVE_ROW.off), () => DRIVE_ROW.apart, DRIVE_ROW.from)
      .slice(0, Math.ceil((DRIVE_ROW.to - DRIVE_ROW.from) / DRIVE_ROW.apart))
      .map(({ x, z }, i) => ({ x, z, kind: DRIVE_ROW.kind, size: DRIVE_ROW.size * (0.92 + ((i * 0.29) % 0.18)) })),
    // low bushes along the spines of the car park, with a gap here and there (road/91)
    hedges = spines.flatMap((line, k) =>
      placesAlong(line, () => 1.25, 1.2)
        .filter((_, i) => (i * 7 + k * 3) % 10 < 8)
        .map(({ x, z }, i) => ({ kind: 'juniper', x, z, size: 0.31 + (((i + k) * 0.37) % 0.1) })),
    ),
    woods = standWoods(
      WOODS.map(({ line, ...stand }) => ({ ...stand, points: read(line) })),
      {
        isOpen: (x, z, clear) => isOpen(x, z) && isClear(x, z, Math.min(3, clear)) && told.every(([a, b]) => Math.hypot(a - x, b - z) > 3),
        seed: 9,
      },
    );
  return [...singles, ...row, ...hedges, ...woods];
}
