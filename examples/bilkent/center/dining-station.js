/**
 * The restaurants of Bilkent Station, each as itself. Off photographs of their rooms: Şençam of June 2021 and December 2026, Pizza Il Forno of May 2026, Keffçe of November 2019, Cake Me of December 2021, Midpoint of October 2024 and May
 * 2026, and the front of Kafes Fırın and Cozinha (inside/27). Of Butcha and Deli Yengeç here no picture was found: theirs follow the rooms the same houses keep elsewhere in Ankara. How many tables there are is a guess.
 *
 * @module
 */
import { barLine, lampRow, tables, wallBench } from 'roamwright/geometry/rooms/dining-sets.js';
import { BACK, CUPS, LAID, LEFT, RIGHT, SET, UP, armchair, barChair, board, brick, bulb, buttoned, footed, kitchenBehind, padded, paint, pipe, plain, restaurant, shade, spots, wood } from './dining-kit.js'; // prettier-ignore

const BLACK = { colour: 0x232427 },
  NORTH = [94, 117],
  SOUTH = [127, 138],
  // a room of the row north of the water, and of the one south of it, between two walls
  north = (from, to, shop, rows, people) =>
    restaurant({ wide: to - from, ceiling: BLACK, ...shop }, [from, NORTH[0], to, NORTH[1]], '-z', rows, people),
  south = (from, to, shop, rows, people) =>
    restaurant({ wide: to - from, ceiling: BLACK, ...shop }, [from, SOUTH[0], to, SOUTH[1]], '+z', rows, people);

// ── midpoint: planks and bottles over a long bar, a yellow ring of light, grey buttoned sofas ──
const SAGE = 0x6f7a62,
  MUSTARD = 0xb0862f,
  GLOSSY = 0x5a3522;
const midpoint = south(
  152.6,
  175.6,
  { sign: 'midpoint', name: 'midpoint', browColor: 0x1b1d1f, door: 4, letters: { high: 0.5, color: 0xf2e6c4 }, floor: wood(0x8a6646), wall: paint(0x57534e), lamps: spots(2.6, 1.15) }, // prettier-ignore
  [
    ...barLine({
      ...{ at: [2.3, 5.4], turn: RIGHT, long: 8.4, counter: { color: 0x66727a, top: 0x8a6442, panel: 0.16 } },
      stools: { thing: 'highStool', high: 0.76, frame: { color: 0x232326 }, seat: { color: 0x2c2624 }, every: 0.74 },
      rack: { y: UP, drop: 1.8 },
      bears: [
        { thing: 'espressoMachine', along: 3.2, across: -0.05, turn: BACK },
        { thing: 'till', along: -3.6, turn: BACK },
        { ...CUPS, along: 2.2, across: -0.1 },
      ],
    }),
    ...lampRow({ from: [3.1, 1.4], to: [3.1, 9.4], every: 0.8, y: UP, lamp: { ...bulb(0xa07a34), drop: 1.5 } }),
    { thing: 'bottleRack', wide: 2.4, high: 2.4, wood: 0x6d4a30, places: [[0.3, 3.2, RIGHT], [0.3, 7.6, RIGHT]] }, // prettier-ignore
    { thing: 'glassRefrigerator', places: [[0.52, 5.4, RIGHT]] },
    ...tables({ places: [[6.6, 3], [6.6, 6], [6.6, 9]], ...{ wide: 1.4, deep: 0.8, chairs: 4 }, table: board(GLOSSY), chair: padded(SAGE), short: [1], bears: LAID }), // prettier-ignore
    ...tables({ places: [[11.2, 3], [11.2, 8.4]], ...{ wide: 1.4, deep: 0.8, chairs: 4 }, table: board(GLOSSY), chair: padded(SAGE), short: [0], bears: LAID }), // prettier-ignore
    ...tables({ places: [[15.4, 6.2], [18.8, 6.2], [15.4, 9.2], [18.8, 9.2]], ...{ wide: 1.4, deep: 0.8, chairs: 4 }, table: board(GLOSSY), chair: padded(MUSTARD), short: [2], bears: LAID }), // prettier-ignore
    // by the walk one sits deep, over coffee
    { thing: 'sofa', seats: 2, tufted: 3, cloth: 0x7c7d80, places: [[15.6, 0.9, BACK], [19.4, 0.9, BACK]] }, // prettier-ignore
    { thing: 'footTable', wide: 0.7, top: GLOSSY, places: [[15.6, 1.95], [19.4, 1.95]] }, // prettier-ignore
    { ...armchair(0x7c7d80, { back: 0.55 }), places: [[15, 2.95, 0.3], [16.3, 2.9, -0.3], [18.8, 2.95, 0.3], [20.1, 2.9, -0.2]] }, // prettier-ignore
    ...wallBench({ at: [22.5, 6.4], turn: LEFT, long: 7.4, every: 1.8, bench: { cloth: 0x6b6c70, back: 1 }, table: { ...board(GLOSSY), wide: 0.8, deep: 0.75 }, chair: padded(MUSTARD), bears: LAID.flat() }), // prettier-ignore
    { thing: 'ringChandelier', of: 'strip', rings: 1, wide: 2.6, tall: 0.22, drop: 1.05, color: 0xc89a2a, glass: 0xffd98a, y: UP, places: [[11.4, 5.6]] }, // prettier-ignore
    { ...shade(0xc89a2a, { wide: 0.34, high: 0.36, drop: 1.4 }), y: UP, places: [[15.4, 6.2], [18.8, 6.2], [15.4, 9.2], [18.8, 9.2]] }, // prettier-ignore
    { ...shade(0xc46a5a, { shape: 'drum', wide: 0.55, high: 0.45, drop: 1.2 }), y: UP, places: [[15.6, 1.95], [19.4, 1.95]] }, // prettier-ignore
    pipe(17.5, [13.4, 7.8], { color: 0x55565a, wide: 0.5 }),
  ],
  { staff: [1.35, 3.4, RIGHT], seats: ['paddedChair', 'tubChair'] },
);

