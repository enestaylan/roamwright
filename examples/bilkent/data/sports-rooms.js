/**
 * The main court under the exposed roof and the fitness room behind the east windows. Metres from the north-west corner.
 * @module
 */
import { SLAB } from 'roamwright/geometry/premises/plan-rooms.js';
import { ANNEX, COURT_ROOF, UP } from '../around/sports-hall.js';

const LEFT = Math.PI / 2,
  RIGHT = -LEFT,
  CENTRE = [[13, 20.6, LEFT]],
  WHITE = 0xf2f0e7,
  YELLOW = 0xd3a33c,
  MAPLE = { surface: 'wood', colour: 0xd9b581, wear: 0.23 },
  MACHINE = { metal: 0xe3e3df, pad: 0x9e3439 },
  GYM_LID = ANNEX - UP - SLAB,
  HIGH_LID = COURT_ROOF - ANNEX - SLAB;

const CLOTHS = [
  { stripes: [0x293e77, 0xa13539], figures: [{ shape: 'disc', wide: 0.78, color: WHITE }] },
  { cloth: 0xd8d5c9, figures: [] },
  {
    cloth: 0xab212e,
    figures: [
      { shape: 'crescent', wide: 0.71, turn: Math.PI, at: [0.5, 0.355], color: WHITE },
      { shape: 'star', wide: 0.34, at: [0.5, 0.575], color: WHITE },
    ],
  },
];
const BANNERS = CLOTHS.map((cloth, i) => ({
  thing: 'wallBanner',
  wide: 1.38,
  long: 2.09,
  y: 3.62,
  cloth: { ...cloth, border: 0 },
  places: [[0.354, 22.18 - 1.53 * i, LEFT]],
}));

/** The three sports share the same centre and the same clear run-out. */
export const PLAYING_FLOOR = {
  name: 'court',
  floor: MAPLE,
  wall: { surface: 'paint', colour: 0xe49f7a, wear: 0.23, dado: { high: 1.1, surface: 'paint', colour: 0xddd3bd, wear: 0.48 } },
  things: [
    { thing: 'courtLines', places: CENTRE, court: 'basketball', color: WHITE, around: 1.45, runoff: 0x354e86 },
    { thing: 'courtLines', places: CENTRE, court: 'volleyball', color: 0x984239, over: 0.013 },
    { thing: 'courtLines', places: CENTRE, court: 'badminton', color: 0x394662, over: 0.016 },
    {
      thing: 'postHoop',
      places: [
        [13, 4.8, 0],
        [13, 36.4, Math.PI],
      ],
      reach: 3,
      of: 'clear',
      metal: 0xe2e1d8,
    }, // the board 1.2 m within the end line
    {
      thing: 'wallBars',
      places: [
        [0.7, 12, Math.PI / 2],
        [0.7, 29, Math.PI / 2],
      ],
      bays: 5,
    },
    // The scoreboard sits on the central pier just below the west lights.
    { thing: 'pointsBoard', wide: 3.9, high: 1.6, y: 4.16, home: 48, away: 52, left: '07:35', names: [], places: [[0.354, 20.65, LEFT]] },
    { thing: 'wallClock', wide: 0.6, y: 4.4, places: [[13, 0.354, 0]] },
    ...BANNERS,
    {
      thing: 'paddedPanel',
      wide: 1.31,
      high: 2.15,
      thick: 0.095,
      cloth: 0x962d33,
      y: 0.12,
      places: [10.36, 11.68, 13, 14.32, 15.64].flatMap(x => [
        [x, 0.354, 0],
        [x, 40.946, Math.PI],
      ]),
    },
    // rows of seats on the boards, most of them tipped up, some left down
    ...[0, 1, 2, 3].map(row => ({
      ...{
        thing: 'foldingSeats',
        wide: 11.6,
        y: 0.4 + row * 0.4,
        tipped: [0.45, 0.6, 0.8, 0.9][row],
        cloth: row === 3 ? 0xd9ba29 : 0xbe4837,
        filled: 'padded',
      },
      places: [14.4, 26.8].map(z => [22.5 + row * 0.75, z, RIGHT]),
    })),
    { thing: 'ballRack', caged: true, places: [[25.4, 1.2, RIGHT]] },
    { thing: 'ballRack', down: 2, balls: [0xe6e2d4, 0x2f5f9a, 0xd9b52a], ball: 0.21, places: [[25.4, 40, RIGHT]] },
    {
      thing: 'playBall',
      places: [
        [8.3, 11.2, 0],
        [16.5, 30.1, 2],
        [24.2, 2.3, 1],
      ],
    },
    { thing: 'bench', wide: 3, places: [[0.8, 20.6, LEFT]] },
    {
      thing: 'sportsBag',
      places: [
        [1.3, 22.6, 0.4],
        [1.2, 18.6, 1.3],
        [24.9, 9.6, 0.3],
      ],
    },
    { thing: 'dayPack', color: 0x6d2f35, places: [[1.3, 19, 1.8]] },
    {
      thing: 'waterBottle',
      full: 0.4,
      places: [
        [1.4, 19.4, 0],
        [1.3, 21.9, 0],
      ],
    },
    {
      thing: 'exitSign',
      y: 2.3,
      places: [
        [25.88, 4, RIGHT],
        [25.88, 37.5, RIGHT],
      ],
    },
    {
      thing: 'extinguisher',
      y: 0.45,
      places: [
        [25.88, 5.9, RIGHT],
        [25.88, 35.6, RIGHT],
      ],
    },
    { thing: 'firstAidCase', places: [[25.88, 6.4, RIGHT]] },
    { thing: 'openStand', places: [[22.1, 20.6, -Math.PI / 2]], wide: 26, rows: 4, deep: 0.75 },
  ],
};

