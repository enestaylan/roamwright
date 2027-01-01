/**
 * The recipes of what is on the walls of a corridor and a room of today: radiators, a hose cabinet, first aid, a fuse box, an alarm, switches, sockets, a clock, a room's plate,
 * a board of the house's floors and a name in solid letters, there or on the floor.
 *
 * @level whole
 * @module
 */
import { letterRow } from './stroke-letters.js';
import { clockFace, floorsBoard } from './telling-parts.js';
import { radiatorBody, wallBox, wallCase, wallPlate } from './wall-fittings.js';

/**
 * The recipes of what is on the walls of a corridor and a room of today, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>}
 */
export const CORRIDOR = {
  radiator: {
    takesRoom: ({ wide = 1.2, high = 0.6, off = 0.04, deep = 0.1 }) => ({ wide, deep: off + deep + 0.02, high, back: 0 }),
    title: 'Radiator',
    recipe: { body: { part: radiatorBody } },
  },
  hoseCabinet: {
    takesRoom: ({ wide = 0.6, high = 0.7, deep = 0.2 }) => ({ wide, deep: deep + 0.02, high, back: 0 }),
    title: 'Cabinet with a fire hose',
    bars: false,
    recipe: { case: { part: wallCase, holds: 'hose', sign: 'hose' } },
  },
  firstAidCase: {
    takesRoom: ({ wide = 0.36, high = 0.42, deep = 0.14 }) => ({ wide, deep: deep + 0.02, high, back: 0 }),
    title: 'First-aid case',
    bars: false,
    usual: { wide: 0.36, high: 0.42, deep: 0.14, color: 0xf1f2ee },
    recipe: { case: { part: wallCase, from: 1.3, holds: 'shelves', sign: 'cross', ink: 0x1f8a4c } },
  },
  fuseBox: {
    takesRoom: ({ wide = 0.5, high = 0.7 }) => ({ wide, deep: 0.14, high, back: 0.1 }),
    title: 'Fuse box',
    bars: false,
    usual: { wide: 0.5, high: 0.7, deep: 0.12, color: 0xc9ccc9 },
    recipe: { case: { part: wallCase, from: 1.2, sunk: 0.8, sign: 'bolt', ink: 0xd9a21b } },
  },
  alarmBox: {
    title: 'Fire alarm’s button',
    bars: false,
    usual: { color: 0xb3261e },
    recipe: { box: { part: wallBox, front: 'button', thick: 0.035, from: 1.3 } },
  },
  lightSwitch: { title: 'Light switch', bars: false, recipe: { box: { part: wallBox } } },
  wallSocket: { title: 'Socket', bars: false, recipe: { box: { part: wallBox, front: 'socket', from: 0.35 } } },
  wallClock: {
    takesRoom: ({ wide = 0.34, deep = 0.05 }) => ({ wide, deep: deep + 0.01, high: wide / 2, back: 0 }),
    title: 'Clock on a wall',
    hangs: true,
    bars: false,
    recipe: { clock: { part: clockFace } },
  },
  floorsSign: {
    title: 'Board of a house’s floors',
    bars: false,
    recipe: { board: { part: floorsBoard } },
  },
  warningPlate: {
    title: 'Warning sign',
    bars: false,
    usual: { wide: 0.24, high: 0.24, color: 0xf1c237 },
    takesRoom: ({ wide, high, thick = 0.006, off = 0 }) => ({ wide, high, deep: off + thick + 0.005, back: 0 }),
    recipe: { plate: { part: wallPlate, sign: 'warning', band: 0, from: 0 } },
  },
  roomSign: {
    takesRoom: ({ wide = 0.22, high = 0.16, thick = 0.006, off = 0, plate = {} }) => ({
      wide: plate.wide ?? wide,
      deep: (plate.off ?? off) + (plate.thick ?? thick) + 0.001,
      high: plate.high ?? high,
      back: 0,
    }),
    title: 'Room’s plate',
    bars: false,
    recipe: {
      plate: { part: wallPlate },
      name: { part: letterRow, on: 'plate.name', high: 0.045, text: '204', fit: 0.19, color: 0x202224 },
      under: { part: letterRow, on: 'plate.under', high: 0.018, text: 'OFFICE', fit: 0.19, color: 0xf2f3f0 },
    },
  },
  wallName: {
    takesRoom: ({ text = 'NAME', high = 0.3, out = 0.035 }) => ({ wide: text.length * high * 0.92, deep: out + 0.005, high, back: 0 }),
    title: 'Name in solid letters',
    bars: false,
    usual: { text: 'NAME', high: 0.3, out: 0.035, of: 'iron' },
    recipe: { letters: { part: letterRow } },
  },
  floorName: {
    takesRoom: ({ text = 'NAME', high = 0.3, out = 0.02 }) => ({ wide: text.length * high * 0.92, deep: high, high: out, back: high }),
    title: 'Name in solid letters on a slab or a floor',
    bars: false,
    usual: { text: 'NAME', high: 0.3, out: 0.02, of: 'iron' },
    recipe: { letters: { part: letterRow, lies: true } },
  },
};
