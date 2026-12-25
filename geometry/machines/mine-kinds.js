/**
 * What runs on a mine's rails: a tub of ore. A row of `MACHINES` (machine-kinds.js), in a module of its own for a page that has no others. Worker-safe.
 *
 * @level whole
 * @module
 */
import { goesToAndFro } from '../../motion/machines/machine-work.js';
import { railWheel, tub } from './mine-parts.js';

/** By name; a tub is pushed out along its rails and back, its wheels turning as far as it goes. @type {Object<string, import('./machine-kinds.js').MachineKind>} */
export const MINING = {
  oreTub: {
    title: 'Ore tub',
    also: ['mine', 'tub', 'wagon', 'rails'],
    recipe: { tub: { part: tub }, wheels: { part: railWheel, on: 'tub.ends' } },
    moves: { wheels: 'rolls' },
    works: goesToAndFro({ far: 16 }),
  },
};
