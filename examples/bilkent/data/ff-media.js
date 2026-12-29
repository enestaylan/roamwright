/**
 * Communication and Design's basement rooms. The lab gives its number and opening hours at mediaarch.bilkent.edu.tr.
 * The wall of playback equipment faces the door here. Its position and the rest of the workstations are inferred.
 * @module
 */

import { DRESSED } from '../dress.js';

const GRAPHITE = 0x262629,
  SILVER = 0xbbbcb7,
  MAPLE = 0xcbaf83,
  TAPE = { kind: 'deck', color: 0x242423 },
  PLAYER = { kind: 'deck', color: 0xb39972 },
  TUBE = { kind: 'monitor', glass: 0x333635, color: 0x393838 },
  PANEL = {
    kind: 'patch',
    color: 0xb6a37e,
    cords: [
      [2, 12, 0.23],
      [5, 16, 0.33],
      [28, 35, 0.12, 0xdbc598],
      [30, 38, 0.18, 0xe3c7a2],
    ],
  };

/** The two dark tubes and their tape decks, with a pair of flat screens to the left. */
export const MEDIA_LAB = {
  serves: 'laboratory',
  wall: { surface: 'paint', colour: 0xe3dfd2, dado: null },
  floor: { surface: 'tile', colour: 0xd2cbbd, wear: 0.18 },
  dressing: DRESSED.dressing,
  things: [
    {
      thing: 'equipmentRack',
      wide: 0.61,
      deep: 0.72,
      high: 1.98,
      bays: [2, 1, 2, 2, 1, 1, 2, 4],
      units: [PLAYER, TAPE, PLAYER, PLAYER, TAPE, TAPE, PANEL, TUBE],
      color: 0x1d1f21,
      places: [[16.89, -1.94, 0]],
    },
    { thing: 'tubeTable', wide: 2.33, deep: 0.82, top: { color: GRAPHITE }, places: [[15.35, -1.86, 0]] },
    {
      thing: 'monitor',
      wide: 0.48,
      high: 0.29,
      color: SILVER,
      shows: 'dark',
      y: 0.74,
      places: [
        [14.53, -2.04, 0],
        [15.04, -2.04, 0],
      ],
    },
    { thing: 'computerCase', color: SILVER, high: 0.51, bays: 2, y: 0.74, places: [[15.51, -1.93, 0]] },
    { thing: 'keyboard', color: SILVER, key: 0xe8e6da, y: 0.74, places: [[14.77, -1.66, 0]] },
    { thing: 'mouse', y: 0.74, places: [[15.18, -1.66, 0]] },
    {
      thing: 'equipmentRack',
      y: 0.74,
      wide: 0.55,
      high: 0.7,
      deep: 0.53,
      post: 0.035,
      color: MAPLE,
      bays: [1, 1, 5],
      units: [TAPE, PLAYER, TUBE],
      places: [[16.11, -1.93, 0]],
    },
    {
      thing: 'shopSign',
      wide: 0.93,
      high: 0.34,
      deep: 0.006,
      y: 1.57,
      color: 0xf5f2e9,
      ink: GRAPHITE,
      lines: [
        { text: 'MEDIA ARCHEOLOGY LAB', high: 0.042, out: 0.002 },
        { text: 'İŞ AKIŞI', high: 0.032, out: 0.002 },
      ],
      places: [[15.34, -2.45, 0]],
    },
    { thing: 'computerPlace', wide: 1.45, top: { color: 0xe3e0d7 }, screen: { shows: 'chart' }, places: [[14.49, 0.8, Math.PI / 2]] },
    { thing: 'computerPlace', wide: 1.35, top: { color: GRAPHITE }, screen: { shows: 'picture' }, places: [[14.49, 2.85, Math.PI / 2]] },
    {
      thing: 'swivelChair',
      places: [
        [14.84, -1.08, Math.PI],
        [15.2, 0.8, -Math.PI / 2],
        [15.19, 2.85, -Math.PI / 2],
      ],
    },
    { thing: 'steelShelves', wide: 1.15, deep: 0.42, places: [[17.02, 0.08, -Math.PI / 2]], holds: ['book', 'papers'] },
    { thing: 'filingCabinet', color: 0x898984, places: [[16.95, 2.88, -Math.PI / 2]] },
    { thing: 'extinguisher', cabinet: true, places: [[17.325, 4.66, -Math.PI / 2]] },
  ],
};