// ── Deli Yengeç: blue chairs and cane, a wall of pebbles, white linen; a guess (see above) ──
const SEA = 0x3a5a8a;
const deliYengec = south(
  175.6,
  187.6,
  { sign: 'DELİ YENGEÇ', name: 'deliYengec', browColor: 0x1c4a5a, floor: wood(0xa9794c), wall: paint(0xded9cc), ceiling: { colour: 0xd8d2c4 }, lamps: spots(2.6, 1) }, // prettier-ignore
  [
    { thing: 'fishCounter', wide: 2.6, places: [[1.5, 3, RIGHT]] },
    ...barLine({ at: [1.5, 6.3], turn: RIGHT, long: 3.4, counter: { color: 0x8fa3ae, top: 0xb08a5c, panel: 0.2 }, bears: [{ thing: 'till', along: 1.1, turn: BACK }, { thing: 'platePile', along: -0.8 }] }), // prettier-ignore
    {
      thing: 'goodsShelves',
      wide: 2.6,
      y: 1.45,
      wood: 0x8fa3ae,
      goods: ['bottles', 'tins'],
      colors: [0xd9d6c8, 0x5a7a8a, 0x3f5a3f, 0xc8b27a],
      places: [[0.25, 4.8, RIGHT]],
    },
    // set in mortar in a dark frame, lit from its edges
    { thing: 'mosaicPanel', wide: 2.6, high: 2.7, y: 0.75, tile: 0.09, joint: 0.012, colors: [0xcfc2a4, 0xb9a988, 0xe0d6bd, 0xa08e70], grout: 0x6e6350, places: [[11.86, 5.4, LEFT]] }, // prettier-ignore
    ...tables({ places: [[5.2, 3.2], [5.2, 6.2], [5.2, 9.2], [8.9, 9.2]], ...{ wide: 1.35, deep: 0.8, chairs: 4 }, table: board(0xa9794c), chair: plain(SEA), short: [1], bears: SET }), // prettier-ignore
    ...tables({ places: [[9.2, 2.6], [9.2, 5.6, 0.5]], ...{ wide: 1, chairs: 3, apart: 0.36 }, table: { thing: 'roundTable', wood: 0xa9794c }, chair: { thing: 'wovenChair', cane: 0xb0854e, cushion: 0xd9d2c2, strand: 0.055 }, bears: SET }), // prettier-ignore
    { thing: 'curtain', wide: 1.7, long: 3.5, y: 3.8, cloth: 0xe9e6df, places: [[1.4, 10.75], [10.55, 10.75]] }, // prettier-ignore
    ...lampRow({ from: [5.2, 2], to: [5.2, 10.4], every: 2.8, y: UP, lamp: { thing: 'shadeLamp', shape: 'dome', wide: 0.62, high: 0.34, drop: 1.3, color: 0xb0854e, lining: 0xd9b582 } }), // prettier-ignore
    { thing: 'rubberPlant', places: [[11.3, 0.9]] },
  ],
  { seats: ['chair'] },
);