/** Steel and supply ducts run between the rows of high lamps. */
export const COURT_CEILING = {
  name: 'court',
  over: 'court',
  lamps: { every: 6, power: 1.6 },
  ceiling: { surface: 'metal', colour: 0xd2cbbd },
  things: [
    {
      thing: 'ceilingTruss',
      long: 25.3,
      wide: 1.02,
      bays: 14,
      color: 0x999792,
      y: HIGH_LID,
      places: [6.15, 11.95, 17.75, 23.55, 29.35, 35.15].map(z => [13, z, 0]),
    },
    {
      thing: 'airDuct',
      long: 25.3,
      wide: 0.91,
      high: 0.67,
      drop: 0.45,
      every: 4.2,
      mouths: 4.2,
      color: 0x984633,
      y: HIGH_LID,
      places: [
        [13, 7.56, 0],
        [13, 30.76, 0],
      ],
    },
    {
      thing: 'airDuct',
      long: 25.3,
      wide: 1.05,
      high: 0.72,
      drop: 0.42,
      every: 4.2,
      mouths: 4.2,
      color: 0xb38130,
      y: HIGH_LID,
      places: [
        [13, 19.16, 0],
        [13, 24.96, 0],
      ],
    },
  ],
};

/** The room with the yellow roof frame is the upstairs gym looking out over the street. */
export const FITNESS = {
  name: 'fitness',
  use: 'gym',
  floor: MAPLE,
  wall: { surface: 'paint', colour: 0xece8df, dado: null },
  style: { pressBench: MACHINE, pullTower: MACHINE, weightRack: { metal: MACHINE.metal } },
  sides: { gallery: 'glass' },
  doors: [{ to: 'gallery', wide: 1, look: { panes: true } }],
  things: [
    {
      thing: 'ceilingTruss',
      y: GYM_LID,
      long: 9.65,
      wide: 0.48,
      bays: 8,
      color: YELLOW,
      places: [32.24, 35.24, 38.24, 41.24].map(x => [x, 20.3, LEFT]),
    },
    {
      thing: 'airDuct',
      y: GYM_LID,
      long: 9.65,
      wide: 0.38,
      round: true,
      every: 2.4,
      drop: 0.11,
      mouths: 0,
      color: YELLOW,
      places: [
        [31.65, 20.3, LEFT],
        [40.65, 20.3, LEFT],
      ],
    },
    {
      thing: 'framedPicture',
      ...{ shows: 'poster', wide: 0.8, high: 1.1, broad: 0, mount: 0, y: 1.9 },
      places: [
        [41.6, 25.06, Math.PI],
        [42.8, 25.06, Math.PI],
        [42.4, 15.54, 0],
      ],
    },
    {
      thing: 'waterBottle',
      places: [
        [37.2, 19.6, 0],
        [33.9, 21.6, 0],
      ],
    },
    { thing: 'wallClock', wide: 0.45, y: 2.8, places: [[35, 25.06, Math.PI]] },
    {
      thing: 'wallScreen',
      y: 2,
      screen: { shows: 'picture' },
      places: [
        [39, 25.06, Math.PI],
        [39, 15.54, 0],
      ],
    },
  ],
};
