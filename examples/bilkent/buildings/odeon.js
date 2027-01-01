/**
 * The foyer of the Odeon: the hall behind the glass between its two towers, under the floor of the stage, and the ways that lead out of it to both sides of the stage. [0, 0] is the middle of
 * the theatre's round, as in `odeon/figures.js`; all that stands about it is built there.
 * Known: the wall of glass, ten fields wide and five high, its white double door, the stone piers beside it, two palms and a white desk behind the panes. Guessed: all else within.
 *
 * @module
 */
import { COMMON } from '../notices.js';
import { rehearsal } from '../odeon/rehearsal.js';
import { AT, BACKSTAGE, FOYER, HOUSE, LEVELS, STONE } from '../odeon/figures.js';

const { back, wall, reach, ways } = FOYER,
  FRONT = HOUSE.glass.x,
  WHITE = 0xeceeec,
  EAST = Math.PI / 2, // the ways a thing looks
  WEST = -Math.PI / 2,
  NORTH = Math.PI,
  // it stands between the towers, with a way out through each of them
  outline = [
    [back, -wall],
    [back, wall],
    [ways[0], wall],
    [ways[0], reach],
    [ways[1], reach],
    [ways[1], wall],
    [FRONT, wall],
    [FRONT, -wall],
    [ways[1], -wall],
    [ways[1], -reach],
    [ways[0], -reach],
    [ways[0], -wall],
  ],
  middle = (ways[0] + ways[1]) / 2,
  IN = 0.36, // metres from the line of a wall to its face within
  toStage = side => ({
    at: [middle, side * reach],
    wide: 1.5,
    high: 2.1,
    leaves: 2,
    look: { color: WHITE, panes: true },
    name: side > 0 ? 'south' : 'north',
  });

// To the stairs of the rooms behind the stage (`odeon-backstage.js`).
const behind = side => ({
  at: [ways[1], BACKSTAGE.foyer.at * side],
  ...{ wide: BACKSTAGE.foyer.wide, high: BACKSTAGE.foyer.high, look: { color: 0x6b5239 } },
  name: side > 0 ? 'green room' : 'store',
});

// What hangs on the walls, a sheet for each evening: what it says, its paper, and `[x, z, yaw]`.
const HUNG = [
  ['Yaz konserleri\nsenfoni orkestrası\nCuma 20.30', 0xf2ead8, back + IN, -3.6, EAST],
  ['Açık havada caz\nüç akşam\n4 - 6 Haziran', 0xd9e4ea, back + IN, -2.4, EAST],
  ['Oda müziği\nyaylı dörtlü\nPazar 16.00', 0xeed9b5, back + IN, 2.4, EAST],
  ['Halk oyunları\nyıl sonu gösterisi\nCumartesi 19.00', 0xe9cfc4, back + IN, 3.6, EAST],
  ['Mezuniyet töreni\nprova\nPerşembe 15.00', 0xf4f1e8, ways[1] + 1.4, -wall + IN, 0],
  ['Spring concert\nstudent orchestra\nFriday 20.00', 0xd7e3d2, ways[0] + IN, 7.2, EAST],
  ['Koro seçmeleri\nbütün sesler\nSalı 18.00', 0xf2ead8, ways[0] + IN, -7.2, EAST],
  ['Film gecesi\nyıldızların altında\nbattaniyeni getir', 0xc9d7e6, ways[1] - IN, 9.4, WEST],
  ['Tiyatro kulübü\nYanlış Kapı\nCuma 20.30', 0xe7d9a8, ways[1] - IN, -9.4, WEST],
];

/** The hall as a plan. */
export default {
  name: 'Odeon',
  at: [AT.x, AT.z],
  y: AT.y + LEVELS.foyer,
  outline,
  style: {
    floor: { surface: 'stone', colour: 0xc9bda6, wear: 0.2 },
    wall: { surface: 'travertine', colour: 0xd6d1c8, wear: 0.12 },
    ceiling: { surface: 'panel', colour: 0xe9e6de, high: 3.02 },
    door: { color: WHITE },
    lamps: { every: 2.4, colour: 0xf2dfbe },
  },
  front: { wall: STONE, thick: 0.35, windows: null, crown: { kind: 'none' } },
  roof: { surface: 'felt', colour: 0x8a8375 },
  storeys: [
    {
      height: FOYER.high,
      rooms: {
        name: 'foyer',
        doors: [
          {
            at: [FRONT, 0],
            glazed: { wide: 2 * wall - 0.9, high: FOYER.glass, across: 10, up: [2.3, 0.8], frame: WHITE, bar: 0.05 },
            ...{ wide: 1.75, high: 2.24, leaves: 2, look: { color: WHITE, panes: true, handle: 'pull' }, name: 'main' },
          },
          toStage(1),
          toStage(-1),
          behind(1),
          behind(-1),
        ],
        things: [
          // where tickets are looked at and left, and who asks is told
          { thing: 'receptionDesk', places: [[back + 1.9, 0, EAST]] },
          { thing: 'swivelChair', places: [[back + 0.95, -0.35, EAST + 0.3]] },
          ...HUNG.map(([text, paper, ...place]) => ({ thing: 'wallSheet', y: 1.05, wide: 0.7, high: 1, text, paper, places: [place] })),
          { thing: 'framedPicture', y: 1.25, shows: 'land', wide: 1.5, high: 1, places: [[back + IN, 0, EAST]] },
          { thing: 'pottedPlant', wide: 0.5, places: [[FRONT - 0.95, wall - 0.85, 0.4], [FRONT - 0.9, wall - 2.5, 2.1], [back + 0.75, -wall + 0.75, 1]] }, // prettier-ignore
          { thing: 'beamSeats', count: 3, places: [[ways[1] + 1.35, wall - 0.8, NORTH], [ways[1] + 1.35, -wall + 0.8, 0]] }, // prettier-ignore
          { thing: 'noticeBoard', y: 1, wide: 1.2, texts: COMMON, places: [[ways[1] + 1.4, wall - IN, NORTH]] },
          { thing: 'exitSign', y: 2.42, places: [[middle, reach - IN - 0.02, NORTH], [middle, -reach + IN + 0.02, 0]] }, // prettier-ignore
        ],
      },
    },
  ],
};

/** The rehearsal on the stage above the foyer. */
export const around = rehearsal;

/** Where one sees it best: `eye` and `look` as `[x, height over its floor, z]` in the plan's frame. */
export const views = [
  { name: 'court', eye: [26, 0.4, 3], look: [13, 1.6, 0] },
  { name: 'foyer', eye: [11.9, 1.6, -3.4], look: [6, 1.3, 1.6] },
  { name: 'way to the stage', eye: [7.8, 1.6, 2], look: [7.8, 1.2, 12] },
];

/** What the map and the pictures tell of it. */
export const known = [
  'the wall of glass between the towers with its white double door, ten fields wide (street view and a photograph of 2023)',
  'two palms and a white desk behind the panes left of the door',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the hall within, its desk, its posters and its lamps',
  'the doors from those ways to the rooms behind the stage',
  'the two ways under the towers to the sides of the stage and the steps up to the floor of the round',
];
