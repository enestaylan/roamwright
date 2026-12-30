/**
 * The high street through Ankuva, inside/42, 120 and 121. The gap between the two escalators
 * is a way through on the ground floor. Both land at the same bridge on the upper walk.
 * Span, bay count and position of the bridge along the street are estimates.
 * @module
 */

import { tileSeed } from 'roamwright/geometry/builder/city-surface.js';
import { hallBays } from 'roamwright/geometry/premises/open-hall.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { EAST, entrances, WEST } from './shape.js';

const BRIDGE = 98,
  PAINT = { surface: 'paint', colour: 0xe4e3df, wear: 0.06 },
  TILE = { surface: 'tile', colour: 0xd1ccc2, wear: 0.14, seed: tileSeed(0.5) },
  SLATE = 0x535855,
  BLACK = 0x232327,
  spots = { size: 0.18, every: 2.4, power: 0.82, rim: { out: 0.015, deep: 0.024, colour: 0xc6c3b9 }, colour: 0xfff3dc };

/** Two flights with dark treads and glass sides. */
export const escalators = [32.25, 37.75].map(z => ({
  area: [BRIDGE - 8.5, z - 0.7, BRIDGE, z + 0.7],
  up: '+x',
  moving: { lanes: 1, step: 0x424344, stripe: 0x777775, color: 0xaba9a3, glass: 0xcdcccc, hand: 0x202023 },
}));

const lantern = {
  at: [65, 35],
  foot: 5.96,
  eye: 1.22,
  rise: 2.72,
  barrel: { long: 54, every: 6, bars: 3, glass: 0xcbddea },
  lining: PAINT,
  beams: { ...PAINT, colour: 0xf2f1ec, broad: 0.19 },
  steel: { colour: 0xadb2b7 },
  roof: { colour: 0xb6bec4 },
};

// Two squares between successive piers. The black crosses and the edge of every square
// follow the half-metre tile joints on the ground floor.
const piers = Array.from({ length: 11 }, (_, i) => 35.25 + 6 * i),
  columns = every => ({
    at: piers.flatMap(x => [
      [x, 28.5],
      [x, 41.5],
    ]),
    round: true,
    wide: 0.68,
    surface: 'steel',
    colour: 0xada496,
    wear: 0.12,
    joints: { every, colour: 0x514a43, high: 0.018 },
  }),
  fascia = { every: 3, trim: 0xd1cabb, frame: 0xb1aca4, dark: 0x28282d },
  squares = hallBays({
    x: Array.from({ length: 23 }, (_, i) => 32.25 + 3 * i),
    z: [29.25, 32.25, 35.25, 38.25, 41.25],
    gap: [0.5, 0.5],
  }).bays,
  street = {
    ...TILE,
    patches: squares.flatMap(({ x, z, wide }) =>
      [wide, wide - 1, wide - 2].map((side, i) => ({
        ...TILE,
        colour: i === 1 ? TILE.colour : SLATE,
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
  walk = {
    ...TILE,
    inlays: [
      ...[25.75, 28.25, 41.75, 44.25].map(z => ({
        colour: SLATE,
        wide: 0.5,
        line: [
          [22, z],
          [108, z],
        ],
      })),
      ...[32, 50, 68, 86, 98].map(x => ({
        colour: SLATE,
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

const wayIn = name => ({
  name,
  floor: TILE,
  ceiling: { ...PAINT, high: 3.8 },
  lamps: spots,
  sides: { hall: 'open' },
  doors: [entrances[name]],
});

/**
 * The lower street and the two entrance passages, with the terrace doors in the restaurants.
 * @param {object} rooms
 * @param {object} rooms.north The shops facing south across the street.
 * @param {object} rooms.coffee The café west of the first passage, with its door to the terrace.
 * @param {object} rooms.south The shops between the entrance passages.
 * @param {object} rooms.restaurant The restaurant east of the arch, with its door to the terrace.
 * @returns {object} The ground storey's room cuts in plan metres.
 */
export function groundRooms({ north, coffee, south, restaurant }) {
  return {
    cut: 'z',
    at: [28, 42],
    parts: [
      north,
      { name: 'hall', floor: street, columns: columns(1.84), ceiling: { ...PAINT, high: 3.65 }, lamps: spots },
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
const cornice = name => ({
  name,
  sides: { gallery: 'open' },
  floor: TILE,
  ceiling: { ...PAINT, high: 3.55 },
  lamps: { ...spots, every: 1.35 },
});
const gallery = {
  inset: rectangleCorners(65, 35, 66, 12, 0),
  parts: [
    { name: 'well', over: 'hall', lantern, wall: { ...PAINT, fascia }, ceiling: PAINT, lamps: null },
    {
      name: 'gallery',
      sides: { well: 'open' },
      columns: columns(2.46),
      floor: walk,
      wall: { ...PAINT, fascia: { ...fascia, vents: true } },
      ceiling: PAINT,
      lamps: spots,
    },
  ],
};

/**
 * Shops on all sides of the upper walk. The ends of the walk bridge the lower street.
 * @param {object} rooms
 * @param {object} rooms.north Shops behind the northern cornice.
 * @param {object} rooms.west Rooms beyond the western bridge.
 * @param {object} rooms.east Rooms facing the head of the escalators.
 * @param {object} rooms.south Shops behind the southern cornice.
 * @returns {object} The upper storey's room cuts in plan metres, including the well.
 */
export function upperRooms({ north, west, east, south }) {
  return {
    cut: 'z',
    at: [24, 46],
    parts: [
      north,
      {
        cut: 'x',
        at: [22, 108],
        parts: [west, { cut: 'z', at: [25.5, 44.5], parts: [cornice('northLights'), gallery, cornice('southLights')] }, east],
      },
      south,
    ],
  };
}
