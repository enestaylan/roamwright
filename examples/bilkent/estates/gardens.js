/**
 * What grows at the feet of the houses: bushes of box, privet and firethorn, roses and oleander before the villas and the rows, a thinner border round the high blocks.
 * @module
 */
import { gardenBorders } from 'roamwright/geometry/plants/garden-borders.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { ESTATE_HOUSES } from './houses.js';
import { PATHS } from './paths.js';
import { BROAD, STREETS, isBuilt, onLots } from './streets.js';

const SMALL = new Set(['row', 'pair', 'redVilla', 'greyVilla', 'yellowVilla', 'creamVilla']),
  NONE = new Set(['arcade', 'link', 'shops']),
  // `every` metres one bush, `share` of them there, `out` from the wall, `size` times the plant's own
  BORDERS = {
    small: { every: 1.5, share: 0.8, out: [1, 3.6], size: [0.55, 1.15], blooms: 0.3 },
    high: { every: 2, share: 0.65, out: [1.3, 4.6], size: [0.6, 1.25], blooms: 0.1 },
  },
  // linear: leaves, and the heads of roses, oleander and hydrangea
  LEAVES = [
    [0.075, 0.125, 0.035],
    [0.1, 0.15, 0.045],
    [0.06, 0.1, 0.042],
    [0.13, 0.155, 0.05],
    [0.085, 0.11, 0.06],
  ],
  HEADS = [
    [0.55, 0.03, 0.04],
    [0.7, 0.66, 0.58],
    [0.68, 0.22, 0.28],
    [0.62, 0.1, 0.16],
    [0.72, 0.5, 0.12],
  ];

const isFree = (x, z) =>
  !isBuilt(x, z) &&
  !onLots(x, z, 0.8) &&
  STREETS.every(({ line, width }) => lineDistance(line, x, z) > width / 2 + BROAD + 1.3) &&
  PATHS.every(({ line, width }) => lineDistance(line, x, z) > width / 2 + 0.7);

/** @returns {{ bushes: number[][], blooms: number[][] }} Each `[x, z, size, turn, r, g, b]`, its colour linear. */
export const estateGardens = () =>
  gardenBorders(ESTATE_HOUSES, {
    seed: 131,
    leaves: LEAVES,
    heads: HEADS,
    isOpen: isFree,
    border: ({ kind }) => (NONE.has(kind) ? null : SMALL.has(kind) ? BORDERS.small : BORDERS.high),
  });
