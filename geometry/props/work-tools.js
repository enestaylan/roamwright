/**
 * The tools of a trade, a smith's, a carpenter's and a digger's, as rows of `TOOLS` (tool-kinds.js): each a recipe of parts and how it is held.
 *
 * @level whole
 * @module
 */
import { smithsTongs } from './held-parts.js';
import { crossHead, haft } from './tool-parts.js';

/** The rows, by name. */
export const WORK_TOOLS = {
  mallet: {
    title: 'Mallet',
    recipe: {
      haft: {
        part: haft,
        seat: 0.05,
        rings: [
          [-0.13, 0.01, 0.013],
          [0, 0.017, 0.019],
          [0.34, 0.013, 0.015],
        ],
      },
      head: {
        part: crossHead,
        on: 'haft.top',
        out: -0.08,
        sides: 10,
        rings: [
          [0, 0.043, 0.044, 'wood'],
          [0.012, 0.052, 0.053],
          [0.147, 0.052, 0.053, 'wood'],
          [0.168, 0.044, 0.044],
        ],
      },
    },
    hold: { r: 0.018 },
  },
  // A smith's cross peen: a round striking face, bright from the anvil, on one side, and a wedge on the other.
  hammer: {
    title: 'Hammer',
    recipe: {
      haft: {
        part: haft,
        rings: [
          [-0.1, 0.011, 0.014],
          [0, 0.013, 0.016],
          [0.2, 0.011, 0.012],
          [0.315, 0.012, 0.014],
        ],
      },
      head: {
        part: crossHead,
        on: 'haft.top',
        out: -0.058,
        rings: [
          [0, 0.018, 0.018, 'edge'],
          [0.005, 0.021, 0.021],
          [0.046, 0.02, 0.02],
          [0.07, 0.018, 0.017],
          [0.112, 0.019, 0.005],
          [0.124, 0.017, 0.002, 'edge'],
        ],
      },
    },
    hold: { r: 0.015 },
  },
  // a digger's: a point on one side, a chisel edge on the other
  pickaxe: {
    title: 'Pickaxe',
    recipe: {
      haft: {
        part: haft,
        seat: 0.05,
        rings: [
          [-0.28, 0.015, 0.02],
          [0, 0.016, 0.021],
          [0.55, 0.018, 0.024],
          [0.62, 0.021, 0.03],
        ],
      },
      head: {
        part: crossHead,
        on: 'haft.top',
        out: -0.3,
        rings: [
          [0, 0.003, 0.003, 'edge'],
          [0.1, 0.012, 0.012],
          [0.25, 0.02, 0.021],
          [0.3, 0.03, 0.03],
          [0.35, 0.021, 0.02],
          [0.5, 0.02, 0.011],
          [0.56, 0.026, 0.002, 'edge'],
        ],
      },
    },
    hold: { r: 0.018, stow: 'back', reach: 0.8 },
  },
  tongs: { title: 'Tongs', recipe: { tongs: { part: smithsTongs } }, hold: { r: 0.014 } },
};
