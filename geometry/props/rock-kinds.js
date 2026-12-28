/**
 * The recipes of loose rock: a boulder to lean on, a slab, a stone set on its end, rubble, a cairn, a ring of stones, a crag,
 * and a whole rock face.
 *
 * ```js
 * defineKind('thing', 'altarStone', { ...ROCK.slab, title: 'Altar stone', usual: { ...ROCK.slab.usual, high: 0.9 } });
 * ```
 *
 * @level whole
 * @module
 */
import { crag, splitCrag } from './crag-part.js';
import { FITTED } from './craft.js';
import { GROWTH } from './growth-kinds.js';
import { ledgedStone, stone, stones } from './rock-parts.js';
import { spread } from './spread.js';

/** @type {Object<string, { title: string, usual?: object, recipe: object, bars?: boolean }>} Rock as it lies about, and as people have set it up. */
export const ROCK = {
  boulder: { title: 'Boulder', usual: { wide: 1.4 }, recipe: { stone: { part: stone } } },
  rock: { title: 'Broken rock', usual: { wide: 1.1, made: 'broken' }, recipe: { stone: { part: stone } } },
  slab: { title: 'Slab', usual: { wide: 1.6, high: 0.24, deep: 1.1, made: 'slab' }, recipe: { stone: { part: stone } } },
  standingStone: {
    title: 'Standing stone',
    usual: { wide: 0.85, high: 2.3, deep: 0.5, made: 'block' },
    recipe: { stone: { part: stone, lean: 0.04 } },
  },
  ledgedStone: { title: 'Rock carved by the wind', recipe: { stone: { part: ledgedStone } } },
  rubble: {
    title: 'Rubble',
    usual: { wide: 2.2, deep: 1.7, high: 0.6, least: 0.16, most: 0.7, count: 48 },
    recipe: { heap: { part: stones, lay: 'heaped', middle: 0.85 } },
  },
  scree: { title: 'Scree', usual: { wide: 6, deep: 4, most: 0.9, count: 60 }, recipe: { stones: { part: stones } }, bars: false },
  cairn: {
    title: 'Cairn',
    usual: { wide: 1.5, high: 0.95, least: 0.22, most: 0.5, count: 60, made: 'field' },
    recipe: { heap: { part: stones, lay: 'heaped', middle: 0.8 } },
  },
  // a cairn at a fork, with a long stone laid on its top that shows the way: along its own x
  waymark: {
    title: 'Cairn that points the way',
    usual: { wide: 1.75, high: 1, least: 0.18, most: 0.42, count: 110, made: 'field' },
    recipe: {
      heap: { part: stones, lay: 'heaped', middle: 0.8 },
      point: { part: stone, on: 'heap.top', sunk: 0.3, wide: 0.6, high: 0.13, deep: 0.2, made: 'slab', stone: 0xa9a08f },
    },
  },
  stoneRing: {
    title: 'Ring of stones',
    usual: { wide: 1.2, least: 0.2, most: 0.3, count: 11, made: 'field' },
    recipe: { ring: { part: stones, lay: 'ring' } },
    bars: false,
  },
  splitCrag: { title: 'Fissured cliff', recipe: { face: { part: splitCrag } } },
  crag: { title: 'Crag', recipe: { crag: { part: crag } } },
  // a stretch of cliff: the crag, what fell from it before its foot, and a dead tree that holds on at its top
  rockFace: {
    title: 'Rock face',
    usual: { wide: 14, high: 6.5, deep: 7, beds: 9 },
    recipe: {
      crag: { part: crag, step: 0.015 },
      blocks: { part: stones, on: 'crag.front', wide: 9, deep: 3, count: 14, least: 0.4, most: 1.7, made: 'block' },
      scree: { part: stones, on: 'crag.foot', wide: 4, deep: 2.4, count: 14, least: 0.08, most: 0.5 },
      trees: {
        part: spread,
        on: 'crag.top',
        ...FITTED,
        things: [GROWTH.deadTree],
        lay: 'strewn',
        count: 2,
        told: { high: 3, thick: 0.16, sunk: 0.4 },
      },
    },
  },
};
