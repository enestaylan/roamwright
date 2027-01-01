/**
 * The high street through Ankuva, inside/42, 120 and 121. The gap between the two escalators
 * is a way through on the ground floor. Both land at the same bridge on the upper walk.
 * Span, bay count and position of the bridge along the street are estimates.
 * @module
 */

import { GLOSS } from 'roamwright/geometry/builder/city-surface.js';
import { tileSeed } from 'roamwright/geometry/builder/stuff-seeds.js';
import { hallBays } from 'roamwright/geometry/premises/open-hall.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { lowerShops, upperShops } from './shops.js';
import { EAST, entrances, WEST } from './shape.js';

const BRIDGE = 98,
  PAINT = { surface: 'paint', colour: 0xe4e3df, wear: 0.06 },
  TILE = { surface: 'tile', colour: 0xd1ccc2, wear: 0.14, seed: tileSeed(0.5) },
  SLATE = 0x444b47,
  BLACK = 0x232327,
  spots = { size: 0.18, every: 2.4, power: 0.82, rim: { out: 0.015, deep: 0.024, colour: 0xc6c3b9 }, colour: 0xfff3dc };

/** Two flights with dark treads and glass sides. */
export const escalators = [32.25, 37.75].map(z => ({
  area: [BRIDGE - 8.5, z - 0.7, BRIDGE, z + 0.7],
  up: '+x',
  moving: { lanes: 1, step: 0x777267, stripe: 0x777775, color: 0xaba9a3, glass: 0xcdcccc, hand: 0x202023 },
}));

// Inside/42. The pale panel sits inside a dark hoop. The two narrow feet
// flank a clear way through, centred between the moving flights.
const iron = 0x242426,
  centre = BRIDGE - 4.5,
  face = distance => [[centre - distance, 35, -Math.PI / 2]],
  rim = 0.08,
  plate = 0.022,
  arch = [
    {
      thing: 'piercedWall',
      top: 'round',
      across: 1,
      wide: 2.06,
      high: 3.41,
      thick: rim * 2,
      tiers: [{ foot: 0, high: 2.28, wide: 1.82, head: 'flat' }],
      of: 'iron',
      color: iron,
      places: face(0),
    },
    {
      thing: 'piercedWall',
      top: 'round',
      across: 1,
      wide: 1.87,
      high: 0.99,
      thick: plate,
      tiers: [],
      bars: false,
      color: 0x897447,
      y: 2.32,
      places: face(rim + plate / 2),
    },
    {
      thing: 'wallRelief',
      wide: 0.45,
      blocks: 0,
      rays: 0,
      of: 'iron',
      color: 0x8c775e,
      ground: 0xb3a080,
      y: 2.79,
      places: face(rim + plate),
    },
    {
      thing: 'wallName',
      text: 'ANKUVA',
      high: 0.232,
      stroke: 0.21,
      fit: 1.35,
      out: 0.025,
      color: iron,
      y: 2.44,
      places: face(rim + plate),
    },
  ];

const lantern = {
  at: [65, 35],
  foot: 5.96,
  eye: 1.22,
  rise: 2.72,
  barrel: { long: 54, every: 6, bars: 3, glass: 0x84a9d2 },
  lining: { ...PAINT, colour: 0x90969d },
  beams: { ...PAINT, colour: 0xf2f1ec, broad: 0.19 },
  steel: { colour: 0xadb2b7 },
  roof: { surface: 'seamed', colour: 0xaab5bd },
};

// Inside/121 looks across the hall. Two motifs sit side by side along the shop front in each six-metre bay.
// The black strips meet the piers. Each ring is one tile wide.
const piers = Array.from({ length: 11 }, (_, i) => 35.25 + 6 * i),
  columns = every => ({
    at: piers.flatMap(x => [
      [x, 28.5],
      [x, 41.5],
    ]),
    round: true,
    wide: 0.68,
    surface: 'metal',
    seed: GLOSS,
    colour: 0x79746b,
    wear: 0.12,
    joints: { every, colour: 0x514a43, high: 0.018 },
  }),
  fascia = { every: 3, trim: 0xd1cabb, frame: 0xb1aca4, dark: 0x28282d },
  squares = hallBays({
    // One more square beyond the last pier at each end of the well.
    x: Array.from({ length: 23 }, (_, i) => 32.25 + 3 * i),
    z: [29.25, 32.25, 35.25, 38.25, 41.25],
    gap: [0.5, 0.5],
  }).bays,
  courtTile = { ...TILE, colour: 0x827f75 },
  street = {
    ...courtTile,
    patches: squares.flatMap(({ x, z, wide }) =>
      [wide, wide - 1, wide - 2].map((side, i) => ({
        ...courtTile,
        colour: i === 1 ? courtTile.colour : 0x30352e,
        outline: rectangleCorners(x, z, side, side, 0),
      })),
    ),
    inlays: [
      ...piers.map(x => ({
        colour: BLACK,
        wide: 0.5,
        line: [
          [x, 28.5],
          [x, 41.5],
        ],
      })),
      ...[28.5, 41.5].map(z => ({
        colour: BLACK,
        wide: 0.25,
        line: [
          [22, z],
          [108, z],
        ],
      })),
    ],
  },
  // Inside/120: a grey grid across the gallery, with smaller tiles than those below.
  galleryTile = { ...TILE, seed: tileSeed(0.4), colour: 0xbcbab1 },
  border = 0x777772,
  walk = {
    ...galleryTile,
    inlays: [
      ...[25.75, 28.25, 41.75, 44.25].map(z => ({
        colour: border,
        wide: 0.5,
        line: [
          [22, z],
          [108, z],
        ],
      })),
      ...[32, 50, 68, 86, 98].map(x => ({
        colour: border,
        wide: 0.5,
        line: [
          [x, 24],
          [x, 46],
        ],
      })),
      ...[29, 41].map(z => ({
        colour: BLACK,
        wide: 0.24,
        line: [
          [32, z],
          [BRIDGE, z],
        ],
      })),
      ...[32, BRIDGE].map(x => ({
        colour: BLACK,
        wide: 0.24,
        line: [
          [x, 29],
          [x, 41],
        ],
      })),
    ],
  };

