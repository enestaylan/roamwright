/**
 * The recipes of what rooms for work and for guests have beside their chairs: a table to meet at, a padded chair and bench, a desk where one is received,
 * a till, hoops and strings of light, and the instruments of a laboratory and a studio.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { backrest, cushion, legs } from './furniture-parts.js';
import { boardCeiling } from './ceiling-parts.js';
import { hangingHoop } from './hoop-parts.js';
import { glowGlobe } from './light-parts.js';
import { armMicrophone, equipmentFrame, instrumentCase, rackUnit, sliderDesk } from './instrument-parts.js';
import { longBench, receptionFront, shapedTable, till } from './meeting-parts.js';
import { plankTop } from './plank-top.js';
import { candle } from './small-parts.js';
import { strungLine } from './strung-line.js';

/**
 * The recipes of what rooms for work and for guests have beside their chairs, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const WORKROOM = {
  meetingTable: { title: 'Table to meet at', recipe: { table: { part: shapedTable } } },
  paddedChair: {
    takesRoom: ({ wide = 0.47, deep = 0.47, high = 0.43 }) => ({ wide, deep: deep + 0.06, high: high + 0.5, back: deep / 2 + 0.06 }),
    title: 'Chair with a padded seat and back',
    usual: { wide: 0.47, deep: 0.47, high: 0.43, cloth: 0x2a2624 },
    recipe: {
      legs: { part: legs, leg: 0.036, inset: 0, apron: 0.05, rails: false, thick: 0.02 },
      seat: { part: plankTop, on: 'legs.top', planks: 1, thick: 0.02 },
      cushion: { part: cushion, on: 'seat.top', ...FITTED, thick: 0.045, firm: true },
      back: { part: backrest, on: 'seat.back', filled: 'panel', tall: 0.44, post: 0.034 },
      padding: { part: cushion, on: 'back.rest', upright: true, thick: 0.03, ...FITTED, firm: true },
    },
  },
  paddedBench: {
    takesRoom: ({ wide = 3, deep = 0.55, high = 0.45, back = 0.85 }) => ({ wide, deep, high: Math.max(high, back) }),
    title: 'Padded bench along a wall',
    recipe: { bench: { part: longBench } },
  },
  receptionDesk: {
    takesRoom: ({ wide = 2.4, deep = 0.8, high = 1.1 }) => ({ wide: wide + 0.04, deep: deep + 0.2, high, back: deep / 2 + 0.17 }),
    title: 'Desk where one is received',
    recipe: { desk: { part: receptionFront } },
  },
  till: {
    takesRoom: ({ wide = 0.4, deep = 0.42, high = 0.44 }) => ({ wide: wide + 0.26, deep: deep + 0.04, high }),
    title: 'Till with a screen',
    recipe: { till: { part: till } },
  },
  boardedCeiling: {
    title: 'Ceiling of boards with a roof light',
    hangs: true,
    bars: false,
    usual: { wide: 4, deep: 3, openings: [[0, 0, 0.9, 1.6]] },
    recipe: { boards: { part: boardCeiling } },
  },
  hoopLamp: {
    title: 'Hoop of light',
    hangs: true,
    bars: false,
    flame: { size: 0.02, light: 1.6, tint: [1, 0.86, 0.66] },
    recipe: { hoop: { part: hangingHoop } },
  },
  candleHoop: {
    title: 'Hoop with candles',
    hangs: true,
    bars: false,
    flame: { size: 0.05, light: 0.5 },
    usual: { wide: 1.4, color: 0x4a3524 },
    recipe: {
      hoop: { part: hangingHoop, strips: 1, strip: 0.09, thick: 0.08, loose: 0, seats: 8, cords: 4, cord: 0.014, lit: false },
      candles: { part: candle, on: 'hoop.seats', high: 0.14, thick: 0.034 },
    },
  },
  bulbHoop: {
    takesRoom: ({ wide = 1.4, high = 0.03 }) => ({ wide: wide + 0.1, deep: wide + 0.1, high }), // its bulbs stand out past it
    title: 'Hoop with small bulbs',
    hangs: true,
    bars: false,
    flame: { size: 0.02, light: 0.16, tint: [1, 0.86, 0.66] },
    usual: { wide: 1.4, color: 0x26282b },
    recipe: {
      hoop: { part: hangingHoop, strips: 1, strip: 0.035, thick: 0.03, loose: 0, seats: 10, cords: 4, cord: 0.008, lit: false, of: 'iron' },
      bulbs: { part: glowGlobe, on: 'hoop.seats', wide: 0.1, cap: 0.45, color: 0x26282b },
    },
  },
  bulbString: {
    takesRoom: ({ wide = 6, sag = 0.4 }) => ({ wide, deep: 0.1, high: sag + 0.15 }),
    title: 'String of small bulbs',
    hangs: true,
    bars: false,
    flame: { size: 0.02, light: 0.2, tint: [1, 0.82, 0.56] },
    usual: { wide: 6, sag: 0.4, every: 0.7 },
    recipe: {
      line: { part: strungLine },
      bulbs: { part: glowGlobe, on: 'line.hooks', wide: 0.085, cap: 0.5, glass: 0xffd9a0, color: 0x26282b, detail: 1 },
    },
  },
  oscilloscope: { title: 'Oscilloscope', recipe: { case: { part: instrumentCase } } },
  powerSupply: {
    title: 'Power supply',
    usual: { wide: 0.26, high: 0.16, deep: 0.3 },
    recipe: { case: { part: instrumentCase, shows: 'figures', screen: 0.45, knobs: [2, 2], sockets: 3 } },
  },
  equipmentRack: {
    takesRoom: ({ wide = 0.6, deep = 0.6, high = 1.9 }) => ({
      wide,
      deep: deep + 0.1,
      high,
      back: deep / 2,
    }),
    title: 'Rack of machines',
    recipe: { frame: { part: equipmentFrame }, machines: { part: rackUnit, on: 'frame.bays', ...FITTED, high: null, color: null } },
  },
  mixingDesk: { title: 'Desk of sliders', recipe: { desk: { part: sliderDesk } } },
  microphone: {
    takesRoom: ({ reach = 0.5, high = 0.42, foot = 0.12 }) => {
      const back = reach * 0.45 + Math.max(foot / 2, reach ? 0.05 : 0);
      return { wide: Math.max(foot, 0.06), deep: back + Math.max(foot / 2 - reach * 0.45, reach * 0.55 + 0.03), high, back };
    },
    title: 'Microphone on an arm',
    recipe: { arm: { part: armMicrophone } },
  },
};
