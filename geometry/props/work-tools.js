/**
 * The tools of a trade, a smith's, a carpenter's, a digger's and a reaper's, as rows of `TOOLS` (tool-kinds.js): each a recipe of parts and how it is held.
 *
 * @level whole
 * @module
 */
import { smithsTongs } from './held-parts.js';
import { shaftPegs, sweptBlade } from './reaping-parts.js';
import { blade, collar, crossHead, haft, pole } from './tool-parts.js';

const DULL_IRON = { color: 0x7d7a6c, of: 'plate' },
  DULL_STEEL = { color: 0x7f8286, of: 'plate' };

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
  // a digger's: a crosspiece for the upper hand, and a blade of iron with a worn edge
  spade: {
    title: 'Spade',
    recipe: {
      shaft: { part: pole, behind: 0.45, ahead: 0.42, grip: 0.034 },
      crosspiece: {
        part: crossHead,
        on: 'shaft.foot',
        out: -0.09,
        sides: 7,
        rings: [
          [0, 0.012, 0.013, 'wood'],
          [0.09, 0.017, 0.018, 'wood'],
          [0.18, 0.012, 0.013, 'wood'],
        ],
      },
      socket: { part: collar, on: 'shaft.top', long: 0.16, wide: 0.045, high: 0.045 },
      blade: {
        part: blade,
        on: 'shaft.top',
        long: 0.32,
        wide: 0.22,
        steel: 0x6d6a60,
        line: [
          [0.02, 0.012, 0.03],
          [0.045, 0.007, 0.105],
          [0.2, 0.005, 0.11],
          [0.31, 0.003, 0.098, 1.3],
          [0.335, 0.001, 0.06, 1.4],
        ],
      },
    },
    hold: { r: 0.017, reach: 0.75 },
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
  scythe: {
    title: 'Scythe',
    recipe: {
      haft: {
        part: haft,
        seat: 0.02,
        sides: 8,
        wood: 0x6d5439,
        rings: [
          [-0.95, 0.014, 0.014],
          [-0.6, 0.016, 0.016, 1, 0.012],
          [0, 0.0165, 0.0165, 1, 0.03],
          [0.5, 0.0165, 0.0165, 1, 0.012],
          [0.98, 0.016, 0.018, 1, 0],
          [1, 0.012, 0.014, 1, 0],
        ],
      },
      pegs: { part: shaftPegs, wood: 0x5d4630 },
      ring: { part: collar, on: 'haft.top', long: 0.05, steel: DULL_IRON },
      blade: { part: sweptBlade, on: 'haft.top', steel: DULL_IRON },
    },
    hold: { r: 0.017, reach: 1.1, sling: true, up: true, plant: true },
  },
  sickle: {
    title: 'Sickle',
    recipe: {
      haft: { part: pole, behind: 0.07, ahead: 0.09, wood: 0x5d4630 },
      ring: { part: collar, on: 'haft.top', long: 0.02, steel: DULL_IRON },
      blade: { part: sweptBlade, on: 'haft.top', reach: 0.17, deep: 0.034, bows: 1.3, thick: 0.004, turn: Math.PI, steel: DULL_STEEL },
    },
    hold: { r: 0.014, reach: 0.3, stow: 'belt' },
  },
};
