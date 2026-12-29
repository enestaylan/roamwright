/**
 * The recipes of furniture of bent steel tube: chairs with a moulded shell, with an arm to write on, on a turning star; stools, tables, and seats side
 * by side on one beam. They serve any room of the last hundred years, from a classroom to a canteen, a waiting room or an office.
 *
 * @level whole
 * @module
 */
import { shellSeat, sheetTop, tubeFrame, writingArm } from './tube-parts.js';
import { seatBeam } from './beam-seats.js';

const chairFrame = { part: tubeFrame, thick: 0, inset: 0.03 };

/**
 * The recipes of furniture of bent steel tube, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const TUBE = {
  shellChair: {
    takesRoom: ({ wide = 0.46, deep = 0.44, high = 0.44 }) => ({ wide, deep: deep + 0.08, high: high + 0.4, back: deep / 2 + 0.08 }),
    title: 'Chair with a moulded shell',
    usual: { wide: 0.46, deep: 0.44, high: 0.44 },
    recipe: { frame: chairFrame, shell: { part: shellSeat, on: 'frame.top' } },
  },
  tabletChair: {
    takesRoom: ({ wide = 0.46, deep = 0.44, high = 0.44 }) => ({
      wide: wide + 0.1,
      deep: deep + 0.26,
      high: high + 0.4,
      back: deep / 2 + 0.08,
    }),
    title: 'Chair with an arm to write on',
    usual: { wide: 0.46, deep: 0.44, high: 0.44 },
    recipe: { frame: chairFrame, shell: { part: shellSeat, on: 'frame.top' }, arm: { part: writingArm, on: 'shell.sides.1', wide: null } },
  },
  swivelChair: {
    takesRoom: ({ wide = 0.48, deep = 0.46, high = 0.47 }) => ({
      wide: Math.max(wide, 0.62),
      deep: deep + 0.22,
      high: high + 0.45,
      back: deep / 2 + 0.12,
    }),
    title: 'Chair that turns',
    usual: { wide: 0.48, deep: 0.46, high: 0.47 },
    recipe: {
      frame: { ...chairFrame, stance: 'star', castors: true, color: 0x2a2b2e },
      shell: { part: shellSeat, on: 'frame.top', tall: 0.5, waist: 0.16, thick: 0.02, shell: 0x26272a, pad: 0x35373c },
    },
  },
  highStool: {
    title: 'High stool',
    usual: { wide: 0.34, deep: 0.34, high: 0.68 },
    recipe: {
      frame: { part: tubeFrame, splay: 0.05, ring: 0.36, inset: 0.05, thick: 0.03 },
      seat: { part: sheetTop, on: 'frame.top', thick: 0.03, corner: 3, color: 0x9a4a35 },
    },
  },
  tubeTable: {
    title: 'Table on steel tube',
    usual: { wide: 1.3, deep: 0.65, high: 0.74 },
    recipe: { frame: { part: tubeFrame, tube: 0.03, splay: 0, inset: 0.02, thick: 0.025 }, top: { part: sheetTop, on: 'frame.top' } },
  },
  beamSeats: {
    title: 'Seats on a beam',
    usual: { high: 0.44 },
    takesRoom: ({ count = 3, apart = 0.56 }) => ({ wide: count * apart, deep: 0.62, high: 0.86 }),
    recipe: {
      beam: { part: seatBeam },
      shells: { part: shellSeat, on: 'beam.seats', wide: 0.5, deep: 0.46, tall: 0.42 },
      tops: { part: sheetTop, on: 'beam.tables', wide: 0.46, deep: 0.44, corner: 0.05 },
    },
  },
};
