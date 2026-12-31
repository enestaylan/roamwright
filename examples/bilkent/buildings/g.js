/**
 * G, the Faculty of Education: a bar of three storeys and a basement along the lane, seven bays long, and a second across its east end on the avenue.
 *
 * The plan lies along the house's own walls. Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL), at one inner corner drawn straight by less
 * than a metre. Known: the outline, the doors, the north hall with the stair straight ahead behind glass, long corridors with rooms on both sides, the numbers
 * by floors. How the rooms lie, two of the three stairs and the second corridor are a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, coffeeHouse, lounge, porterDesk, seatedRound } from 'roamwright/geometry/rooms/furniture-groups.js';
import { FACULTY_WALL } from '../data/houses.js';
import { board, dressedAs, hose, picture, pots, seats, standing } from '../dress.js';
import { USES } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { TEACHING } from '../notices.js';

const ROUGHCAST = FACULTY_WALL.G,
  CREAM = 0xada796,
  AVENUE = 0xb9b9b6,
  STEPS_EAST = { surface: 'stone', colour: 0xe5ded2 },
  TOWER = 0x5f5a54,
  DARK = 0x19202c,
  BOARDS = 0xe9e6dd, // the white boards of the café
  PURPLE = 0x6d3f86,
  ORANGE = 0xd8702a,
  CHAIRS = [0xe3b52c, 0x2fa7a3, 0xd9698f, 0x5a8f46], // yellow, turquoise, pink, green
  STEPS = { turns: 1, surface: 'granite', colour: 0x8f8a80, rail: { hand: 0x3a2418 } };

// On the avenue the frame stands before the wall: a pier between every two windows, a beam at every floor, a plain head over all.
const FRAME = {
  piers: { every: 5.5, width: 0.7, out: 0.24, surface: 'render', colour: AVENUE },
  bands: { low: -0.5, high: 0.12, out: 0.2, surface: 'render', colour: AVENUE },
  crown: { kind: 'parapet', high: 1.05, out: 0.3, surface: 'render', colour: AVENUE, overRoof: true },
};

// The halls under the doors: warm ochre over a brown band that a thousand bags have rubbed.
const hallFloor = { floor: { surface: 'granite', colour: 0xb9b2a4, wear: 0.4 } },
  HALL = {
    ...hallFloor,
    wall: { surface: 'paint', colour: 0xe3c48d, wear: 0.3, dado: { high: 1.15, surface: 'paint', colour: 0x8c5a3c } },
  };

// The stair behind the glass has round yellow lamps on its walls.
const GLOBES = [{ thing: 'wallGlobe', y: 2, places: [[13.5, -19.4, Math.PI / 2], [13.5, -16.8, Math.PI / 2], [22.7, -18.2, -Math.PI / 2]] }]; // prettier-ignore

// The café by the court: white boards before its counter under two scalloped awnings, small round tables, chairs in four colours.
const TABLES = [[71.4, 3.6], [74.2, 1.4], [77, 1.2], [79.8, 1.2], [76, 3.7], [79, 3.6], [81.6, 3.2]], // prettier-ignore
  COURT_CAFE = [
    { thing: 'coffeeCounter', wide: 2.4, color: BOARDS, places: [[76.2, 8, Math.PI]] },
    { thing: 'cakeCounter', wide: 2, color: BOARDS, places: [[78.5, 8, Math.PI]] },
    { thing: 'drinksCabinet', places: [[80.6, 9.15, Math.PI]] },
    { thing: 'menuBoard', y: 1.6, places: [[77.3, 9.5, Math.PI]] },
    {
      thing: 'domeAwning',
      wide: 2.6,
      deep: 0.8,
      high: 2.35,
      rise: 0.4,
      color: PURPLE,
      places: [
        [75.8, 9.5, Math.PI],
        [78.6, 9.5, Math.PI],
      ],
    },
    { thing: 'sortingBins', places: [[83.2, 9.1, Math.PI]] },
    { thing: 'roundTable', wide: 0.75, wood: BOARDS, places: TABLES },
    { thing: 'cup', y: 0.76, places: TABLES.map(([x, z], i) => [x + 0.18, z - 0.1 + (i % 3) * 0.1]) },
    ...TABLES.flatMap((table, i) => seatedRound('shellChair', table, 2 + (i % 2), 0.68, { shell: { of: 'wood', shell: CHAIRS[i % 4] } })),
  ];

// One floor: the long bar with its rooms on both sides of two corridors, and the one across its east end.
const floorWith = lobbyEast => ({
  ...{ cut: 'z', at: [-1.5] },
  parts: [
    {
      ...{ cut: 'x', at: [77] },
      parts: [
        {
          ...{ cut: 'z', at: [-24, -21.6, -15, -12.55] },
          parts: [
            {
              ...{ cut: 'x', at: [5.6, 13.4, 22.8, 31.8, 40.8, 49.85, 58.9, 68] },
              parts: [
                { slot: 'northWest', to: 'corridorNorth' },
                { name: 'hallNorth', ...HALL, sides: { corridorNorth: 'open' } },
                { slot: 'north', to: 'corridorNorth' },
              ],
            },
            { name: 'corridorNorth' },
            {
              ...{ cut: 'x', at: [13.4, 22.8, 31.8, 40.8, 48, 57, 67] },
              parts: [
                { slot: 'washroom', to: 'corridorNorth' },
                {
                  ...{ name: 'stairNorth', ...hallFloor, things: GLOBES },
                  sides: { corridorNorth: 'glass', corridorSouth: 'open' },
                  doors: [{ to: 'corridorNorth', wide: 1.8, leaves: 2, high: 2.3, look: { panes: true } }],
                },
                { slot: 'middle', to: 'corridorSouth' },
                { name: 'stairMiddle', sides: { corridorNorth: 'open', corridorSouth: 'open' } },
                { slot: 'middleEast', to: 'corridorNorth' },
              ],
            },
            { name: 'corridorSouth' },
            { cut: 'x', at: [15.8, 24.6, 33.8, 47.3, 55.5, 62.6], parts: [{ slot: 'south', to: 'corridorSouth' }] },
          ],
        },
        {
          ...{ cut: 'z', at: [-15] },
          parts: [
            {
              ...{ cut: 'x', at: [84, 86.4] },
              parts: [
                {
                  ...{ cut: 'z', at: [-24, -21.6] },
                  parts: [
                    { slot: 'crossWest', to: 'crossNorth' },
                    { name: 'crossNorth', sides: { corridorNorth: 'open', corridorEast: 'open' } },
                    { slot: 'crossEast', to: 'crossNorth' },
                  ],
                },
                { name: 'corridorEast', sides: { hallEast: 'open' } },
                {
                  ...{ cut: 'z', at: [-21.4] },
                  parts: [
                    { slot: 'corner', to: 'corridorEast' },
                    { name: 'stairEast', sides: { corridorEast: 'open' } },
                  ],
                },
              ],
            },
            { name: 'hallEast', ...HALL, sides: { corridorSouth: 'open' } },
          ],
        },
      ],
    },
    {
      ...{ cut: 'x', at: [84, 86.4] },
      parts: [
        {
          ...{ cut: 'z', at: [9.6, 20.6] },
          parts: [
            { name: 'hallCourt', ...hallFloor, sides: { corridorAvenue: 'open' } },
            { slot: 'court', to: 'corridorAvenue' },
          ],
        },
        { name: 'corridorAvenue', sides: { hallEast: 'open' } },
        {
          ...{ cut: 'z', at: [9.6, 20.2] },
          parts: [lobbyEast, { slot: 'avenue', to: 'corridorAvenue' }],
        },
      ],
    },
  ],
});
const LOBBY = { name: 'lobbyEast', ...HALL, sides: { corridorAvenue: 'open' } },
  FLOOR = floorWith(LOBBY),
  // on the ground floor it stands back behind a deep porch under the floor above, all of dark glass
  GROUND = floorWith({
    ...{ cut: 'x', at: [98.4] },
    parts: [
      { ...LOBBY, sides: { ...LOBBY.sides, porchEast: 'glass' } },
      {
        name: 'porchEast',
        floor: { surface: 'granite', colour: 0xc9c4ba, wear: 0.4 },
        wall: { surface: 'render', colour: AVENUE, wear: 0.2 },
      },
    ],
  });

// The rooms of every floor, each with the floor's sign before its number.
const ROOMS = {
  northWest: ['{floor}07', '{floor}08'],
  north: [
    ...[['{floor}09', 'classroom'], ['{floor}10', 'classroom'], ['{floor}11', 'classroom']], // prettier-ignore
    ...['{floor}12', '{floor}13', '{floor}14'],
  ],
  washroom: [['washroom{floor}', 'washroom']],
  middle: [['{floor}15', 'computerRoom'], ['{floor}16', 'computerRoom'], ['storeMiddle', 'store']], // prettier-ignore
  middleEast: ['{floor}17', '{floor}18'],
  south: [
    '{floor}19',
    ...[['{floor}20', 'classroom'], ['{floor}21', 'classroom'], ['{floor}22', 'classroom']], // prettier-ignore
    ...[['{floor}23', 'seminarRoom'], ['{floor}24', 'classroom'], ['{floor}25', 'classroom']], // prettier-ignore
  ],
  crossWest: ['{floor}26'],
  crossEast: ['{floor}27'],
  corner: [['{floor}28', 'classroom']],
  court: [['{floor}29', 'classroom'], ['{floor}30', 'classroom']], // prettier-ignore
  avenue: [['{floor}31', 'classroom'], ['{floor}32', 'classroom']], // prettier-ignore
};
const floorOf = (floor, more, pattern = FLOOR) =>
  storeyRooms(pattern, { ...ROOMS, ...more }, { uses: USES, use: 'office', words: { floor } });

const STAIRS = [
  { ...STEPS, area: [16.4, -19.9, 19.8, -15.4], up: '+z' },
  { ...STEPS, area: [49.4, -20.2, 55.4, -16.6], up: '+x' },
  { ...STEPS, area: [87.6, -20.8, 93.6, -17.4], up: '+x' },
];
const leaves = { wide: 1.7, high: 2.3, leaves: 2, look: { panes: true, color: DARK, of: 'iron' } },
  DOORS = {
    hallNorth: {
      doors: [{ at: [18.1, -31.25], wide: 1.7, high: 2.3, leaves: 2, name: 'north main', glazed: { wide: 7, high: 3, across: 5, up: [0.8, 0.8, 0.8], frame: DARK } }], // prettier-ignore
      things: [
        ...porterDesk([15.6, -26.1, Math.PI], { color: 0x8a5c38, wide: 2.6 }),
        board(TEACHING, [22.69, -28.4, -Math.PI / 2]),
        hose([22.7, -25.4, -Math.PI / 2]),
        seats([22.4, -28.4, -Math.PI / 2]),
        pots([14, -30.6], [22.2, -30.6], [14, -24.6], [22.2, -26.5]),
        standing(TEACHING, [20.9, -24.7, Math.PI + 0.35]),
        { thing: 'doormat', wide: 3, deep: 1.6, places: [[18.1, -30, 0]] },
        ...lounge(ORANGE, [15.1, -29]),
        picture([13.43, -28.2, Math.PI / 2], [13.43, -29.6, Math.PI / 2]),
        { thing: 'wallScreen', y: 1.6, places: [[13.42, -26.2, Math.PI / 2]] },
        { thing: 'sortingBins', places: [[19.6, -30.9, 0]] },
      ],
    },
    corridorSouth: { doors: [{ ...leaves, at: [15.4, -12.55], name: 'west' }] },
    hallCourt: {
      doors: [{ ...leaves, at: [68.15, 6], name: 'court' }],
      things: COURT_CAFE,
      columns: { at: [[74.6, 5.4], [80.4, 5.4]], wide: 0.55, round: true, surface: 'tile', colour: 0x8fb0a8 }, // prettier-ignore
    },
    avenue: [
      {
        name: 'cafe',
        use: coffeeHouse({ chairs: [ORANGE, DARK], rows: [3, 3] }),
        ...{
          serves: 'café',
          sign: 'FIERO CAFE',
          towards: '-z',
          floor: { surface: 'wood', colour: 0x8a6a48 },
          lamps: { every: 3, power: 0.8 },
        },
        doors: [{ to: 'lobbyEast', along: 0.3, wide: 1.6, high: 2.3, leaves: 2, look: { panes: true, color: DARK } }],
      },
      ['{floor}31', 'classroom'],
    ],
    hallEast: {
      doors: [{ ...leaves, at: [95.65, -7], name: 'east' }],
      things: [{ thing: 'beamSeats', count: 4, places: [[80.6, -2, Math.PI]] }, standing(TEACHING, [88, -8, Math.PI / 2]), board(TEACHING, [89.4, -14.89]), pots([94.8, -3], [94.8, -12.6])], // prettier-ignore
    },
    porchEast: {
      // three bays between the piers, open to the steps
      doors: [
        { at: [101.35, 7.85], wide: 3.1, high: 2.6, kind: 'open', name: 'porch south' },
        { at: [101.22, 3.15], wide: 4.7, high: 2.6, kind: 'open', name: 'porch' },
        { at: [101.09, -1.9], wide: 3.8, high: 2.6, kind: 'open', name: 'porch north' },
      ],
      things: [
        {
          thing: 'wallName',
          letters: { text: 'FIERO CAFE', high: 0.24, out: 0.02, color: 0xf0d6cf },
          y: 1.05,
          places: [[98.48, 7.8, Math.PI / 2]],
        },
        { thing: 'doormat', wide: 4, deep: 1.4, places: [[99.4, 3.15, Math.PI / 2]] },
      ],
    },
    lobbyEast: { doors: [4.35, 1.95].map((z, i) => ({ ...leaves, to: 'porchEast', at: [98.4, z], wide: 1.8, high: 2.4, name: i ? 'avenue north' : 'avenue' })), things: [{ thing: 'doormat', wide: 3, deep: 1.6, places: [[97.2, 3, Math.PI / 2]] }, pots([97.8, -0.7], [97.8, 8.9]), board(TEACHING, [91, 9.49, Math.PI]), standing(TEACHING, [96.6, 0.2, 0]), ...porterDesk([93.2, 7.4, Math.PI], { color: 0x8a5c38 }), ...lounge(ORANGE, [90.4, 1.6], [95.6, 6.4])] }, // prettier-ignore
  };

/** The house as `readBuilding` takes it: a basement and three storeys, whole inside. */
export default {
  name: 'Eğitim Fakültesi (G)',
  ...{ at: [13.5, 63], y: 2.9, turn: -0.05 },
  cellars: 1,
  outline: [
    ...[[22.8, -33.2], [49.85, -33.6], [49.85, -27.7], [83.5, -27.9], [87.3, -30.6], [94.9, -29.2], [95.7, -4.8], [101, -5.1], [101.9, 27.9], [99.5, 30.3]], // prettier-ignore
    ...[[90.1, 30.5], [90.2, 32.8], [78.1, 33.2], [73.7, 27.8], [71.9, 28.9], [67.6, 23.5], [67.4, 20.1], [73.5, 13.5], [68.1, 8.3], [68.2, 3.7]], // prettier-ignore
    ...[[74.2, -1.5], [77.3, -1.5], [77.4, -4.8], [75.4, -6.3], [72.8, -3.8]], // prettier-ignore
    // four bays stand side by side on the court, with a notch between every two (south-middle/61, and the satellite picture of 2026)
    ...[[65.4, -3.45], [63, -6.2], [62.2, -6.2], [59.8, -3.2], [54.2, -2.9], [47.3, -9.7], [47.3, -4.9], [43.8, -1.7], [37, -1.7], [34.2, -4.6], [33.4, -4.6], [31.2, -1.7], [25.5, -1.7]], // prettier-ignore
    ...[[18.2, -7.9], [18.1, -12.55], [13.4, -12.55], [13.5, -9.6], [7.3, -9.7], [1.4, -14], [1.4, -21.3], [-1.5, -21.4], [-1.2, -31], [6.9, -31.2]], // prettier-ignore
    ...[[6.9, -33.1], [11.2, -33.1], [13.4, -31.2], [22.8, -31.3]], // prettier-ignore
  ],
  style: {
    ...dressedAs(TEACHING, ['doll', 'globe', 'openBook', 'playBall', 'book', 'wonCup']),
    wall: {
      surface: 'paint',
      colour: 0xe9e4d8,
      wear: 0.15,
      dado: { high: 1.15, surface: 'paint', colour: 0xb7ab93 },
      skirting: { colour: 0x7a7468, surface: 'granite' },
    },
    floor: { surface: 'tile', colour: 0xb9b3a6, wear: 0.25 },
    rail: { high: 1, colour: DARK, hand: 0x5a3a24 },
    door: { color: 0x8a5c38 },
  },
  front: {
    wall: { surface: 'render', colour: ROUGHCAST, wear: 0.06 },
    windows: {
      band: true,
      every: 1.5,
      sill: 0.95,
      head: 2.35,
      panes: [1, 1],
      bar: 0.07,
      frame: DARK,
      under: null,
    },
    crown: { kind: 'parapet', high: 1, out: 0.04, overRoof: true }, // the low roofs lie behind it
  },
  fronts: [
    // the two dark towers at both sides of the north porch
    { near: [12.3, -32.1], wall: { colour: TOWER }, windows: null },
    { near: [22.8, -32.2], wall: { colour: TOWER }, windows: null },
    // On the avenue the band under the windows is the same pale grey as the piers.
    ...[
      [95.3, -15],
      [101.5, 16],
    ].map(near => ({
      near,
      wall: { colour: AVENUE },
      windows: { band: false, every: 5.4, width: 0.95, group: 4, gap: 0.12, sill: 0.95, head: 2.4, panes: [1, 1], under: null },
      ...FRAME,
    })),
    // a window in the middle of each bay between the piers
    {
      near: [101.5, 16],
      windows: {
        band: false,
        at: [2.75, 8.25, 13.75, 19.25, 24.75, 30.25],
        width: 0.95,
        group: 4,
        gap: 0.12,
        sill: 0.95,
        head: 2.4,
        panes: [1, 1],
        under: null,
      },
    },
    { near: [98, -5], wall: { colour: AVENUE }, ...FRAME, piers: null },
    // cream panels under the windows on the north
    ...[[36, -33.4], [66, -27.8], [18, -31.2], [2.8, -31.1]].map(near => ({ near, windows: { under: { surface: 'panel', colour: CREAM } } })), // prettier-ignore
    // on the court each bay has a blind face with a broad window at one end and a narrow one at the other, and blind splays
    ...[
      [28, -1.7],
      [40, -1.7],
      [57, -3.05],
      [69, -3.6],
    ].map(near => ({
      near,
      windows: { band: false, width: 2.5, panes: [2, 1], at: [1.75, { at: -0.85, width: 0.8, panes: [1, 2] }], sill: 0.75, head: 2.35 },
    })),
    ...[[21.8, -4.8], [32.3, -3.1], [35.6, -3.1], [45.5, -3.3], [50.7, -6.3], [61, -4.7], [64.2, -4.8], [74.1, -5]].map(near => ({ near, windows: null })), // prettier-ignore
    // under the ground on the side of the court
    ...[
      [28, -1.7],
      [40, -1.7],
      [57, -3.05],
      [69, -3.6],
      [70, 17],
      [90, 33],
      [101.5, 12],
    ].map(near => ({ near, storeys: [0], windows: null })),
  ],
  // low, brown-maroon, over both wings and each bay
  roof: {
    ...{ kind: 'pitched', slope: 0.17, eave: 0.9, surface: 'metal', colour: 0x5a3a36 },
    parts: [
      [
        [-1.4, -31.2],
        [49.8, -31.3],
        [49.9, -12.5],
        [1.4, -12.5],
        [-1.4, -21.4],
      ],
      [
        [22.8, -33.2],
        [49.8, -33.6],
        [49.8, -20],
        [22.8, -20],
      ],
      [
        [40, -27.7],
        [95, -27.9],
        [95.6, -8],
        [40, -8],
      ],
      [
        [18.2, -14],
        [33.8, -14],
        [33.8, -4.6],
        [33.4, -4.6],
        [31.2, -1.7],
        [25.5, -1.7],
        [18.2, -7.9],
      ],
      [
        [33.8, -14],
        [47.3, -14],
        [47.3, -4.9],
        [43.8, -1.7],
        [37, -1.7],
        [34.2, -4.6],
        [33.8, -4.6],
      ],
      [
        [62.6, -14],
        [77.4, -14],
        [77.4, -4.8],
        [72.8, -3.8],
        [65.4, -3.45],
        [63, -6.2],
        [62.6, -6.2],
      ],
      [
        [47.3, -14],
        [62.6, -14],
        [62.6, -6.2],
        [62.2, -6.2],
        [59.8, -3.2],
        [54.2, -2.9],
        [47.3, -9.7],
      ],
      [
        [83.5, -27.9],
        [87.3, -30.6],
        [94.9, -29.2],
        [95.7, -4.8],
        [83.5, -4.8],
      ],
      [
        [74.2, -8],
        [95.7, -8],
        [101, -5.1],
        [101.9, 27.9],
        [99.5, 30.3],
        [78.1, 33.2],
        [74.2, 28.2],
      ],
      [
        [68.2, 3.7],
        [74.2, -1.5],
        [80, -1.5],
        [80, 13.5],
        [73.5, 13.5],
        [68.1, 8.3],
      ],
      [
        [67.4, 20.1],
        [73.5, 13.5],
        [80, 13.5],
        [80, 28.9],
        [71.9, 28.9],
        [67.6, 23.5],
      ],
    ],
  },
  lifts: [{ area: [81.8, -17.3, 84, -15], door: '+z', wide: 0.95 }], // where both wings meet
  storeys: [
    {
      ...{ height: 3.2, stairs: STAIRS, rooms: floorOf('B') },
      front: {
        wall: { surface: 'concrete', colour: 0x837d75 },
        windows: { every: 3, width: 1.4, band: false, sill: 1.2, head: 2.3, under: null },
      },
    },
    // low, so that the bridge over the lane comes from H's first floor to the second here
    { height: 3.05, stairs: STAIRS, rooms: floorOf('Z', DOORS, GROUND) },
    { height: 3.05, stairs: STAIRS, rooms: floorOf('1') },
    {
      height: 3.6,
      rooms: floorOf('2', { corridorAvenue: { doors: [{ at: [85.2, 33.05], wide: 1.8, high: 2.4, kind: 'open', name: 'to H' }] } }),
    },
  ],
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 18, boxes: 0.14, colour: TOWER, seed: 13 },
  things: [
    ...atDoor([18.1, -31.25, Math.PI], { wide: 6, lamps: false }),
    ...[
      [95.6, -7, Math.PI / 2],
      [68.16, 6, -Math.PI / 2],
      [15.4, -12.5, 0],
    ].flatMap(place => atDoor(place)),
    {
      thing: 'doorCanopy',
      wide: 8.8,
      deep: 2.4,
      high: 3.2,
      thick: 0.5,
      posts: 0,
      lamps: 4,
      color: TOWER,
      places: [[18.1, -31.25, Math.PI]],
    },
    { thing: 'wallName', letters: { text: 'G', high: 0.6, out: 0.05, color: 0xe6e2d8 }, y: 4.4, places: [[12.33, -32.19, 2.43]] },
  ],
  // from the steps to the pavement of the avenue
  aprons: [
    {
      outline: [
        [100.95, -4.6],
        [102.2, -4.6],
        [102.2, 9.8],
        [101.35, 9.8],
      ],
      y: 0,
      ...STEPS_EAST,
    },
  ],
  ways: [
    {
      line: [
        [104.9, 3.15], // the paving turns towards the avenue, so both edges start under the tread
        [112.4, 2.8],
      ],
      width: 10.6,
      ...STEPS_EAST,
    },
    {
      line: [
        [97.8, -7],
        [105.6, -7],
        [107, -1.4],
      ],
      width: 2.4,
    },
  ],
  flights: [
    {
      from: [18.1, -38.4],
      to: [18.1, -34],
      y0: -1.92,
      y1: 0,
      width: 8.4,
      steps: 12,
      surface: 'stone',
      colour: 0xcdbfa4,
      rail: { at: [0, 0.5, 1] },
    },
    {
      from: [105.2, 3.15],
      to: [102.2, 3.15],
      y0: -1.28,
      y1: 0,
      width: 9.6,
      steps: 8,
      ...STEPS_EAST,
      rail: { at: [0.5], colour: 0x9c9b97 },
      cheeks: { width: 0.42, rise: 0.36, ...STEPS_EAST },
    },
    { from: [98.4, -7], to: [97, -7], y0: -0.8, y1: 0, width: 2.6, steps: 5, rail: { at: [1] } },
  ],
};

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', with: ['book', 'laptop'], share: 0.6, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 34, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 6, hours: DAY },
  { use: 'stair', does: 'walk', many: 12, hours: CHANGES },
  { use: 'beamSeats', does: 'sit', with: ['book', 'phone', 'laptop'], share: 0.35, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { use: 'computerPlace', does: 'type', share: 0.5, hours: [...DAY, ...EVENING] },
  { rooms: ['hallCourt', 'cafe'], use: 'shellChair', does: 'sit', with: ['coffee', 'phone', 'laptop'], share: 0.5, hours: DAY },
  { rooms: ['hallCourt', 'cafe'], use: 'coffeeCounter', does: 'serve', many: 1, hours: DAY },
  { rooms: ['hallNorth', 'lobbyEast'], use: 'receptionDesk', does: 'write', many: 1, hours: [...DAY, ...EVENING] },
  { rooms: ['hallNorth', 'lobbyEast'], use: 'tubChair', does: 'sit', with: ['phone', 'coffee'], share: 0.5, hours: DAY },
  { rooms: ['hallNorth', 'lobbyEast'], does: 'talk', many: 5, hours: CHANGES },
  { rooms: ['around'], use: 'steps', does: 'sit', with: ['coffee', 'phone'], many: 6, hours: DAY },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [4, -0.9, -52], look: [26, 4, -30] },
  { name: 'avenue', eye: [122, -0.1, -14], look: [98, 4, 8] },
  { name: 'lane', eye: [-20, 0.4, 4], look: [20, 4, -14] },
  { name: 'hall', eye: [20.8, 1.7, -29.4], look: [16.4, 1.7, -20], fov: 68 },
  { name: 'corridor', eye: [8.5, 1.7, -22.8], look: [50, 1.4, -22.8] },
  { name: 'lift', eye: [85.6, 1.7, -11.6], look: [82.6, 1.35, -15.2], fov: 68 },
  { name: 'cafe', eye: [83.6, 1.7, 0], look: [74, 1.1, 6.8], fov: 68 },
  { name: 'lobby', eye: [87, 1.7, 8.8], look: [101, 1.5, 2], fov: 68 },
  { name: 'classroom', eye: [26, 1.7, -24.8], look: [24.6, 1.2, -30.4], fov: 68 },
];