// ── Şençam: the round grill under its lit hood, patterned tiles, green buttoned chairs at tables of thick board ──
const GRILL = [3.42, 5.9],
  GRILL_TURN = 0.95,
  MOSS = 0x66672c,
  THICK = 0x9c6236,
  // round the grill, where the counter is free to sit at
  grillSeats = [-0.95, -0.62, -0.29, 0.04, 0.37, 0.7, 1.03, 1.36].map(off => {
    const turn = GRILL_TURN + off,
      far = 2.2 + 0.34;
    return [GRILL[0] + Math.sin(turn) * far, GRILL[1] - Math.cos(turn) * far, turn + BACK];
  }),
  // lozenges let into cream tiles: the pattern as it reads from across the room
  lozenges = Array.from({ length: 19 * 16 }, (_, i) => [188 + 0.35 + (i % 19) * 0.66, 127.55 + Math.floor(i / 19) * 0.66]).map(
    ([x, z], i) => {
      const half = i % 2 ? 0.2 : 0.13;
      return { surface: 'tile', tile: 0.2, colour: i % 2 ? 0x4b3a34 : 0x8a5346, wear: 0.2, outline: [[x - half, z], [x, z + half], [x + half, z], [x, z - half]] }; // prettier-ignore
    },
  );
const sencam = south(
  187.6,
  200.6,
  { sign: 'ŞENÇAM KÖFTECİSİ', name: 'sencam', browColor: 0x4a1f18, floor: { surface: 'tile', tile: 0.2, colour: 0xd9d0c0, wear: 0.2, patches: lozenges }, wall: paint(0x3b3735), lamps: spots(2.6, 1.1) }, // prettier-ignore
  [
    { thing: 'canopyKitchen', radius: 2.2, arc: 4.1, out: 0.45, head: UP, slope: 0.7, places: [[...GRILL, GRILL_TURN]] },
    { ...barChair(0x6b4526, 0x6b4526), places: grillSeats },
    { thing: 'steelTable', wide: 1.5, places: [[0.55, 8, RIGHT]] },
    { thing: 'busyStove', places: [[0.6, 6, RIGHT]] },
    { thing: 'glassRefrigerator', places: [[0.55, 1.7, RIGHT]] },
    ...tables({ places: [[8.7, 4.2], [11.4, 2.2], [11.4, 5.4], [11.4, 8.8], [8, 9.2]], ...{ wide: 0.95, deep: 1.5, chairs: 4 }, table: board(THICK), chair: buttoned(MOSS), short: [3], bears: LAID }), // prettier-ignore
    ...tables({ places: [[4, 9.6]], ...{ wide: 1.3, deep: 0.8, chairs: 2 }, table: board(THICK), chair: plain(0x5a3b24), bears: LAID }),
    // small shades of glass side by side on a black beam
    ...[[8.6, 3.2], [8.6, 5.4], [11.4, 4.4], [11.4, 7.4], [8.2, 8.4]].flatMap(([u, v]) => lampRow({ from: [u - 0.6, v], to: [u + 0.6, v], every: 0.24, y: UP - 0.02, lamp: { thing: 'shadeLamp', shape: 'drum', wide: 0.16, high: 0.15, drop: 0.85, bulb: 0.05, color: 0xe9d9b0, lining: 0xffe9bd } })), // prettier-ignore
    { thing: 'framedPicture', wide: 2.4, high: 1.4, shows: ['figure'], y: 1.4, places: [[12.9, 5.4, LEFT]] },
  ],
  { staff: [2.5, 6.5, GRILL_TURN], seats: ['sofa', 'chair'] },
);

// ── Cake Me: white counter, a wall of gold behind it, red shelves ──
const CREAM = 0xe6e2da,
  CRIMSON = 0x9c1f22;
