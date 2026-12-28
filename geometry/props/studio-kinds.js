/**
 * The recipes of what a studio, a workshop and an exhibition have: a drafting table, easels, a photographer's backdrop and lamps, a bench with its vice,
 * machines, a kiln, a potter's wheel, plinths, glass cases, screens and framed pictures.
 *
 * @level whole
 * @module
 */
import { displayScreen, framedPicture, plinth, spotRail, vitrine } from './exhibit-parts.js';
import { backdropSweep, draftingTable, frameEasel, softLight } from './studio-parts.js';
import { drawnSheet } from './drawn-sheet.js';
import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from './workshop-parts.js';

/** @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>} By name, as `buildThing` takes them. */
export const STUDIO = {
  draftingTable: { title: 'Drafting table', recipe: { table: { part: draftingTable } } },
  frameEasel: { title: 'Studio easel', recipe: { frame: { part: frameEasel } } },
  easelWithCanvas: {
    title: 'Studio easel with a canvas',
    recipe: {
      frame: { part: frameEasel },
      canvas: { part: drawnSheet, on: 'frame.ledge', wide: 0.7, high: 0.88, shows: ['land', 'fields', 'sketch'], curls: 0 },
    },
  },
  backdrop: { title: 'Photographer’s backdrop', bars: false, recipe: { sweep: { part: backdropSweep } } },
  softLight: { title: 'Lamp in a soft box', recipe: { lamp: { part: softLight } } },
  workBench: { title: 'Workbench', recipe: { bench: { part: workBench } } },
  viceBench: {
    title: 'Workbench with a vice',
    usual: { drawers: 2 },
    recipe: { bench: { part: workBench }, vice: { part: benchVice, on: 'bench.edge', wide: 0.13, metal: 0x2f5573 } },
  },
  columnDrill: { title: 'Drill on its column', usual: { stands: 'floor' }, recipe: { drill: { part: columnDrill } } },
  bandSaw: { title: 'Band saw', recipe: { saw: { part: bandSaw } } },
  kiln: { title: 'Kiln', recipe: { kiln: { part: kiln } } },
  topKiln: {
    title: 'Kiln that opens upwards',
    usual: { wide: 0.8, deep: 0.8, high: 0.95, foot: 0.18 },
    recipe: { kiln: { part: kiln, round: true } },
  },
  throwingWheel: { title: 'Potter’s wheel', recipe: { wheel: { part: throwingWheel } } },
  plinth: { title: 'Plinth', recipe: { block: { part: plinth } } },
  glassCase: {
    title: 'Glass case on its plinth',
    usual: { wide: 0.6 },
    recipe: { block: { part: plinth, high: 0.95 }, glass: { part: vitrine, on: 'block.top', high: 0.4, wide: null, deep: null } },
  },
  showcase: {
    title: 'Tall showcase',
    usual: { wide: 0.9, deep: 0.45 },
    recipe: {
      block: { part: plinth, high: 0.3 },
      glass: { part: vitrine, on: 'block.top', high: 1.7, shelves: 3, edge: 0.02, wide: null, deep: null },
    },
  },
  framedPicture: { title: 'Framed picture', hangs: true, bars: false, recipe: { picture: { part: framedPicture } } },
  displayScreen: { title: 'Screens to hang things on', recipe: { screen: { part: displayScreen } } },
  spotRail: { title: 'Rail of lamps', hangs: true, bars: false, recipe: { rail: { part: spotRail } } },
};
