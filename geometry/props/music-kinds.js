/**
 * The recipes of what a concert, a music school, a church or a club has: pianos with their stools, a keyboard for a band, stands for notes, and the cases left about.
 *
 * @level whole
 * @module
 */
import { FITTED } from './craft.js';
import { cushion, legs } from './furniture-parts.js';
import { deskStand, keyed, shapedCase } from './music-parts.js';

const keysOf = (wide, long, high) => own => ({
    wide: (own.wide ?? wide) + 0.03,
    deep: (own.long ?? long) + 0.02,
    high: own.high ?? high,
  }),
  lying =
    (long, wide, deep) =>
    ({ long: l = long, wide: w = wide, deep: d = deep }) => ({ wide: w + 0.07, deep: l, high: d }),
  leaning =
    (long, wide, deep, leans) =>
    ({ long: l = long, wide: w = wide, deep: d = deep }) => ({
      wide: w + 0.07,
      deep: d + l * Math.sin(leans),
      high: l,
      back: l * Math.sin(leans),
    });

/**
 * The recipes of what music is made at and kept in, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const MUSIC = {
  grandPiano: { takesRoom: keysOf(1.5, 2.1, 1), title: 'Grand piano', recipe: { piano: { part: keyed } } },
  uprightPiano: { takesRoom: keysOf(1.48, 0.6, 1.2), title: 'Upright piano', recipe: { piano: { part: keyed, form: 'upright' } } },
  bandKeyboard: {
    takesRoom: ({ wide = 1.3 }) => ({ wide: wide + 0.03, deep: 0.5, high: 1 }), // its crossed bars reach out past it, and its desk stands over it
    title: 'Keyboard on crossed bars',
    recipe: { keys: { part: keyed, form: 'crossed', sheet: false } },
  },
  noteStand: {
    takesRoom: ({ wide = 0.5, high = 1.1, tall = 0.34 }) => ({ wide: Math.max(wide, 0.56), deep: 0.56, high: high + tall }),
    title: 'Stand for notes',
    recipe: { stand: { part: deskStand } },
  },
  violinCase: { takesRoom: lying(0.8, 0.27, 0.13), title: 'Case of a violin', bars: false, recipe: { case: { part: shapedCase } } },
  guitarCase: {
    takesRoom: leaning(1.08, 0.42, 0.14, 0.2),
    title: 'Case of a guitar',
    recipe: {
      case: { part: shapedCase, long: 1.08, wide: 0.42, deep: 0.14, waist: 0.74, upper: 0.78, neck: 0.42, slim: 0.36, leans: 0.2 },
    },
  },
  celloCase: {
    takesRoom: leaning(1.35, 0.5, 0.28, 0.12),
    title: 'Case of a violoncello',
    recipe: { case: { part: shapedCase, long: 1.35, wide: 0.5, deep: 0.28, waist: 0.76, upper: 0.8, neck: 0.36, slim: 0.36, leans: 0.12 } },
  },
  pianoStool: {
    takesRoom: ({ wide = 0.56, deep = 0.36, high = 0.45 }) => ({ wide, deep, high: high + 0.05 }),
    title: 'Padded stool of a piano',
    usual: { wide: 0.56, deep: 0.36, high: 0.45, wood: 0x14130f, cloth: 0x191715 },
    recipe: {
      legs: { part: legs, leg: 0.05, inset: 0, apron: 0.1, rails: false, thick: 0.02 },
      cushion: { part: cushion, on: 'legs.top', ...FITTED, thick: 0.06, firm: true },
    },
  },
};
