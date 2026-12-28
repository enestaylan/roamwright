/**
 * The recipes of what is on the walls of a corridor and a room of today: radiators, a hose cabinet, first aid, a fuse box, an alarm, switches, sockets, a room's plate
 * and a name in solid letters.
 *
 * @level whole
 * @module
 */
import { letterRow } from './stroke-letters.js';
import { radiatorBody, wallBox, wallCase, wallPlate } from './wall-fittings.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>} By name, as `buildThing` takes them. */
export const CORRIDOR = {
  radiator: { title: 'Radiator', recipe: { body: { part: radiatorBody } } },
  hoseCabinet: { title: 'Cabinet with a fire hose', bars: false, recipe: { case: { part: wallCase, holds: 'hose', sign: 'hose' } } },
  firstAidCase: {
    title: 'First-aid case',
    bars: false,
    usual: { wide: 0.36, high: 0.42, deep: 0.14, color: 0xf1f2ee },
    recipe: { case: { part: wallCase, from: 1.3, holds: 'shelves', sign: 'cross', ink: 0x1f8a4c } },
  },
  fuseBox: {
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
  roomSign: {
    title: 'Room’s plate',
    bars: false,
    recipe: {
      plate: { part: wallPlate },
      name: { part: letterRow, on: 'plate.name', high: 0.045, text: '204', color: 0x202224 },
      under: { part: letterRow, on: 'plate.under', high: 0.018, text: 'OFFICE', color: 0xf2f3f0 },
    },
  },
  wallName: {
    title: 'Name in solid letters',
    bars: false,
    recipe: { letters: { part: letterRow, text: 'NAME', high: 0.3, out: 0.035, of: 'iron' } },
  },
};
