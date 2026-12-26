/**
 * What opens and shuts: a gate of two leaves, one that is pushed aside, a portcullis, a drawbridge, a bridge that turns out of a ship's way, a barrier. Rows of `MACHINES`
 * (machine-kinds.js), in a module of their own for a page that has no others. Of each, `open` is that one can pass. Worker-safe.
 *
 * @level whole
 * @module
 */
import { opens } from '../../motion/machines/machine-work.js';
import { slews, swings, tips, winds } from '../../motion/machines/part-moves.js';
import { barrierPost, boom, deck, gateway, grille, leaf, pier } from './gate-parts.js';
import { drum, rope } from './gear-parts.js';

const HALF_TURN = Math.PI / 2;

/** By name, each with the parts that stand still, those that open, and the hours or the round it opens by. @type {Object<string, import('./machine-kinds.js').MachineKind>} */
export const GATES = {
  gate: {
    title: 'Gate',
    also: ['gateway', 'doors'],
    recipe: { posts: { part: gateway }, leaves: { part: leaf, on: 'posts.hinges' } },
    moves: { leaves: 'swings' },
    bars: ['leaves'],
    works: opens(),
  },
  slidingGate: {
    title: 'Sliding gate',
    also: ['gate', 'yard'],
    recipe: {
      posts: { part: gateway, wide: 5, high: 1.9, thick: 0.18, over: 0.1, lintel: false },
      leaf: { part: leaf, on: 'posts.aside', bars: true },
    },
    moves: { leaf: 'slides' },
    bars: ['leaf'],
    works: opens(),
  },
  portcullis: {
    title: 'Portcullis',
    also: ['gate', 'grille'],
    recipe: {
      posts: { part: gateway, of: 'stone', thick: 0.7, over: 3.2 },
      grille: { part: grille, on: 'posts.grille' },
      drum: { part: drum, on: 'posts.head', wound: 0.7, spikes: 6 },
      chains: { part: rope, on: 'posts.lifts', joins: 'grille.eyes', links: true, thick: 0.035 },
    },
    moves: { grille: 'lifts', drum: winds(), chains: 'ties' },
    bars: ['grille'],
    works: opens({ takes: 0.2 }),
  },
  drawbridge: {
    title: 'Drawbridge',
    also: ['bridge', 'moat'],
    recipe: {
      posts: { part: gateway, of: 'stone', high: 4.2, thick: 0.8, over: 0.8 },
      deck: { part: deck, on: 'posts.sill', long: 4.4 },
      chains: { part: rope, on: 'posts.eyes', joins: 'deck.corners', links: true, thick: 0.045 },
    },
    moves: { deck: tips({ from: 1.5, to: 0 }), chains: 'ties' },
    bars: ['deck'],
    stands: { open: 1 },
    works: opens({ takes: 0.2 }),
  },
  swingBridge: {
    title: 'Swing bridge',
    also: ['bridge', 'canal'],
    recipe: { pier: { part: pier }, deck: { part: deck, on: 'pier.pivot', long: 9, back: 5, rails: 1 } },
    moves: { deck: slews(({ open }) => (1 - open) * HALF_TURN) },
    stands: { open: 1 },
    works: opens({ every: 90, stays: 55, takes: 12 }),
  },
  barrier: {
    title: 'Barrier',
    also: ['toll', 'boom'],
    recipe: { post: { part: barrierPost }, boom: { part: boom, on: 'post.pin', wood: 0xd8d2c4, stripes: 0xa33527 } },
    moves: { boom: tips({ to: 1.35 }) },
    bars: ['boom'],
    works: opens({ every: 24, stays: 7, takes: 3 }),
  },
};
/** The leaves of a gate that open to -z, for a kind of one's own: `{ ...GATES.gate, moves: { leaves: OUTWARD } }`. */
export const OUTWARD = swings({ to: -1.48 });
