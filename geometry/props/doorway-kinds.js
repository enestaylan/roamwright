/**
 * The recipes of the doors that stand by themselves in a front: one that revolves, a wide one with a motor, a turnstile of bars. They stand
 * still, their wings as they rest; where they are to turn, build the two parts apart (`revolving-parts.js`).
 *
 * @level whole
 * @module
 */
import { doorDrum, revolvingWings } from './revolving-parts.js';

const wings = { part: revolvingWings, on: 'drum.axle' };

/** @type {Object<string, { title: string, usual?: object, recipe: object }>} By name, as `buildThing` takes them. */
export const DOORWAYS = {
  revolvingDoor: { title: 'Revolving door', recipe: { drum: { part: doorDrum }, wings } },
  wideRevolvingDoor: {
    title: 'Wide revolving door with a motor',
    usual: { radius: 1.8, high: 2.4, wings: 3, color: 0x9ba1a4, frame: 0.05 },
    recipe: { drum: { part: doorDrum, band: 0.5, posts: 4, glow: 0xfff0d4 }, wings: { ...wings, angle: Math.PI / 6, push: 0 } },
  },
  turnstile: {
    title: 'Turnstile as high as a man',
    usual: { radius: 0.75, high: 2.1, wings: 4, filled: 'bars', color: 0x7d8689, frame: 0.05 },
    recipe: { drum: { part: doorDrum, band: 0, mat: false }, wings },
  },
};
