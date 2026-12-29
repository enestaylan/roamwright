/**
 * The recipes of what stands in squares to be looked at, without its figure: what a statue stands on, a pillar beside it.
 *
 * @level whole
 * @module
 */
import { dressedShaft, roundSteps, spreadFoot } from './monument-parts.js';
import { letterRow } from './stroke-letters.js';

const GILT = 0xc9a24a;

// The room a base takes is that of the broadest of its parts, and the height of all: a word said of the whole goes to every part that does not say its own, and null is none.
const roomOfBase = told => {
  const own = (name, part, word, usual) => (told[name] === null ? 0 : (told[name]?.[word] ?? told[word] ?? usual ?? part.takes[word][0])),
    count = own('steps', roundSteps, 'count', 0),
    wides = [
      count && own('steps', roundSteps, 'wide'),
      own('foot', spreadFoot, 'wide'),
      own('shaft', dressedShaft, 'wide'),
      own('slab', dressedShaft, 'wide', 0.95),
    ],
    wide = Math.max(...wides);
  return {
    wide,
    deep: wide * (told.deep ?? 1),
    high:
      count * own('steps', roundSteps, 'riser') +
      own('foot', spreadFoot, 'high') +
      own('shaft', dressedShaft, 'high') +
      own('shaft', dressedShaft, 'neck') +
      own('slab', dressedShaft, 'high', 0.15) +
      own('slab', dressedShaft, 'neck', 0),
  };
};

/**
 * The recipes of what stands in squares to be looked at, without its figure, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const MONUMENT = {
  monumentBase: {
    title: 'What a statue stands on',
    takesRoom: roomOfBase,
    recipe: {
      steps: { part: roundSteps, count: 0 },
      foot: { part: spreadFoot, on: 'steps.top' },
      shaft: { part: dressedShaft, on: 'foot.top' },
      slab: { part: dressedShaft, on: 'shaft.top', wide: 0.95, high: 0.15, neck: 0, of: 'iron', color: 0x5b5a52 },
      name: { part: letterRow, on: 'shaft.front', text: '', high: 0.09, fit: 0.95, color: GILT, of: 'cloth' },
      words: { part: letterRow, on: 'foot.front', text: '', high: 0.032, fit: 1.05, color: GILT, of: 'cloth' },
      sideWords: { part: letterRow, on: 'foot.left', text: '', high: 0.032, fit: 1.05, color: GILT, of: 'cloth' },
    },
  },
  stonePillar: {
    title: 'Pillar',
    takesRoom: ({ wide, high, neck, deep = 1 }) => ({ wide, deep: wide * deep, high: high + neck }),
    usual: { wide: 0.42, high: 1.3, neck: 0 },
    recipe: { shaft: { part: dressedShaft } },
  },
};