// The department lists a multi-camera floor with sound and picture editing in 08 and a screening and photo studio in 11.
// The black drapes and stage lights follow the live session. The mixing and editing positions are inferred.
const NORTH = Math.PI,
  EAST = NORTH / 2,
  WEST = -EAST,
  CEILING = 3.7,
  DRAPE = 0x1c1f24,
  STUDIO = {
    wall: { surface: 'paint', colour: 0xe3e0d8, dado: null },
    floor: { surface: 'tile', colour: 0xd6ccba, wear: 0.16 },
    ceiling: { surface: 'paint', high: CEILING, colour: 0xeceae3 },
    dressing: DRESSED.dressing,
  },
  BLACKOUT = {
    thing: 'doorCurtain',
    y: 3.53,
    long: 3.48,
    out: 0.2,
    rings: 0,
    bars: false,
    cloth: { cloth: DRAPE, worn: 0.05, deep: 0.064, weight: 0.8 },
  },
  TRACK = {
    thing: 'spotRail',
    y: CEILING,
    drop: 0.24,
    wide: 10,
    every: 2.5,
    long: 0.24,
    thick: 0.17,
    tilt: 0.5,
    bakedLight: { power: 1.4, range: 8 },
  },
  BOX = {
    thing: 'softLight',
    hung: true,
    high: 0.47,
    wide: 0.69,
    tall: 0.42,
    y: CEILING - 0.27,
    aim: -0.82,
    bars: false,
    bakedLight: { joint: 'light', power: 2.2, range: 8 },
  },
  STRIP = { thing: 'softLight', tube: 0.054, foot: 0.26, high: 1.63, tall: 1.32, aim: 0, deep: 0.16 },
  MONO = { pole: { high: 2.45, thick: 0.035, yard: 0.44, under: 0.1, metal: SILVER } },
  DESK = { thing: 'tubeTable', top: { color: GRAPHITE }, deep: 0.84 };

/** BITS I. The recording table faces both camera positions across the carpet. */
export const VIDEO = {
  ...STUDIO,
  serves: 'videoStudio',
  lamps: null,
  things: [
    { ...BLACKOUT, wide: 12.65, places: [[7, -10.05, 0]] },
    { ...BLACKOUT, wide: 12.6, y: 3.65, long: 0.39, out: 0.36, folds: 60, places: [[7, -10.05, 0]] },
    {
      ...BLACKOUT,
      wide: 6.2,
      places: [
        [0.35, -6.45, EAST],
        [13.65, -6.45, WEST],
      ],
    },
    {
      ...TRACK,
      places: [
        [7, -3.75, NORTH],
        [7, 0, NORTH],
        [7, -7.5, 0],
      ],
    },
    {
      ...TRACK,
      wide: 12,
      every: 4,
      drop: 0.21,
      tilt: 0.24,
      places: [
        [2, -2.55, EAST],
        [5, -2.55, EAST],
        [9, -2.55, WEST],
        [12, -2.55, WEST],
      ],
    },
    {
      ...BOX,
      places: [
        [4.3, -3.75, 2.53],
        [9.7, -3.75, -2.53],
      ],
    },
    {
      ...STRIP,
      light: 0xfff6ea,
      places: [
        [2.55, -9.1, 0],
        [4.33, -9.06, 0],
        [6.2, -9.13, 0],
        [8.09, -9.12, 0],
        [10.2, -9.06, 0],
      ],
    },
    {
      ...STRIP,
      light: 0xf365af,
      places: [
        [3.47, -9.05, 0],
        [10.99, -9.09, 0],
      ],
    },
    {
      ...STRIP,
      light: 0x72edb1,
      places: [
        [5.23, -9.1, 0],
        [9.17, -9.12, 0],
      ],
    },
    {
      ...STRIP,
      light: 0x74baf6,
      places: [
        [7.18, -9.08, 0],
        [11.65, -9.06, 0],
      ],
    },
    { thing: 'standingBanner', ...MONO, cloth: { long: 1.8, hem: 'straight', cloth: 0xb12434, border: 0 }, places: [[1.31, -8.62, 0.34]] },
    {
      thing: 'standingBanner',
      ...MONO,
      cloth: { long: 1.8, hem: 'straight', cloth: 0xece7db, bands: [0xece7db, 0xece7db, 0x324872], border: 0 },
      places: [[1.95, -8.35, 0.31]],
    },
    { thing: 'rug', wide: 4.7, deep: 2.7, cloth: 0x8f7061, border: 0x583b33, lozenges: 7, places: [[7.4, -6.75, 0]] },
    { ...DESK, wide: 1.93, high: 0.99, places: [[7.1, -6.32, NORTH]] },
    { thing: 'laptop', y: 0.99, wide: 0.39, shows: 'chart', places: [[6.56, -6.27, NORTH]] },
    { thing: 'mixingDesk', y: 0.99, wide: 0.79, deep: 0.46, strips: 8, knobs: 3, places: [[7.49, -6.37, NORTH]] },
    { thing: 'microphone', high: 1.74, reach: 0.69, foot: 0.33, foam: false, places: [[8.86, -6.27, -2.62]] },
    {
      thing: 'studioCamera',
      high: 1.4,
      live: true,
      places: [
        [3.47, -1.56, 2.56],
        [8.25, -0.19, -2.98],
      ],
    },
    { thing: 'softLight', high: 2.37, wide: 0.68, aim: -0.4, places: [[11, -4.85, -1.95]] },
    { ...DESK, wide: 2.31, places: [[1.02, 0.45, EAST]] },
    { thing: 'mixingDesk', y: 0.74, wide: 1.25, deep: 0.56, strips: 12, knobs: 4, places: [[1.02, 0.28, EAST]] },
    { thing: 'monitor', y: 0.74, shows: 'chart', places: [[0.81, 1.31, EAST]] },
    { thing: 'equipmentRack', high: 1.72, wide: 0.67, deep: 0.77, places: [[1, -1.42, EAST]] },
    {
      thing: 'computerPlace',
      wide: 1.68,
      screen: { shows: 'picture' },
      places: [
        [13.15, -1.7, WEST],
        [13.15, 0.48, WEST],
      ],
    },
    {
      thing: 'swivelChair',
      places: [
        [1.82, 0.3, WEST],
        [12.43, -1.7, EAST],
        [12.43, 0.48, EAST],
      ],
    },
    { thing: 'steelShelves', wide: 1.65, deep: 0.48, holds: ['papers', 'book'], places: [[11.76, 4.94, NORTH]] },
  ],
};

