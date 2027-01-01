/**
 * The recipes of what people leave behind them in a house of today: coats on their pegs and over a chair, umbrellas in a stand by the door.
 *
 * @level whole
 * @module
 */
import { armsFrame } from './arms-parts.js';
import { coatOver, hungCoat } from './coat-parts.js';
import { rolledUmbrella, umbrellaTub } from './umbrella-parts.js';

const COATS = [0x2b3038, 0x39424e, 0x4a3f38, 0x5b2f33, 0x4d5a45, 0x7a6a52, 0x22262c],
  UMBRELLAS = [0x22262c, 0x22262c, 0x2d3f5e, 0x7a2430, 0x46604f, 0xb8a24a];

/**
 * The recipes of what people leave behind them in a house of today, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean, takesRoom?: Function }>}
 */
export const LEFT = {
  coatRail: {
    takesRoom: ({ wide = 1.2, long = 0.95, coats = {} }) => ({
      wide: wide + (coats.broad ?? 0.46),
      deep: 0.13 + (coats.deep ?? 0.13),
      high: long + 0.12,
      back: 0,
    }),
    title: 'Pegs with coats',
    bars: false,
    hangs: true,
    usual: { wide: 1.2, long: 0.95 },
    recipe: {
      rail: { part: armsFrame, posts: 0, rails: [], hung: [-0.5], high: 0.1, rail: 0.1, deep: 0.04, peg: 0.1, gap: 0, count: 6 },
      coats: { part: hungCoat, on: 'rail.pegs', cloth: COATS, there: 0.55 },
    },
  },
  hungCoat: {
    takesRoom: ({ broad = 0.46, deep = 0.13, long = 0.95 }) => ({ wide: broad + 0.1, deep: deep * 1.3, high: long, back: 0 }),
    title: 'Coat on a peg',
    bars: false,
    hangs: true,
    usual: { cloth: COATS },
    recipe: { coat: { part: hungCoat } },
  },
  coatOver: {
    takesRoom: ({ broad = 0.46, up = 0.42, behind = 0.22 }) => ({ wide: broad + 0.1, deep: 0.16, high: up + 0.03, back: behind + 0.08 }),
    title: 'Jacket over a chair',
    bars: false,
    hangs: true,
    usual: { cloth: COATS },
    recipe: { coat: { part: coatOver } },
  },
  umbrellaStand: {
    takesRoom: ({ wide = 0.27 }) => ({ wide: wide + 0.12, deep: wide + 0.12, high: 0.95 }),
    title: 'Umbrellas in a stand',
    recipe: {
      tub: { part: umbrellaTub },
      umbrellas: { part: rolledUmbrella, on: 'tub.places', lean: 0.13, cloth: UMBRELLAS, there: 0.6 },
    },
  },
};
