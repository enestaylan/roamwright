/**
 * What else stands about the campus on a day of term, and where: a club at its stand, banners, carts, bicycles, what serves the houses and stands at their walls. Rows for `buildFitting`: `x` and
 * `z`, metres, and `turn`, the way each looks, radians from south towards east; whatever else a row says is its own.
 * @module
 */
const HALF = Math.PI / 2,
  NAVY = 0x24507a,
  AMBER = 0xe5a722,
  WHITE = 0xf3f2ee,
  GREEN = 0x2f5f46; // of the stands for bicycles before the engineers' house

// white and pale blue above a yellow foot, as those by the ivy at the head of the walk
const rollUp = (words, { ground = WHITE, ink = 0x22303f, disc = 0xbcd6e4 } = {}) => ({
  print: {
    ground,
    bands: [{ from: 0, to: 0.15, colour: AMBER, slant: 0.05 }, { from: 0.87, to: 1, colour: NAVY }], // prettier-ignore
    shapes: [{ disc: [0.5, 0.53, 0.26], colour: disc }],
    words: [
      { text: words[0], at: 0.915, high: 0.075, colour: WHITE },
      ...words.slice(1).map((text, i) => ({ text, at: 0.79 - i * 0.055, high: 0.06, colour: ink })),
    ],
    lines: [{ from: 0.2, to: 0.34, count: 5, colour: ink }],
  },
});

/** The clubs that have a stand out today; their names are those of the university's own list. */
export const CLUB_STANDS = [
  {
    ...{ x: -25.7, z: 333.6, turn: -HALF, pick: 0.31 },
    stand: {
      ...{ name: 'IEEE BILKENT', says: 'STUDENT BRANCH', tables: 2, cloth: NAVY, heaps: 3, tent: { colour: 0xe9e8e2, rise: 0.2, rails: true }, speaker: true },
      rollUps: [rollUp(['IEEE', 'STUDENT BRANCH', 'BILKENT']), rollUp(['ROBOTS', 'WORKSHOP'], { disc: 0xd9dfe2 })],
    },
  },
  {
    ...{ x: -19.9, z: 12.8, turn: 0.05, pick: 0.62 },
    stand: {
      ...{ name: 'YOUNG TEMA', says: 'PLANT A TREE WITH US', cloth: 0x2c5a3a, heaps: 4, chair: 0x3a3d40 },
      rollUps: [rollUp(['YOUNG TEMA', 'BILKENT'], { disc: 0x9dbb7c })],
    },
  },
]; // prettier-ignore

/** Carts, each with who sells at it. */
export const CARTS = [
  { kind: 'cart', form: 'popcorn', x: -25.4, z: 270.4, turn: Math.PI - 0.12, pick: 0.2 },
  {
    kind: 'cart',
    form: {
      base: 'rings',
      name: 'SİMİT',
      goods: [
        { what: 'rings', on: 'case', high: 3 },
        { what: 'rings', on: 'top', across: [0.1, 0.6], high: 2 },
      ],
    },
    x: -46.6,
    z: 14.1,
    turn: 0.08,
    pick: 0.7,
  },
];

const BANNERS = [
  // before the stairs up to the square, high enough to walk under
  { kind: 'polesBanner', x: -29.6, z: -13.4, turn: Math.PI, both: true, long: 5.6, high: 0.95, up: 2.7, print: { ground: 0xf2f1ec, bands: [{ from: 0, to: 0.1, colour: AMBER }, { from: 0.9, to: 1, colour: NAVY }], words: [{ text: 'WELCOME TO BILKENT', at: 0.36, high: 0.34, colour: NAVY }] } },
  { kind: 'polesBanner', x: 212.4, z: 141.4, turn: 2.2, both: true, long: 6, high: 1, up: 2.6, pick: 0.8, print: { ground: 0xc8322b, words: [{ text: 'MAYFEST', at: 0.27, high: 0.5, colour: WHITE }] } },
  { kind: 'featherFlag', x: 218, z: 141, turn: -0.8, name: 'MAYFEST', colour: 0xe0a326, second: 0xc8322b, pick: 0.3 },
  { kind: 'featherFlag', x: 211.6, z: 137, turn: -1, name: 'MAYFEST', colour: NAVY, second: AMBER, pick: 0.7 },
  { kind: 'featherFlag', x: -40.6, z: 268.4, turn: HALF, name: 'SPORTS', colour: NAVY, second: AMBER, pick: 0.5 },
  // on the paving before the arcade of the scientists
  { kind: 'postNotice', x: -42.4, z: 157.2, turn: 2.2, print: { ground: 0xf0c22a, words: [{ text: 'QUIET PLEASE', at: 0.72, high: 0.05 }, { text: 'EXAM TODAY', at: 0.56, high: 0.05 }], lines: [{ from: 0.14, to: 0.44, count: 4 }] } },
  { kind: 'postNotice', x: -40.9, z: 158.5, turn: 2.45, round: true, size: [0.42, 0.42], print: { ground: 0xf1f0ea, bands: [{ from: 0.78, to: 1, colour: 0x1d2023 }], words: [{ text: 'SEMINAR', at: 0.83, high: 0.05, colour: WHITE }], lines: [{ from: 0.12, to: 0.7, count: 6 }] } },
]; // prettier-ignore