const cakeMe = south(
  200.6,
  214,
  { sign: 'CAKE ME', name: 'cakeMe', browColor: 0xe9e6df, letters: { color: 0x2b2a29 }, floor: wood(0x6a4c36), wall: paint(0x9a7434), ceiling: { colour: 0x35322f }, lamps: spots(2.6, 1.1) }, // prettier-ignore
  [
    ...barLine({
      ...{ at: [1.9, 3.2], turn: RIGHT, long: 3.4, high: 1, counter: { color: CREAM, top: CREAM, of: 'stone', panel: 1.7 } },
      bears: [
        { thing: 'espressoMachine', along: 1, across: -0.05, turn: BACK },
        { ...CUPS, along: 0.1, across: -0.1 },
        { thing: 'till', along: -1.2, turn: BACK },
      ],
    }),
    { thing: 'chilledCase', wide: 2.4, bowed: true, color: CREAM, places: [[1.86, 6.12, RIGHT]] },
    { thing: 'goodsShelves', wide: 2.7, high: 1.1, y: 1.25, wood: CRIMSON, goods: ['bottles', 'tins'], colors: [0xe8dcc0, 0x6b3a22, 0xc98a3a, 0xb8424a], places: [[0.25, 2.6, RIGHT], [0.25, 5.6, RIGHT]] }, // prettier-ignore
    { thing: 'plainCounter', wide: 5.4, deep: 0.5, rail: null, color: CRIMSON, places: [[0.45, 4, RIGHT]] },
    ...tables({ places: [[6.1, 3], [6.1, 6.4], [9.4, 4.4], [9.4, 8], [6.1, 9.4]], ...{ wide: 0.8, chairs: 3 }, table: { thing: 'footTable', of: 'stone', top: 0xe9e6e0, metal: CRIMSON }, chair: plain(0xe2ddd2), short: [2], bears: LAID }), // prettier-ignore
    ...wallBench({ at: [12.9, 5.6], turn: LEFT, long: 7.6, every: 1.5, bench: { cloth: 0xb98a88, color: 0x4a352c }, table: { ...footed(0x7a5436, CRIMSON), wide: 0.75, deep: 0.7 }, chair: plain(0xe2ddd2), bears: [{ thing: 'teaGlass', y: 0.74 }, { thing: 'paperCup', y: 0.74 }] }), // prettier-ignore
    { thing: 'bulbString', wide: 8, sag: 0.45, y: 3.5, places: [[7.6, 3.4], [7.6, 7]] }, // prettier-ignore
    { thing: 'framedPicture', y: 1.5, wide: 0.9, high: 0.9, places: [[13.3, 3.6, LEFT], [13.3, 5.6, LEFT], [13.3, 7.6, LEFT]] }, // prettier-ignore
  ],
  { staff: [1.05, 2.6, RIGHT], seats: ['chair'] },
);

// ── Butcha: the butcher's own counter by the door, a leather bench along both walls; a guess (see above) ──
const butcha = north(
  152.6,
  164.6,
  { sign: 'BUTCHA', name: 'butcha', browColor: 0x1c1a19, letters: { color: 0xe9e4da }, floor: wood(0x6d4a32), wall: brick(0x5a3c32), lamps: spots(2.7, 1.1) }, // prettier-ignore
  [
    { thing: 'meatCounter', wide: 2.6, places: [[1.5, 3, RIGHT]] },
    { thing: 'refrigerator', places: [[0.5, 1.2, RIGHT]] },
    ...wallBench({ at: [0.45, 9.4], turn: RIGHT, long: 7.4, every: 1.85, bench: { cloth: 0x7a4128, back: 1.15 }, chairs: 2, table: { ...board(0x35241b), wide: 1.3, deep: 0.8 }, chair: padded(0x3d3330), bears: SET.flat() }), // prettier-ignore
    ...wallBench({ at: [11.4, 7.4], turn: LEFT, long: 11, every: 1.85, bench: { cloth: 0x7a4128, back: 1.15 }, chairs: 2, table: { ...board(0x35241b), wide: 1.3, deep: 0.8 }, chair: padded(0x3d3330), bears: SET.flat() }), // prettier-ignore
    ...tables({ places: [[5.9, 6.2], [5.9, 9.6]], ...{ wide: 0.95, deep: 1.7, chairs: 4 }, table: board(0x35241b), chair: padded(0x3d3330), bears: SET }), // prettier-ignore
    { ...shade(0x18191b, { shape: 'dome', wide: 0.6, high: 0.34, drop: 1.45 }), y: UP, places: [3.4, 8.6].flatMap(u => [5.2, 8, 10.8].map(v => [u, v])) }, // prettier-ignore
    ...kitchenBehind({ at: 14.4, wide: 11.85, color: 0x3b2c26 }),
    pipe(13, [5.9, 7.4, RIGHT]),
  ],
  { seats: ['paddedChair'] },
);

