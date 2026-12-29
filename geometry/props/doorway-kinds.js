/**
 * The recipes of the doors that stand by themselves in a front: one that revolves, a wide one with a motor, a turnstile of bars. They stand
 * still, their wings as they rest; where they are to turn, build the two parts apart (`revolving-parts.js`).
 *
 * @level whole
 * @module
 */
import { armGate } from './gate-parts.js';
import { doorDrum, revolvingWings } from './revolving-parts.js';

const wings = { part: revolvingWings, on: 'drum.axle' };

/**
 * The recipes of the doors that stand by themselves in a front, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const DOORWAYS = {
  revolvingDoor: {
    takesRoom: ({ radius = 1.1, high = 2.2 }) => ({ wide: radius * 2 + 0.16, deep: radius * 2 + 0.16, high }),
    title: 'Revolving door',
    recipe: { drum: { part: doorDrum }, wings },
  },
  wideRevolvingDoor: {
    takesRoom: ({ radius = 1.8, high = 2.4 }) => ({ wide: radius * 2 + 0.16, deep: radius * 2 + 0.16, high }),
    title: 'Wide revolving door with a motor',
    usual: { radius: 1.8, high: 2.4, wings: 3, color: 0x9ba1a4, frame: 0.05 },
    recipe: { drum: { part: doorDrum, band: 0.5, posts: 4, glow: 0xfff0d4 }, wings: { ...wings, angle: Math.PI / 6, push: 0 } },
  },
  turnstile: {
    takesRoom: ({ radius = 0.75, high = 2.1 }) => ({ wide: radius * 2 + 0.1, deep: radius * 1.6, high }),
    title: 'Turnstile as high as a man',
    usual: { radius: 0.75, high: 2.1, wings: 4, filled: 'bars', color: 0x7d8689, frame: 0.05 },
    recipe: { drum: { part: doorDrum, band: 0, mat: false }, wings },
  },
  armGate: {
    takesRoom: ({ wide = 0.26, long = 1.1, high = 0.98 }) => ({ wide, deep: long, high }),
    title: 'Card gate with three arms',
    recipe: { gate: { part: armGate } },
  },
};