const CYCLES = [
  { kind: 'bicycles', x: 20.4, lock: true, z: -91.7, turn: 0.5, count: 5, parked: 0.6, colour: GREEN, pick: 0.42 },
  { kind: 'bicycles', x: -40.3, lock: true, z: 277.6, turn: HALF, count: 4, parked: 0.45, colour: GREEN, pick: 0.13 },
  { kind: 'bicycles', x: 92.2, z: -189.4, turn: Math.PI, count: 3, parked: 0.7, colour: 0x8d9092, pick: 0.77 },
  // left where whoever rode it sat down on the grass
  { kind: 'bicycle', form: 'trail', x: 112.8, z: -259.2, turn: 0.4 },
  { kind: 'bicycle', form: 'stepThrough', x: 14.6, z: 45.4, turn: 1.4 },
  { kind: 'bicycle', form: 'town', x: 36.2, z: -96.6, turn: 2.2 },
  { kind: 'kickScooters', x: 0.6, z: 25.4, turn: -HALF, count: 3, paint: 0x5f9a35, pick: 0.2 },
  { kind: 'kickScooters', x: 3.4, z: -76.05, turn: 0.4, count: 4, loose: 0.5, paint: 0x5f9a35, pick: 0.63 },
  { kind: 'kickScooters', x: -23.6, z: 149.6, turn: 2.4, count: 2, loose: 0.6, paint: 0xd8d9d7, trim: 0xd8d9d7, pick: 0.9 },
  // the couriers of the kitchens, and one who rides in to work
  { kind: 'scooters', x: -46.4, z: 303.6, turn: Math.PI, count: 2, forms: ['courier'], pick: 0.4 },
  { kind: 'scooters', x: 94.9, z: -189.4, turn: Math.PI - 0.1, count: 1, forms: ['motorbike'], pick: 0.6 },
]; // prettier-ignore

const HYDRANT = { kind: 'hydrant', form: 'pillar', pick: 0.4 },
  CABINET = { kind: 'cabinet', pick: 0.7 };