// ── Kafes Fırın: loaves and cakes behind glass all across, bistro chairs woven in many colours ──
const WEAVES = [0xc8682a, 0x2f7f86, 0x6a3f74, 0xb8a23a];
const kafesFirin = north(
  164.6,
  176,
  { sign: 'KAFES FIRIN', name: 'kafesFirin', browColor: 0x33291f, floor: wood(0x8b7156), wall: brick(0x6e5546), lamps: spots(2.6, 1.15) }, // prettier-ignore
  [
    { thing: 'chilledCase', wide: 2.6, color: 0x1f1e1e, base: 0.55, places: [[2.2, 10.4], [4.85, 10.4]] }, // prettier-ignore
    ...barLine({
      ...{ at: [7.55, 10.4], long: 2.7, high: 1.04, counter: { color: 0x1f1e1e, top: 0x7a5436 } },
      bears: [
        { thing: 'espressoMachine', along: 0.7, across: -0.05, turn: BACK },
        { thing: 'till', along: -0.8, turn: BACK },
      ],
    }),
    { thing: 'breadStand', wide: 2.6, places: [[2.2, 13.55], [5, 13.55]] }, // prettier-ignore
    { thing: 'coffeeCounter', places: [[7.6, 13.6]] },
    { thing: 'goodsShelves', wide: 2.6, high: 0.75, shelves: 2, y: 2, goods: ['boxes', 'tins'], colors: [0xc9a56a, 0x8a5a34, 0xe0d2b0, 0x4a5a3a], places: [[2.2, 14.2], [5, 14.2]] }, // prettier-ignore
    { thing: 'menuBoard', lit: true, panels: 3, y: 2.2, places: [[7.9, 14.3]] },
    ...WEAVES.flatMap(
      (cane, i) =>
      tables({ places: [[[2.2, 2.6], [2.2, 6.6]], [[9.2, 2.6], [9.2, 6.6]], [[4.5, 4.6]], [[7.1, 7.8]]][i], ...{ wide: 0.75, chairs: 3, apart: 0.34 }, table: { thing: 'footTable', top: 0x1f1e1e }, chair: { thing: 'wovenChair', wide: 0.54, deep: 0.54, strand: 0.06, cane, metal: 0x1f1e1e }, bears: [LAID[i % 3]] }), // prettier-ignore
    ),
    // glass in colours over the cakes
    ...[0xc8682a, 0x2f8a92, 0x8a2f3a, 0xc9a23a, 0x4f7a3a, 0x6a4f8a].map((glass, i) => ({ thing: 'shadeLamp', shape: 'bell', wide: 0.24, high: 0.3, drop: 1.45 + 0.18 * (i % 3), bulb: 0.07, color: glass, lining: glass, y: UP, places: [[1.4 + i * 1.45, 10.2]] })), // prettier-ignore
    { thing: 'bulbString', wide: 10.6, sag: 0.35, y: 3.6, places: [[5.7, 1.2], [5.7, 5]] }, // prettier-ignore
    { thing: 'piercedWall', wide: 11.2, high: UP, thick: 0.12, tiers: [], color: 0x4a3b32, places: [[5.7, 14.4]] },
    pipe(8.4, [5.7, 4.9, RIGHT], { color: 0x35363a }),
  ],
  { staff: [7.3, 11.35], seats: ['wovenChair'] },
);

