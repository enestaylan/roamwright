/**
 * The town of today on the hill of Galata: its houses on their own outlines, on the ground both Galatas share. The page and the worker
 * plan it alike.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { planMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
import { SQUARE } from '../galata-ground/map.js';
import { FRONTS, WORN } from './fronts.js';
import { BLOCKS_BELOW, GROVE_GROUND, HEAD_SQUARE, QUAY } from './karakoy.js';
import { quayThings, quayTrees } from './quay.js';
import { players, things, trees } from './square.js';
import { OUTLINES } from './outlines.js';
import { MUSIC_STREET, TRADES } from './words.js';

const SEED = 7;

// What the map does not say of a house: how such houses are here.
const KINDS = [
  { weight: 9, use: 'home', style: { like: 'apartment', ...WORN }, ages: [90, 145], storeys: [4, 6] },
  { weight: 2, use: 'home', style: { like: 'apartment', ...WORN, roof: 'hip', walling: { over: ['none'] }, extras: { balconies: 0.3, awnings: 0.4 } }, ages: [70, 120], storeys: [3, 4] }, // prettier-ignore
  { weight: 1, use: 'home', style: { like: 'infill', ...WORN, neglect: 0.8 }, ages: [5, 30], storeys: [4, 6] },
  { weight: 1, use: 'home', style: { like: 'slab', ...WORN }, ages: [40, 60], storeys: [4, 6] },
];

const told = line => {
  const [storeys, outline] = line.includes('|') ? line.split('|') : [0, line];
  return { outline: readMapLine(outline), ...(Number(storeys) > 1 && { storeys: Number(storeys) }) };
};

/**
 * Plans the houses.
 * @param {{ heightAt: (x: number, z: number) => number, map: { streets: object[] } }} ground - The ground they stand on (`createGalataGround`).
 * @returns {ReturnType<typeof planMappedQuarter>} The quarter, for the view that draws it.
 */
export function planTown({ heightAt, map }) {
  return planMappedQuarter({
    houses: [...FRONTS.map(front => ({ ...front, outline: readMapLine(front.outline) })), ...OUTLINES.map(told)],
    blocks: BLOCKS_BELOW,
    streets: map.streets.map(({ line, width = 5 }) => ({ line, width })),
    squares: [readMapLine(SQUARE), HEAD_SQUARE, QUAY, GROVE_GROUND],
    heightAt,
    seed: SEED,
    defaults: { kinds: KINDS },
    ...{
      things: [...things, ...quayThings],
      trees: [...trees, ...quayTrees],
      lanterns: { every: 16 },
      small: { every: 3.4, others: players },
      underfoot: {},
    },
    trade: {
      ...{ trades: TRADES, places: [] },
      known: map.streets.filter(({ name }) => name === MUSIC_STREET).map(({ line }) => ({ line, goods: 'instruments', reach: 11 })),
    },
  });
}