/** BITS II. A projection at the far end, chairs facing it, space for photo work beside the entrance. */
export const SCREENING = {
  ...STUDIO,
  serves: 'photoStudio',
  lamps: { every: 4.8, size: [1.2, 0.11], power: 0.58 },
  things: [
    {
      ...BLACKOUT,
      wide: 10.9,
      places: [
        [16.075, 17.36, EAST],
        [23.925, 17.36, WEST],
      ],
    },
    { thing: 'rollScreen', wide: 4.8, high: 2.7, from: 0.72, off: 0.23, shows: 'picture', bright: 0.75, places: [[20, 23.25, NORTH]] },
    { thing: 'hungProjector', lit: true, y: CEILING, drop: 0.46, places: [[20, 14.6, 0]] },
    {
      thing: 'roundSpeaker',
      y: 2.55,
      places: [
        [16.99, 23.25, NORTH],
        [23.01, 23.25, NORTH],
      ],
    },
    {
      thing: 'tabletChair',
      shell: { shell: 0x99545d },
      places: [
        [17.22, 18.85, 0.15],
        [18.02, 18.87, 0.08],
        [18.81, 18.88, 0.02],
        [21.21, 18.85, -0.05],
        [22.04, 18.82, -0.11],
        [22.83, 18.83, -0.13],
        [17.29, 17.65, 0.11],
        [18.08, 17.68, 0.09],
        [18.88, 17.64, 0.06],
        [21.18, 17.69, -0.03],
        [21.98, 17.67, -0.09],
        [22.78, 17.64, -0.15],
        [17.23, 16.52, 0.09],
        [18.02, 16.49, 0.07],
        [18.82, 16.47, 0.04],
        [21.24, 16.53, -0.02],
        [22.03, 16.55, -0.1],
        [22.81, 16.51, -0.12],
      ],
    },
    {
      thing: 'tubeTable',
      wide: 1.63,
      deep: 0.74,
      top: { color: 0xe1c692 },
      places: [
        [17.58, 13.85, EAST],
        [22.43, 13.85, WEST],
      ],
    },
    {
      thing: 'laptop',
      y: 0.74,
      places: [
        [17.56, 13.49, EAST],
        [22.38, 14.22, WEST],
      ],
    },
    {
      thing: 'swivelChair',
      shell: { shell: 0x394766, pad: 0x394766 },
      places: [
        [18.34, 13.49, WEST],
        [18.34, 14.28, WEST],
        [21.67, 13.47, EAST],
        [21.67, 14.28, EAST],
      ],
    },
    {
      thing: 'bookcase',
      case: { wide: 1.37, high: 2.28, wood: GRAPHITE, shelves: 6 },
      books: { full: 0.74 },
      places: [
        [16.95, 8.75, 0],
        [18.38, 8.75, 0],
      ],
    },
    { thing: 'backdrop', wide: 1.95, high: 2.67, out: 1.96, paper: 0xb8b8b9, places: [[23.45, 10.45, WEST]] },
    { thing: 'softLight', high: 2.14, foot: 0.35, wide: 0.66, aim: -0.45, places: [[22.42, 12.37, 2.77]] },
    {
      thing: 'studioCamera',
      wide: 0.79,
      high: 1.27,
      bodyWidth: 0.1,
      length: 0.09,
      grip: false,
      finder: false,
      places: [[21.32, 11.77, 2.08]],
    },
  ],
};