const SERVICES = [
  { ...HYDRANT, x: 88.6, z: -159.6, turn: 0.5 },
  { ...HYDRANT, x: -2.4, z: 112, turn: -0.2 },
  { ...HYDRANT, x: 30.1, z: -104.5, turn: 1.07, form: 'pair' },
  { ...HYDRANT, x: 40.6, z: 28.6, turn: Math.PI },
  { ...HYDRANT, x: 63.6, z: 103.8, turn: 0.4 },
  { ...HYDRANT, x: 112.6, z: -196.4, turn: -HALF },
  { ...HYDRANT, x: 124.6, z: -308.8, turn: -0.4 },
  { ...HYDRANT, x: -46.6, z: 300.2, turn: HALF },
  { ...CABINET, x: -58.4, z: 57.2, turn: HALF, danger: true, colour: 0x5d6a5c },
  { ...CABINET, x: 99.4, z: -124.4, turn: HALF, size: [0.8, 0.36, 1.45], doors: 1, label: 'K 12', pick: 0.9 },
  { ...CABINET, x: 0.4, z: 111.4, turn: -0.05, size: [0.9, 0.38, 1.25], doors: 1, danger: true, colour: 0x9b9d97 },
  { ...CABINET, x: 124.8, z: -298.6, turn: 0, danger: true, colour: 0x8e8f89, pick: 0.2 },
  { ...CABINET, x: 86.4, z: 25.6, turn: Math.PI, size: [0.9, 0.36, 1.3], doors: 1, colour: 0x5d6a5c, pick: 0.5 },
  { kind: 'transformer', x: 56.5, z: 91.5, turn: 0, label: 'TRANSFORMER 4' },
  { kind: 'binCage', x: 53.5, z: 82.5, turn: -HALF, size: [2.4, 1.4, 1.8], skirt: 0.55, sacks: 7, colour: 0x1f3b2c, pick: 0.6 },
  { kind: 'skip', x: 34, z: 92.4, turn: HALF, lids: false, full: 0.8, pick: 0.2 },
  { kind: 'ashPost', x: 50.2, z: -99.4, turn: 0 },
  { kind: 'ashPost', x: 88.6, z: -223.4, turn: 0 },
  { kind: 'ashPost', x: 31.4, z: 280.4, turn: 0 },
  { kind: 'chargingPost', x: 76.45, z: 7.8, turn: 0 },
  { kind: 'chargingPost', x: 81.45, z: 7.8, turn: 0 },
  // with their backs at FF, FD and L
  { kind: 'recyclingPoint', x: -32.2, z: 357.9, turn: 3.11 },
  { kind: 'recyclingPoint', x: 47.4, z: 315.1, turn: 3.11 },
  { kind: 'recyclingPoint', x: 56, z: -18.3, turn: 0 },
  // where the cats of the library, of B and of the food court are fed
  { kind: 'animalHut', x: 35, z: -110, turn: 0.55 },
  { kind: 'animalHut', x: -60.6, z: 53.8, turn: HALF, colour: 0x4f6a4a },
  { kind: 'animalHut', x: -86.6, z: 322.6, turn: 0 },
]; // prettier-ignore

/** At the walls of the houses: the backs of these are where they stand. */
const AT_WALLS = [
  { kind: 'cashMachine', x: 114.49, z: -149.79, turn: -1.64, letIn: 0.72, colour: 0x27307c, name: 'ATM' },
  { kind: 'returnBox', x: 28.86, z: -102.9, turn: 1.07, name: 'BOOK RETURN' },
  { kind: 'vendingMachine', x: -50.04, z: 305.95, turn: 3.08, sells: 'cans', name: 'DRINKS', colour: 0x8f1f1f, pick: 0.3 },
  { kind: 'vendingMachine', x: -48.86, z: 306.02, turn: 3.08, sells: 'snacks', pick: 0.6 },
  { kind: 'parcelLockers', x: -52.0, z: 305.83, turn: 3.08, columns: 4, trim: 0x262b44, pick: 0.5 },
]; // prettier-ignore

/** All of it but the clubs' stands. */
export const ROWS = [...CARTS, ...BANNERS, ...CYCLES, ...SERVICES, ...AT_WALLS];

// Read from near by alone, `h` metres over the ground, so that no name hangs over a view.
const place = (row, name, desc, h = 2.6) => ({ name, x: row.x, z: row.z, reach: 3, far: 26, h, kind: 'landmark', desc }),
  standing = kind => ROWS.find(row => row.kind === kind);

/** What of it people look for by name. */
export const EXTRA_PLACES = [
  place(CARTS[1], 'Simit Cart', 'Rings of bread with sesame, warm, at the north-west corner of the square.', 2.9),
  place(CARTS[0], 'Popcorn Cart', 'Red and white, above the stairs of the south walk.', 2.9),
  place(CLUB_STANDS[0], 'Student Club Stand', 'IEEE Bilkent and its robots, before the houses of the arts.', 3.2),
  place(CLUB_STANDS[1], 'Young TEMA Stand', 'A club of the university that plants trees, on the square.'),
  place(standing('cashMachine'), 'Cash Machine', 'In the west wall of the Marmara canteen.'),
  place(standing('returnBox'), 'Book Return', 'For the books of the library, by day and by night.', 1.9),
  place(standing('parcelLockers'), 'Parcel Lockers', 'Beside the food court, with machines for drinks and snacks.', 3),
  place(standing('chargingPost'), 'Car Charging Points', 'Two posts at the car park south of the L building.', 2.2),
];
