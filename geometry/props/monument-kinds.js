/**
 * The recipes of what stands in squares to be looked at, without its figure: what a statue stands on, a pillar beside it.
 *
 * @level whole
 * @module
 */
import { dressedShaft, roundSteps, spreadFoot } from './monument-parts.js';
import { letterRow } from './stroke-letters.js';

const GILT = 0xc9a24a;

/** @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>} By name, as `buildThing` takes them. */
export const MONUMENT = {
  monumentBase: {
    title: 'What a statue stands on',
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
  stonePillar: { title: 'Pillar', usual: { wide: 0.42, high: 1.3, neck: 0 }, recipe: { shaft: { part: dressedShaft } } },
};