// Around/28. Stalls and seating flank the way through the maroon doors.
// Mirror the two runs to leave the central strip clear to the main hall.
const wayIn = name => {
  const door = entrances[name],
    [x, end] = door.at,
    side = name === 'west' ? 1 : -1,
    turn = (side * Math.PI) / 2,
    cases = [45.4, 47.52, 49.64].map(z => [x - side * 4.82, z, turn]),
    seats = [46.2, 50.4, 54.6].map(z => [x + side * 4.45, z, -turn]),
    port = 0x642c29,
    oak = 0x814d35;
  return {
    name,
    floor: {
      ...TILE,
      colour: 0xd8b496,
      inlays: [
        ...[-2.8, 2.8].map(dx => ({
          colour: SLATE,
          wide: 0.24,
          line: [
            [x + dx, 42],
            [x + dx, end],
          ],
        })),
        ...[43, 56.8].map(z => ({
          colour: SLATE,
          wide: 0.34,
          line: [
            [x - 4.94, z],
            [x + 4.94, z],
          ],
        })),
      ],
    },
    wall: { ...PAINT, colour: 0xead9c6, dado: { surface: 'wood', colour: oak, high: 0.76 } },
    ceiling: { ...PAINT, high: 3.8 },
    lamps: { ...spots, colour: 0xffdab1, every: 2.9 },
    sides: { hall: 'open' },
    doors: [door],
    things: [
      { thing: 'doormat', wide: 4.5, deep: 1.65, places: [[x, end - 1.36]] },
      {
        thing: 'displayShelves',
        wide: 2.04,
        high: 1.98,
        shelves: 5,
        bays: 1.02,
        cupboards: 0.54,
        metal: oak,
        goods: 'books',
        places: cases,
      },
      {
        thing: 'shadeLamp',
        shape: 'drum',
        y: 3.8,
        drop: 0.75,
        wide: 0.5,
        high: 0.32,
        diffuser: true,
        color: port,
        places: cases.map(([, z]) => [x - side * 3.72, z]),
      },
      { thing: 'jewelCounter', wide: 2.46, velvet: port, places: [[x - side * 3.5, 53.64, turn]] },
      { thing: 'paddedBench', wide: 2.24, cloth: port, color: oak, places: seats },
      {
        thing: 'framedPicture',
        shows: 'poster',
        wide: 1.42,
        high: 1.16,
        y: 1.28,
        places: seats.map(([, z]) => [x + side * 4.92, z, -turn]),
      },
    ],
  };
};

/** @returns {object} The lower street and the two passages to the court. */
export function groundRooms() {
  const { north, coffee, south, restaurant, things } = lowerShops;
  return {
    cut: 'z',
    at: [28, 42],
    parts: [
      north,
      {
        name: 'hall',
        things: [...things, ...arch],
        floor: street,
        columns: columns(1.84),
        ceiling: { ...PAINT, high: 3.65 },
        lamps: spots,
      },
      {
        cut: 'x',
        at: [WEST - 5, WEST + 5, EAST - 5, EAST + 5],
        parts: [coffee, wayIn('west'), south, wayIn('east'), restaurant],
      },
    ],
  };
}

// The downlights run under a deep cornice above the shop windows. The rest of the walk
// rises to the spring of the vault. Only the two escalators interrupt its glass rail.
const cornice = (name, things) => ({
  things,
  name,
  sides: { gallery: 'open' },
  floor: galleryTile,
  ceiling: { ...PAINT, high: 3.55 },
  lamps: { ...spots, every: 1.35 },
});
const gallery = {
  inset: rectangleCorners(65, 35, 66, 12, 0),
  parts: [
    { name: 'well', over: 'hall', lantern, wall: { ...PAINT, colour: 0xaca48d, fascia }, ceiling: PAINT, lamps: null },
    {
      name: 'gallery',
      things: [...upperShops.west.fronts, ...upperShops.east.fronts, ...upperShops.things],
      sides: { well: 'open' },
      columns: columns(2.46),
      floor: walk,
      wall: { ...PAINT, colour: 0xbac5ca, fascia: { ...fascia, vents: true } },
      ceiling: PAINT,
      lamps: spots,
    },
  ],
};

/** @returns {object} The upper walk and its shops, the end ones facing the two bridges. */
export function upperRooms() {
  const { north, west, east, south } = upperShops;
  return {
    cut: 'x',
    at: [22, 108],
    parts: [
      west.row,
      {
        cut: 'z',
        at: [24, 25.5, 44.5, 46],
        parts: [north.row, cornice('northLights', north.fronts), gallery, cornice('southLights', south.fronts), south.row],
      },
      east.row,
    ],
  };
}