// ── Pizza Il Forno: a bar of planks under a timber frame, white chairs at black-brown tables on squares ──
const PLANK = 0x5a3822;
const pizza = north(
  184,
  194,
  { sign: 'PIZZA IL FORNO', name: 'pizza', browColor: 0x6a1c1a, floor: { surface: 'flags', seed: 6, colour: 0x8f8a80, wear: 0 }, wall: paint(0x4a3b32), lamps: spots(2.5, 1.15) }, // prettier-ignore
  [
    ...barLine({
      ...{ at: [5, 9.4], long: 8, high: 1.12, counter: { color: PLANK, top: 0x70482c, panel: 0.14 } },
      bears: [
        { thing: 'till', along: -3.2, turn: BACK },
        { thing: 'orangePress', along: -2.1, across: -0.1 },
        { thing: 'platePile', along: -0.8, across: -0.1 },
        { thing: 'platePile', along: 1, across: -0.1 },
        { thing: 'glassRack', along: 2.9, racks: 3, across: -0.05 },
      ],
    }),
    // the frame over the bar, wire behind its openings, and the shelf with its boxes under it
    { thing: 'piercedWall', wide: 8.6, high: 1.05, y: 3.12, thick: 0.1, across: 7, head: 'flat', tiers: [{ foot: 0.16, high: 0.72, wide: 1.06 }], of: 'wood', color: PLANK, bars: [9, 6], bar: 0.008, frame: 0x26262a, places: [[5, 9.4]] }, // prettier-ignore
    { thing: 'barRack', y: 3.14, drop: 0.62, high: 0.42, shelves: 1, wide: 8.2, deep: 0.42, glasses: 0.2, bottles: [0x8a2420, 0x20351f, 0x1f2a4a, 0xc8b89a], places: [[5, 9.4]] }, // prettier-ignore
    ...lampRow({ from: [1.2, 8.95], to: [8.8, 8.95], every: 1.5, y: 3.12, lamp: { ...shade(0x141517, { wide: 0.34, high: 0.24 }), drop: 0.72 } }), // prettier-ignore
    ...tables({ places: [[2.2, 2.6], [7.8, 2.6], [2.2, 5.8], [7.8, 5.8]], ...{ wide: 1.35, deep: 0.85, chairs: 4 }, table: board(0x2a1f1a), chair: plain(0xdcd8cc), short: [1], bears: LAID }), // prettier-ignore
    ...tables({ places: [[5, 4.2]], ...{ wide: 0.85, deep: 0.85, chairs: 2 }, table: board(0x2a1f1a), chair: plain(0xdcd8cc), bears: LAID }), // prettier-ignore
    // the oven of brick, with its fire, and boxes piled beside it
    { thing: 'hoodedStove', wide: 1.5, high: 1.2, hood: 0.7, rise: 0.4, flue: UP - 2.32, places: [[7.7, 12]] },
    { thing: 'steelTable', wide: 2, places: [[4.6, 12.4]] },
    { thing: 'glassRefrigerator', places: [[2, 12.3]] },
    { thing: 'piercedWall', wide: 9.8, high: UP, thick: 0.12, tiers: [], color: 0x5a4a3e, places: [[5, 13.3]] },
    pipe(7, [5, 4.4, RIGHT], { color: 0x35363a }),
  ],
  { staff: [2.6, 10.3], seats: ['chair'] },
);

// ── Cozinha: black steel, a black counter, a pair of wings in cream and gold on the black wall, grey-green chairs ──
// Three rows of feathers to a wing, the longest at the edge, and a red heart between.
const feather = (long, broad) => [[0, -broad / 2], [long * 0.7, -broad * 0.6], [long, 0], [long * 0.7, broad * 0.5], [0, broad / 2]]; // prettier-ignore
const WINGS = [
  ...[-1, 1].flatMap(side =>
    [
      [1.75, 0.2, 9, 0xd9c9a0],
      [1.2, 0.18, 8, 0xc39a4c],
      [0.72, 0.15, 6, 0xe6dcc4],
    ].flatMap(([long, broad, many, color]) =>
      Array.from({ length: many }, (_, i) => {
        const turn = -0.75 + (1.35 * i) / (many - 1),
          reach = long * (1 - 0.35 * (i / (many - 1)));
        return {
          outline: feather(reach, broad).map(([x, y]) => [side * x, y]),
          at: [0.5 + side * 0.045, 0.56 + 0.018 * i],
          turn: side * turn,
          color,
        };
      }),
    ),
  ),
  { shape: 'disc', wide: 0.42, high: 0.62, at: [0.5, 0.58], color: 0xa8322a },
];
const cozinha = north(
  194,
  204,
  { sign: 'COZINHA', name: 'cozinha', browColor: 0x23302a, floor: wood(0x9a7a58), wall: paint(0x31363a), lamps: spots(2.6, 1.15) },
  [
    { thing: 'wallBanner', wide: 5, long: 2.4, rod: { metal: 0x17181a }, cloth: { folds: 1, deep: 0.004, border: 0, cloth: 0x17181a, figures: WINGS }, y: 3.75, places: [[0.1, 5.4, RIGHT]] }, // prettier-ignore
    ...tables({ places: [[5.6, 4], [5.6, 7.2]], ...{ wide: 0.8, deep: 0.8, chairs: 2 }, table: { ...footed(0x2a2523) }, chair: padded(0x76806a, 0x1f1c1a), bears: LAID }), // prettier-ignore
    ...wallBench({ at: [9.4, 6], turn: LEFT, long: 9, every: 1.8, bench: { cloth: 0x2c2b2b, color: 0x1a1a1b }, chairs: 2, table: { ...footed(0x2a2523), wide: 1.2, deep: 0.75 }, chair: padded(0x76806a, 0x1f1c1a), bears: LAID.flat() }), // prettier-ignore
    ...tables({ places: [[2, 2.6], [2, 5.6], [2, 8.6]], ...{ wide: 1.3, deep: 0.8, chairs: 4 }, table: board(0x2a2523), chair: padded(0x76806a, 0x1f1c1a), short: [1], bears: LAID }), // prettier-ignore
    ...barLine({ at: [3.6, 12.2], long: 6.4, counter: { color: 0x1c1d1f, top: 0x2f2b29, panel: 0.8 }, rack: { y: UP, drop: 1.8, color: 0x141517 }, bears: [{ thing: 'till', along: -2.4, turn: BACK }, { thing: 'platePile', along: 0.6, across: -0.1 }, { ...CUPS, along: 2, across: -0.1 }] }), // prettier-ignore
    ...lampRow({ from: [2, 1.6], to: [2, 9.6], every: 2.7, y: UP, lamp: { ...shade(0x2f8a92, { wide: 0.36, high: 0.4 }), drop: 1.35 } }),
    ...kitchenBehind({ at: 14.2, wide: 9.85, across: 2, color: 0x2a2d30 }),
    pipe(11, [5.6, 6, RIGHT], { color: 0x35363a }),
  ],
  { staff: [2.6, 13.1], seats: ['paddedChair'] },
);

