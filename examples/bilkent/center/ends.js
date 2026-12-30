/**
 * The glazed west side and the end of Station. Around/72 and 82 show a home
 * showroom, the beds, pale floor and dark dividers. Its position and the stock
 * rooms are inferred. The foyer follows the opening photographs of the cinema.
 * @module
 */
import { MALL_USES } from 'roamwright/geometry/rooms/mall-uses.js';

const RIGHT = Math.PI / 2,
  BLACK = 0x222125,
  WALNUT = 0x704638,
  IVORY = 0xf2e5ce,
  paint = colour => ({ surface: 'paint', colour }),
  downlights = { every: 4.2, size: 0.28, colour: 0xffead2, power: 0.84 };

// Keep a continuous aisle along the low west windows. The small groups are
// outside the main field of tables and beds and face out through the glass.
const living = [6.8, 19, 28.4, 41.6, 55, 62],
  beds = [12.7, 35.2, 48.4];

/** Furniture bays from the street to the north return, seen through the west windows. */
export const showroom = {
  name: 'storesWest',
  sides: { street1: 'open' },
  towards: '-z',
  floor: { surface: 'tile', colour: 0xd6caba, wear: 0.16 },
  wall: paint(0xb9ab98),
  ceiling: { ...paint(0xeae4db), high: 4.6 },
  lamps: downlights,
  dressing: null,
  use: MALL_USES.furnitureShop,
  things: [
    { thing: 'shopFront', wide: 25.96, door: 4.4, brow: 1.1, high: 4.6, lit: IVORY, places: [[13.3, 67.88]] },
    { thing: 'sofa', seats: 3, cloth: 0xa99783, places: living.map(z => [4.1, z, -RIGHT]) },
    { thing: 'rimmedTable', places: living.map(z => [2.86, z]) },
    { thing: 'rug', wide: 2.75, deep: 2.1, cloth: 0x987353, border: 0x644833, places: living.map(z => [3.4, z, -RIGHT]) },
    { thing: 'armchair', places: living.map((z, i) => [3, z + (i % 2 ? 1.85 : -1.85), i % 2 ? Math.PI - 0.36 : 0.36]) },
    { thing: 'slatScreen', wide: 4.3, high: 2.6, wood: WALNUT, places: beds.map(z => [5.12, z, -RIGHT]) },
    { thing: 'bed', places: beds.map(z => [3.55, z, -RIGHT]) },
    { thing: 'chestOfDrawers', places: beds.map(z => [4.22, z + 1.66, -RIGHT]) },
    { thing: 'framedPicture', wide: 1.48, high: 0.82, y: 1.38, places: beds.map(z => [5.03, z, -RIGHT]) },
    { thing: 'shadeLamp', shape: 'drum', color: IVORY, wide: 0.58, drop: 2.2, y: 4.6, places: beds.map(z => [4.22, z + 1.66]) },
  ],
};

/**
 * Enclosed service rooms behind the public rows. No public entrance or shop sign.
 * @param {string} name Unique room name in the Center plan.
 * @returns {object} The service room with storage, lighting and finishes.
 */
export const stockRoom = name => ({
  name,
  dressing: null,
  floor: { surface: 'flags', colour: 0x979490 },
  ceiling: { ...paint(0xcec9bf), high: 3.8 },
  lamps: { every: 6, size: 0.36, power: 0.48 },
  use: [
    { thing: 'stockedShelves', against: 'back', along: 0.3, told: { wide: 1.8 } },
    { thing: 'steelTable', against: 'left', along: 0.62, least: 48 },
    { thing: 'stockedShelves', against: 'back', along: 0.62, least: 72 },
  ],
});

const scarlet = 0x8a2c2c,
  waiting = [101, 105, 110, 114],
  posters = [99, 104, 109, 114];

/** The dark foyer beyond the glass sign at the east end of Station. */
export const cinema = {
  name: 'cinema',
  sides: { station: 'open' },
  towards: '+x',
  floor: { surface: 'granite', colour: 0x58565a, wear: 0.18 },
  wall: paint(BLACK),
  ceiling: { ...paint(0x32343a), high: 4.4 },
  lamps: { ...downlights, every: 3.6, power: 0.65 },
  dressing: null,
  things: [
    { thing: 'slatPanel', wide: 6.7, high: 4.32, wood: WALNUT, places: [[226.49, 126.4, -RIGHT + Math.atan(0.1 / 7.8)]] },
    { thing: 'shopCounter', wide: 3.7, of: 'wood', color: WALNUT, top: BLACK, places: [[221.3, 128.52, Math.PI]] },
    { thing: 'shopCounter', wide: 4.2, of: 'wood', color: WALNUT, top: BLACK, places: [[222.6, 97]] },
    { thing: 'wallName', text: 'POPCORN', of: 'glow', out: 0.08, color: IVORY, high: 0.82, y: 2.58, places: [[222.6, 94.1]] },
    { thing: 'wallName', text: 'CINEMA', of: 'glow', out: 0.08, color: IVORY, high: 1.9, y: 0.54, places: [[230.55, 117, -RIGHT]] },
    { thing: 'sofa', cloth: scarlet, places: waiting.map(z => [215.1, z, RIGHT]) },
    { thing: 'rimmedTable', places: waiting.map(z => [216.55, z]) },
    { thing: 'framedPicture', shows: 'poster', wide: 1.46, high: 2.1, y: 1.14, places: posters.map(z => [214.09, z, RIGHT]) },
    {
      thing: 'paddedBench',
      wide: 2.8,
      cloth: scarlet,
      places: [
        [228.8, 103, -RIGHT],
        [228.8, 109, -RIGHT],
        [216, 136.8, Math.PI],
      ],
    },
    {
      thing: 'shadeLamp',
      shape: 'drum',
      wide: 0.44,
      high: 0.22,
      color: IVORY,
      drop: 1,
      y: 4.4,
      places: [100, 104, 108, 112, 116, 120, 124].flatMap(z => [
        [220, z],
        [223, z],
      ]),
    },
  ],
};
