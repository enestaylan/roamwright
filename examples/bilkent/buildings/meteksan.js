/**
 * The campus market north of EE (OpenStreetMap way 194709274; map data © OpenStreetMap contributors, ODbL): one long hall of goods under a low roof of yellowish sheet, a store behind it, a café at
 * its south end, a yellow gabled porch before its two doors. In metres from the middle between them, turned as it stands. Its goods are `data/groceries.js`.
 * Known: outline, the east front and its porch. Guessed: everything within.
 *
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { GOODS as G, TICKETS as tickets } from '../data/groceries.js';

const PALE = 0xd8dadb,
  SHEET = 0x464952,
  YELLOW = 0xf6c721,
  DARK = 0x2b2d30,
  EAST = Math.PI / 2, // looks east, to the street
  WEST = -EAST,
  SOUTH = 0,
  NORTH = Math.PI;

const gondola = (z, goods) => ({ thing: 'longShelves', wide: 6.6, places: [[-9.7, z, SOUTH]], shelves: { goods }, tickets }),
  // what stands at the end of a row, towards the tills
  end = (z, goods) => ({ thing: 'displayShelves', wide: 0.86, high: 1.55, deep: 0.34, places: [[-6.32, z, EAST]], shelves: { shelves: 4, goods }, tickets }), // prettier-ignore
  aisle = (z, text) => ({ thing: 'aisleBoard', y: 3.5, drop: 0.55, wide: 1.5, places: [[-6.9, z, EAST]], board: { color: 0x3c6a4a }, words: { text, high: 0.14 } }), // prettier-ignore
  name = (text, x, z, yaw) => ({ thing: 'wallName', text, high: 0.26, color: 0x3c6a4a, y: 2.55, places: [[x, z, yaw]] });

const HALL = [
  // the cold wall at the back
  {
    thing: 'coolShelves',
    wide: 12,
    places: [[-14.78, -2, EAST]],
    goods: { goods: [G.milks, G.tubs, G.blocks, G.juices, G.tubs], tickets },
  },
  {
    thing: 'coolDoors',
    wide: 6,
    doors: 8,
    places: [[-14.78, 7.4, EAST]],
    goods: { goods: [G.waters, G.sodas, G.sodas, G.juices], tickets },
  },
  // cheese and meat, sold over the counter
  { thing: 'freshCounter', wide: 2.7, places: [[-10.9, -7.8, SOUTH]] },
  { thing: 'meatCounter', wide: 2.7, places: [[-8, -7.8, SOUTH]], cuts: { goods: G.cuts } },
  { thing: 'plainCounter', wide: 2.2, deep: 0.5, places: [[-10.9, -9.02, SOUTH]] },
  gondola(-5, [G.tins, G.tins, G.jars, G.flats, G.jars]),
  gondola(-2.6, [G.sacks, G.sacks, G.oils]),
  gondola(-0.2, [G.boxes, G.boxes, G.sweets]),
  gondola(2.2, [G.crisps, G.sweets, G.crisps, G.gums]),
  gondola(4.6, [G.waters, G.sodas, G.juices]),
  gondola(7, [G.jugs, G.flasks, G.papers]),
  gondola(9.4, [G.papers, G.flasks, G.notebooks, G.boxes]),
  end(-5, [G.jars, G.oils]),
  end(-0.2, [G.sweets, G.boxes]),
  end(4.6, [G.waters, G.juices]),
  end(9.4, [G.papers]),
  aisle(-3.8, 'KONSERVE'),
  aisle(-1.4, 'BAKLİYAT'),
  aisle(1, 'KAHVALTILIK'),
  aisle(3.4, 'ATIŞTIRMALIK'),
  aisle(5.8, 'İÇECEK'),
  aisle(8.2, 'TEMİZLİK'),
  name('ŞARKÜTERİ', -9.5, -9.32, SOUTH),
  name('MANAV', -2.9, -9.32, SOUTH),
  name('SÜT ÜRÜNLERİ', -15.29, -2, EAST),
  name('FIRIN', -6.4, 16.12, NORTH),
  // frozen things in the middle and along the south wall, bread beside them
  { thing: 'coolChest', wide: 2.4, places: [[-11.7, 12, SOUTH], [-9.2, 12, SOUTH]], goods: { goods: [G.frozen, G.pizzas, G.frozen] } }, // prettier-ignore
  { thing: 'coolDoors', wide: 4.8, doors: 6, places: [[-11.9, 15.58, NORTH]], goods: { goods: [G.frozen, G.pizzas, G.ices], tickets } },
  { thing: 'breadStand', wide: 2.4, places: [[-7.4, 15.72, NORTH]], goods: { goods: [G.loaves] } },
  { thing: 'breadStand', wide: 1.2, places: [[-5.4, 15.72, NORTH]], goods: { goods: [G.rolls] } },
  // fruit where one comes in
  { thing: 'fruitStand', wide: 4.4, rows: 3, places: [[-2.95, -8.15, SOUTH]], goods: { goods: [...G.greens, ...G.fruit] } },
  { thing: 'fruitStand', wide: 2.6, rows: 2, places: [[-1.15, -4.7, WEST]], goods: { goods: G.fruit } },
  { thing: 'palletPile', places: [[-4.5, -4.9, 0.05]], wide: 1, deep: 0.7, goods: { goods: { ...G.waters, run: 12, layers: 2 } } },
  // the tills
  ...[4.1, 6.2, 8.3].map((z, i) => ({
    ...{ thing: 'checkout', places: [[-3.4, z, SOUTH]], number: { text: String(i + 1) }, sign: { isOpen: i !== 0 } },
    trim: 0x3c6a4a,
    goods: { goods: ['boxes', 'bottles', 'tins'] },
  })),
  // sweets one takes while one waits
  { thing: 'displayShelves', wide: 0.9, high: 1.15, deep: 0.26, places: [[-5.15, 5, WEST], [-5.15, 7.1, WEST]], shelves: { shelves: 5, goods: [G.gums, G.sweets] } }, // prettier-ignore
  { thing: 'watchedWay', wide: 1.8, places: [[-1.05, -0.9, EAST], [-1.05, 7, EAST]] }, // prettier-ignore
  { thing: 'handBaskets', color: 0x3c6a4a, places: [[-0.8, 1.0, EAST], [-0.8, -2.75, EAST]] }, // prettier-ignore
  { thing: 'shoppingTrolley', grip: 0x3c6a4a, places: [[-5.3, -2.5, 0.5], [-7.6, 10.9, 1.4]] }, // prettier-ignore
  // papers, magazines and copybooks by the way out
  { thing: 'displayShelves', wide: 2.4, high: 1.35, deep: 0.3, places: [[-0.62, 11.2, WEST]], shelves: { shelves: 3, goods: [G.news] } },
  { thing: 'displayShelves', wide: 2.6, high: 1.5, deep: 0.3, sides: 2, places: [[-2.9, 12.6, EAST]], shelves: { shelves: 5, goods: [G.magazines, G.notebooks] }, tickets }, // prettier-ignore
  { thing: 'coolChest', wide: 1.3, parts: 2, places: [[-0.85, 14.6, WEST]], goods: { goods: [G.ices] } },
  { thing: 'palletPile', places: [[-3.4, 15.3, 0.03]], goods: { goods: { ...G.papers, run: 8, layers: 3 } } },
  { thing: 'noticeBoard', wide: 1.2, high: 0.9, y: 1.1, places: [[-1.2, 16.12, NORTH]] },
  { thing: 'doormat', wide: 1.6, deep: 1, cloth: 0x9a1f22, places: [[-0.95, -0.9, EAST]] },
];

const STORE = [
  { thing: 'palletPile', places: [[-9.6, -13.2, 0.04], [-9.6, -15, -0.06], [-11.2, -13.1, 0.08]], goods: { goods: { form: 'carton', wide: 0.3, high: 0.22, deep: 0.26, labels: ['biskuvi', 'cay', 'su'], layers: 4, run: 9 } } }, // prettier-ignore
  { thing: 'palletPile', places: [[-11.2, -15.1, 0]], goods: { goods: { ...G.waters, run: 14, layers: 3 } } },
  { thing: 'steelShelves', wide: 2, places: [[-15.05, -11, EAST], [-15.05, -13.2, EAST], [-15.05, -15.4, EAST]] }, // prettier-ignore
  { thing: 'steelShelves', wide: 2, places: [[-9.6, -9.75, NORTH], [-7.4, -9.75, NORTH]] }, // prettier-ignore
  { thing: 'refrigerator', places: [[-5.9, -10.1, WEST], [-5.9, -11, WEST]] }, // prettier-ignore
  { thing: 'trolley', places: [[-7.6, -14.3, 0.3]] },
  { thing: 'trolleyRow', count: 4, grip: 0x3c6a4a, places: [[-8.4, -17.9, EAST]] },
];

/** The hall between its store and its café. */
export default {
  name: 'Meteksan Market',
  at: [194.9, -383.5],
  y: -31.2,
  turn: 0.1248,
  outline: [
    [-15.6, -16.7],
    [-15.6, 27.35],
    [0, 27.35],
    [0, -16.7],
    [-2.65, -16.7],
    [-2.65, -19],
    [-11.8, -19],
    [-11.8, -16.7],
  ],
  style: {
    dressing: 'today',
    floor: { surface: 'tile', colour: 0xcfccc2, wear: 0.35 },
    wall: { surface: 'paint', colour: 0xe9e6dc, wear: 0.15 },
    ceiling: { surface: 'panel', colour: 0xdedfdb, high: 3.5 },
    door: { color: 0xb9bcbc },
  },
  storeys: [
    {
      height: 4.6,
      rooms: {
        cut: 'z',
        at: [-9.4, 16.2],
        parts: [
          {
            cut: 'x',
            at: [-5.4],
            parts: [
              {
                ...{ name: 'store', floor: { surface: 'concrete', colour: 0x9c9a94 }, things: STORE },
                doors: [
                  { to: 'hall', at: [-13.4, -9.4], wide: 1.3, leaves: 2, swings: 'both', look: { peep: [0.3, 1.1, 1.6], kick: 0.5 } },
                  { at: [-6.4, -19], wide: 1.8, high: 2.4, leaves: 2, name: 'yard' },
                ],
              },
              {
                cut: 'z',
                at: [-13],
                parts: [
                  { name: 'office', use: 'office', doors: ['store'] },
                  {
                    ...{ name: 'staff', doors: [{ to: 'store', along: 0.2 }] },
                    things: [
                      { thing: 'lockers', places: [[-4.2, -9.75, NORTH]] },
                      { thing: 'table', wide: 1.2, deep: 0.8, places: [[-1.8, -11.4, 0]] },
                      { thing: 'chair', places: [[-1.8, -10.7, NORTH], [-1.8, -12.1, 0]] }, // prettier-ignore
                    ],
                  },
                ],
              },
            ],
          },
          {
            ...{ name: 'hall', serves: 'shop', things: HALL, lamps: { every: 2.6, power: 1.1, colour: 0xfff6e6 } },
            doors: [
              { at: [0, -0.9], wide: 1.7, high: 2.3, leaves: 2, kind: 'sliding', glazed: { wide: 3.1, high: 2.85, across: 3, up: [2.3, 0.55], frame: DARK }, name: 'main' }, // prettier-ignore
              { at: [0, 7], wide: 1.7, high: 2.3, leaves: 2, kind: 'sliding', glazed: { wide: 3.1, high: 2.85, across: 3, up: [2.3, 0.55], frame: DARK }, name: 'out' }, // prettier-ignore
            ],
          },
          {
            cut: 'x',
            at: [-10.2],
            parts: [
              {
                cut: 'z',
                at: [22.2],
                parts: [
                  { name: 'galley', use: 'kitchen', doors: ['cafe'] },
                  { name: 'washroom', use: 'washroom', doors: ['cafe'] },
                ],
              },
              {
                ...{ name: 'cafe', use: 'cafe', towards: '-x', floor: { surface: 'wood', colour: 0x8a6a4a, wear: 0.4 } },
                wall: { surface: 'paint', colour: 0xe4d6bd, wear: 0.15, dado: { high: 1.1, surface: 'wood', colour: 0x6d4c33 } },
                lamps: { every: 3, power: 0.6, colour: 0xffe2b8 },
                doors: [{ at: [0, 21.6], wide: 1.6, high: 2.3, leaves: 2, glazed: { wide: 6.6, high: 2.85, across: 5, up: [2.3, 0.55], frame: DARK } }], // prettier-ignore
              },
            ],
          },
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'render', colour: 0xd3cbb8, wear: 0.45 },
    thick: 0.3,
    windows: null,
    bands: { low: 3.15, high: 4.35, out: 0.08, storeys: [0], surface: 'metal', colour: SHEET, wear: 0.4 },
  },
  fronts: [
    {
      near: [0.2, 4],
      wall: { surface: 'panel', colour: PALE, wear: 0.35 },
      windows: { band: true, every: 1.62, sill: 0.15, head: 2.85, sunk: 0.14, panes: [1, 2], bar: 0.06, frame: DARK, room: 'hall' },
      bands: [
        { low: 3.05, high: 4.42, out: 0.2, storeys: [0], surface: 'metal', colour: SHEET, wear: 0.35 },
        { low: 4.42, high: 4.54, out: 0.26, storeys: [0], surface: 'metal', colour: 0x3f484f, wear: 0.3 },
      ],
    },
  ],
  roof: { kind: 'pitched', slope: 0.17, eave: 0.32, surface: 'metal', colour: 0xd9cfa0, wear: 0.4, parts: [[[-15.6, -16.7], [-15.6, 27.35], [0, 27.35], [0, -16.7]]] }, // prettier-ignore
};

// The tables are like Marmara's. Shoppers walk south along x 1.55 before turning in at the café doors. Keep both legs of that walk open.
const cafeTable = (at, turn, chairs, drinks) =>
  tableWithChairs(at, {
    turn,
    chairs,
    wide: 0.88,
    deep: 0.88,
    apart: 0.36,
    table: { thing: 'footTable', high: 0.74, round: false, of: 'polished', top: 0xffebd4, metal: 0x262526 },
    chair: { thing: 'wovenChair', wide: 0.6, deep: 0.58, cane: 0x22201f, metal: 0x211e1c },
    bears: [{ thing: 'napkinBox', y: 0.74, color: 0xddd6c4 }, ...drinks],
  });

/** What stands before its doors. */
export const around = {
  gables: [{ from: [4.15, 8.75], to: [4.15, -2.65], deep: 4.08, under: 2.97, rise: 0.75, heel: 0.98, beam: 0.28, eave: 0, bars: 0, slats: 3, frames: 2, postColour: PALE, base: 0, colour: YELLOW, wear: 0.14, roof: { surface: 'metal', colour: SHEET } }], // prettier-ignore
  aprons: [
    { outline: [[0, -3], [0, 9], [4.6, 9], [4.6, -3]], y: 0, surface: 'flags', colour: 0x9a9892, wear: 0.5 }, // prettier-ignore
    // the café's terrace
    { outline: [[0, 16.4], [0, 27.3], [4.4, 27.3], [4.4, 16.4]], y: 0, surface: 'flags', colour: 0xd1c3af, wear: 0.5 }, // prettier-ignore
  ],
  ways: [
    { line: [[2.5, -16], [2.5, -3]], width: 4.9, surface: 'flags', colour: 0x94928c, wear: 0.55 }, // prettier-ignore
    { line: [[2.5, 9], [2.5, 16.4]], width: 4.9, surface: 'flags', colour: 0x94928c, wear: 0.55 }, // prettier-ignore
  ],
  things: [
    ...cafeTable([2.77, 18.05], NORTH - 0.06, 2, []),
    ...cafeTable([1.72, 24.85], NORTH + 0.04, 3, [{ thing: 'teaGlass', y: 0.74 }]),
    {
      thing: 'wayBoard',
      posts: 1,
      post: 0.05,
      deep: 0.36,
      wide: 0.4,
      high: 1.07,
      each: 0.44,
      rows: ['P'],
      barred: true,
      sleeve: [0x9e4230, 0xeee4d0, 0x9e4230, 0xeee4d0, 0x9e4230],
      color: 0xd3b483,
      metal: 0x433932,
      ink: 0x312f2b,
      places: [[3.88, 23.5, EAST + 0.35]],
    },
    { thing: 'wallName', text: 'METEKSAN', high: 0.55, out: 0.05, of: 'glow', color: 0xf1f2ee, y: 3.23, places: [[4.17, 4.15, EAST]] },
    { thing: 'wallName', text: 'market', high: 0.27, out: 0.05, of: 'glow', color: 0xf1f2ee, y: 3.23, places: [[4.17, 1.25, EAST]] },
    { thing: 'glassCanopy', wide: 2.6, deep: 1.1, high: 2.95, places: [[0.02, -0.9, EAST], [0.02, 7, EAST]] }, // prettier-ignore
    { thing: 'wallName', text: 'GİRİŞ', high: 0.16, color: 0xf2f0e6, y: 2.62, places: [[0.03, -0.9, EAST]] },
    { thing: 'wallName', text: 'ÇIKIŞ', high: 0.16, color: 0xf2f0e6, y: 2.62, places: [[0.03, 7, EAST]] },
    { thing: 'wallName', text: 'KAFE', high: 0.4, of: 'glow', color: 0xf1f2ee, y: 3.5, places: [[0.22, 21.6, EAST]] },
    { thing: 'doormat', wide: 1.8, deep: 1.5, cloth: 0x9a1f22, places: [[1, -0.9, EAST], [1, 7, EAST], [0.7, 21.6, EAST]] }, // prettier-ignore
    { thing: 'trolleyRow', count: 9, grip: 0x3c6a4a, places: [[0.62, 2.7, 0]] },
    { thing: 'displayShelves', wide: 1.1, high: 1.2, deep: 0.3, places: [[0.3, 4.9, EAST]], shelves: { shelves: 3, goods: [G.news] } },
    { thing: 'coolChest', wide: 1.3, parts: 2, places: [[0.72, 9.6, EAST]], goods: { goods: [G.ices] } },
    { thing: 'bench', wide: 1.8, places: [[0.55, 12.2, EAST], [3.4, -1.9, NORTH]] }, // prettier-ignore
    { thing: 'wasteBin', places: [[0.4, 13.6, EAST], [3.7, 8.2, EAST], [0.35, -2.5, EAST]] }, // prettier-ignore
    { thing: 'noticeBoard', wide: 1.4, high: 1, y: 1, places: [[0.02, -13.8, EAST]] },
    { thing: 'pottedPlant', high: 1.3, places: [[0.56, 17.24, 0], [3.63, 26.55, 0.8], [0.58, 26.67, 1.7]] }, // prettier-ignore
    { thing: 'palletPile', places: [[-4.2, -17.6, 0.05], [-3.6, -18.6, -0.1]], y: 0, goods: { goods: { form: 'carton', wide: 0.3, high: 0.22, deep: 0.26, labels: ['su', 'cay'], layers: 3, run: 9 } } }, // prettier-ignore
  ],
  parasols: [
    {
      places: [
        [3.78, 17.96],
        [2.76, 24.85],
      ],
      sides: 4,
      reach: 2.06,
      height: 2.36,
      rise: 0.46,
      hem: 0.16,
      sag: 0.09,
      translucent: true,
      wear: 0.1,
      colours: [0xfff4cf],
      hemColour: 0xd6d6e2,
      pole: 'metal',
      poleColour: 0xffe8c9,
      ballast: 0.82,
      ballastColour: 0xa29f9e,
    },
  ],
  services: { pipes: 12, units: 3, hoods: 2, seed: 4 },
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'porch', eye: [15, 1.7, -7], look: [0, 2.4, 4] },
  { name: 'front', eye: [22, 2.2, 22], look: [0, 2, 2] },
  { name: 'in', eye: [-1.6, 1.65, -0.7], look: [-13, 1.2, -4] },
  { name: 'aisle', eye: [-5.7, 1.6, 3.4], look: [-14, 1.3, 3.2] },
  { name: 'tills', eye: [-0.8, 1.7, 1.6], look: [-6, 1.1, 8] },
  { name: 'cold', eye: [-13.4, 1.65, 9.6], look: [-14.2, 1.2, -4] },
  { name: 'counter', eye: [-9.6, 1.65, -5.9], look: [-9.4, 1.2, -9.4] },
  { name: 'fruit', eye: [-4.9, 1.65, -3], look: [-2, 0.8, -8.6] },
  { name: 'back', eye: [-5, 1.65, 10.6], look: [-11, 1, 15.6] },
  { name: 'cafe', eye: [-0.9, 1.6, 26.4], look: [-9, 1.1, 18.5] },
  { name: 'store', eye: [-6.6, 1.65, -17.6], look: [-12, 1, -11] },
];

/** Drawn after the map and pictures of the place. */
export const known = [
  'outline, the porch before it (map)',
  'white panels with dark glass between, a grey-blue sheet band over them, two sliding doors, in at the north and out at the south',
  'the yellow steel gable with silver letters, red mats, a bench, bins',
  'a portable parking prohibition by the market',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -31.2 m',
  'where everything stands within',
  'the size of the café and what is behind it',
  'terrace furniture after Marmara, position of the parking sign',
];
/** What the map tells of it. */
export const place = {
  name: 'Meteksan Market',
  x: 192,
  z: -382,
  h: 5,
  desc: "The campus's own grocery, under a yellow steel gable: shelves, a counter for cheese and meat, fruit by the door, and a café at its south end.",
};