// ── Keffçe: dark brick with black arches of iron, chairs in dusty pink, walnut tables set with plates, pots in a row ──
const PINK = 0xa8817b,
  WALNUT = 0x553a29;
const keffce = north(
  204,
  214,
  { sign: 'KEFFÇE', name: 'keffce', browColor: 0x3a2a1c, floor: { surface: 'tile', tile: 0.3, colour: 0x8a5140, wear: 0.35 }, wall: brick(0x5f5247, 0.45), lamps: spots(2.6, 1.1) }, // prettier-ignore
  [
    ...tables({ places: [[2.1, 2.8], [7.6, 2.8], [2.1, 6], [7.6, 6], [2.1, 9.2], [7.6, 9.2]], ...{ wide: 1.35, deep: 0.8, chairs: 4 }, table: board(WALNUT), chair: padded(PINK, 0x33251c), short: [2, 5], bears: SET }), // prettier-ignore
    // blind windows with round heads and black bars, as those to the court
    { thing: 'piercedWall', wide: 2.6, high: 3.5, thick: 0.09, across: 1, tiers: [{ foot: 0.7, high: 2.6, wide: 2.1 }], of: 'clay', color: 0x4c423a, bars: [4, 5], bar: 0.05, frame: 0x17181a, places: [[0.17, 4.4, RIGHT], [0.17, 7.8, RIGHT], [9.83, 4.4, LEFT]] }, // prettier-ignore
    // what is cooked that day, in its pots
    { thing: 'warmCounter', wide: 3.4, places: [[2.6, 12.4]] },
    { thing: 'plainCounter', wide: 1.4, places: [[5.02, 12.4]] },
    { thing: 'till', y: 0.9, places: [[5, 12.3, BACK]] },
    { thing: 'slatPanel', wide: 3.6, high: 3.5, broad: 0.16, gap: 0.008, wood: 0xa5713f, places: [[9.86, 11.6, LEFT]] },
    { ...shade(0x9a9b98, { shape: 'dome', wide: 0.7, high: 0.42, drop: 1.25 }), y: UP, places: [2.1, 7.6].flatMap(u => [4.4, 7.6].map(v => [u, v])) }, // prettier-ignore
    ...kitchenBehind({ at: 14.4, wide: 9.85, across: 2, color: 0x4a4038 }),
  ],
  { staff: [4.6, 13.35], seats: ['paddedChair'] },
);

/** By name: the shop as the plan has it, where whoever serves stands, and the seats of its guests. */
export const STATION_ROOMS = { midpoint, deliYengec, sencam, cakeMe, butcha, kafesFirin, pizza, cozinha, keffce };
