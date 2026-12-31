/**
 * Bilkent Station, the street of restaurants in the east of Bilkent Center, in the plan's own metres: a pitched glass roof on black trusses, a winding channel of water with green islands, street lamps of cast iron, green
 * boards that show the way, silver ducts and black domes over the tables. Read off the photographs; how long it is and who stands where is a guess.
 *
 * @module
 */
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';
import { SLIDING } from './outside.js';
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { STATION } from './shops.js';

const [WEST, EAST] = [152.6, 214],
  [NORTH, SOUTH] = [117, 127], // of the walk
  MIDDLE = (NORTH + SOUTH) / 2,
  WALK = 2.45, // clear of the lamps and the chairs on each side of the channel
  SIDEWAYS = Math.PI / 2,
  STEEL = 0x24272a,
  WALNUT = 0x5a4030;

const along = (from, to, every) => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);

const CHAIR = { thing: 'chair', wood: 0x3a2c22 },
  TABLES = [
    ...along(158, 172, 3.4).map((x, i) => [x, NORTH + 1.3 + 0.16 * (i % 2)]),
    ...along(188.6, 210, 3.5).map((x, i) => [x, NORTH + 1.3 + 0.16 * (i % 2)]),
    ...along(158, 210, 3.9).filter(x => Math.abs(x - 180) > 5).map((x, i) => [x, SOUTH - 1.3 - 0.16 * (i % 2)]), // prettier-ignore
  ];

const things = [
  {
    thing: 'waterRun',
    line: [[-25, 0.3], [-17, -0.7], [-8, 0.6], [0, -0.2], [8, 0.8], [16, -0.6], [25, 0.2]], // prettier-ignore
    ...{ wide: 2.1, sway: 0.12, color: 0x796c5b, water: 0x1b2012, turf: 0x283715, islands: 6, island: 2.6, places: [[185.5, MIDDLE, 0]] },
  },
  // Each post stands on the dry side of a bend, between the kerb and the walk.
  { thing: 'castLamp', post: { high: 3.1 }, places: [161, 168.5, 177.5, 185.5, 193.5, 201.5, 209.5].map((x, i) => [x, MIDDLE + (i % 2 ? 1.75 : -1.75)]) }, // prettier-ignore
  ...TABLES.flatMap((at, i) =>
    tableWithChairs(at, {
      wide: 0.8,
      deep: 0.8,
      chairs: 2,
      turn: SIDEWAYS,
      table: { thing: 'slatTable', color: WALNUT },
      chair: CHAIR,
      bears: i % 3 === 1 ? [] : [{ thing: i % 2 ? 'paperCup' : 'teaGlass', y: 0.74 }],
    }),
  ),
  // what hangs under the glass
  { thing: 'shadeLamp', y: 8.4, ...{ wide: 0.95, high: 0.5, drop: 3.4, shape: 'dome', bulb: 0.16, color: 0x17191b }, places: along(157, 211, 6).flatMap((x, i) => [[x, NORTH + 1.9 + (i % 2) * 0.5], [x + 3, SOUTH - 1.9 - (i % 2) * 0.5]]) }, // prettier-ignore
  ...[NORTH + 1, SOUTH - 1].map(z => ({ thing: 'airDuct', y: 8.82, long: 57, wide: 0.68, round: true, drop: 2.65, mouths: 3.4, of: 'iron', color: 0x66676b, places: [[183, z, 0]] })), // prettier-ignore
  // green boards over the way, and the red round box beside the lamp
  ...[
    [170, 'ŞENÇAM  >\nCOZINHA  >'],
    [196, 'KEFFÇE  >\nMIDPOINT  <'],
  ].map(([x, text]) => ({
    ...{ thing: 'aisleBoard', y: 8.4, drop: 4.2, wide: 1.9, high: 0.72, places: [[x, MIDDLE - 3.1, SIDEWAYS]] },
    ...{ board: { color: 0x1f5a34 }, words: { text, high: 0.15, lead: 1.9 } },
  })),
  { thing: 'plantTub', places: [[155.6, NORTH + 1.6], [155.6, SOUTH - 1.6], [177.4, SOUTH - 1.5], [182.6, SOUTH - 1.5]] }, // prettier-ignore
  { thing: 'paddedBench', wide: 1.8, places: [[180, SOUTH - 1.4, Math.PI]] },
  { thing: 'roundBin', color: 0x2b2c2e, places: [[176, NORTH + 1], [212.6, SOUTH - 1.2]] }, // prettier-ignore
  { thing: 'shopFront', wide: 9.6, high: 4.4, brow: 1.2, door: 3.8, browColor: 0x17191b, name: { text: 'BİLKENT SİNEMASI', high: 0.55, fit: 8 }, places: [[EAST - 0.16, MIDDLE, -SIDEWAYS]] }, // prettier-ignore
];

/**
 * @param {number} height Height of the storey in metres.
 * @returns {object} The walk and its two rows of restaurants, cut into the plan between x 152.6 and 214.
 */
export const stationRooms = height =>
  shopArcade({
    ...{ area: [WEST, 94, EAST, 138], along: 'x', height },
    walk: {
      ...{ name: 'station', things },
      floor: { surface: 'flags', seed: 60, colour: 0xc9b79c, wear: 0.35 },
      wall: { surface: 'paint', colour: 0x3a3b3c, wear: 0.2 },
      ceiling: { surface: 'paint', colour: 0x2a2c2e },
      lamps: { every: 5, power: 0.8, colour: 0xffe2b8 },
      dressing: null,
      dress: { grid: 0, lights: 0, seats: 0, bins: 0, panels: { thing: 'slatPanel', lying: true, broad: 0.09, gap: 0.12, wood: WALNUT } },
      rooflights: { at: [[(WEST + EAST) / 2, MIDDLE, 58, 6.6]], high: 0.5, colour: STEEL, lining: 0x33363a, pitched: { rise: 2.2, truss: 4.8, every: 1.6 } }, // prettier-ignore
      doors: [
        {
          ...{ at: [152.75, MIDDLE], ...SLIDING },
          glazed: { wide: 8.4, high: 5, across: 6, up: [2.4, 1.3, 1.3], bar: 0.08, frame: SLIDING.look.color },
        },
      ],
    },
    back: { deep: NORTH - 94, shops: STATION.north },
    front: { deep: 138 - SOUTH, shops: STATION.south },
  }).rooms;

/** Where its people go up and down, `[[x, z], [x, z]]` each. */
export const stationWays = [
  [[156, MIDDLE - WALK], [212, MIDDLE - WALK]], // prettier-ignore
  [[156, MIDDLE + WALK], [212, MIDDLE + WALK]], // prettier-ignore
];
