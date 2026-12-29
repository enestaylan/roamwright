/**
 * The recipes of what a studio, a workshop and an exhibition have: a drafting table, easels, a photographer's backdrop and lamps, a bench with its vice,
 * machines, a kiln, a potter's wheel, plinths, glass cases, screens and framed pictures, models of card.
 *
 * @level whole
 * @module
 */
import { cardModel } from './card-models.js';
import { displayScreen, framedPicture, plinth, spotRail, vitrine } from './exhibit-parts.js';
import { backdropSweep, draftingTable, frameEasel, softLight } from './studio-parts.js';
import { drawnSheet } from './drawn-sheet.js';
import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from './workshop-parts.js';
import { onWall } from './spread.js';

/**
 * The recipes of what a studio, a workshop and an exhibition have, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const STUDIO = {
  draftingTable: { title: 'Drafting table', recipe: { table: { part: draftingTable } } },
  frameEasel: {
    takesRoom: ({ wide = 0.58, deep = 0.6, high = 2 }) => ({ wide: wide + 0.14, deep, high }),
    title: 'Studio easel',
    recipe: { frame: { part: frameEasel } },
  },
  easelWithCanvas: {
    takesRoom: ({ wide = 0.58, deep = 0.6, high = 2 }) => ({ wide: wide + 0.14, deep, high }),
    title: 'Studio easel with a canvas',
    recipe: {
      frame: { part: frameEasel },
      canvas: { part: drawnSheet, on: 'frame.ledge', wide: 0.7, high: 0.88, shows: ['land', 'fields', 'sketch'], curls: 0 },
    },
  },
  backdrop: {
    takesRoom: ({ wide = 2.72, high = 2.8, out = 2.6 }) => ({ wide: wide + 1.06, deep: out + 0.36, high, back: 0.3 }),
    title: 'Photographer’s backdrop',
    bars: false,
    recipe: { sweep: { part: backdropSweep } },
  },
  softLight: {
    takesRoom: ({ wide = 0.8, high = 2 }) => ({ wide: wide + 0.14, deep: 1.08, high: high + 0.4 }),
    title: 'Lamp in a soft box',
    recipe: { lamp: { part: softLight } },
  },
  workBench: { title: 'Workbench', recipe: { bench: { part: workBench } } },
  viceBench: {
    takesRoom: ({ wide = 1.8, deep = 0.75, high = 0.85 }) => ({ wide, deep: deep + 0.06, high, back: deep / 2 }),
    title: 'Workbench with a vice',
    usual: { drawers: 2 },
    recipe: { bench: { part: workBench }, vice: { part: benchVice, on: 'bench.edge', wide: 0.13, metal: 0x2f5573 } },
  },
  columnDrill: {
    takesRoom: ({ high = 1.7 }) => ({ wide: 0.4, deep: 0.66, high, back: 0.29 }),
    title: 'Drill on its column',
    usual: { stands: 'floor' },
    recipe: { drill: { part: columnDrill } },
  },
  bandSaw: {
    takesRoom: ({ throat = 0.42, high = 1.75 }) => ({ wide: throat * 2 + 0.1, deep: 0.5, high }),
    title: 'Band saw',
    recipe: { saw: { part: bandSaw } },
  },
  kiln: {
    takesRoom: ({ wide = 0.95, deep = 0.95, high = 1.7 }) => ({ wide: wide + 0.2, deep: deep + 0.08, high, back: deep / 2 }),
    title: 'Kiln',
    recipe: { kiln: { part: kiln } },
  },
  topKiln: {
    takesRoom: ({ wide = 0.8, deep = 0.8, high = 0.95 }) => ({ wide: wide + 0.2, deep: deep + 0.08, high, back: deep / 2 }),
    title: 'Kiln that opens upwards',
    usual: { wide: 0.8, deep: 0.8, high: 0.95, foot: 0.18 },
    recipe: { kiln: { part: kiln, round: true } },
  },
  throwingWheel: {
    takesRoom: ({ wide = 0.62, deep = 0.72, high = 0.5 }) => ({ wide: wide + 0.22, deep, high }),
    title: 'Potter’s wheel',
    recipe: { wheel: { part: throwingWheel } },
  },
  plinth: { title: 'Plinth', recipe: { block: { part: plinth } } },
  glassCase: {
    title: 'Glass case on its plinth',
    takesRoom: ({ wide = 0.6, deep = 0.6 }) => ({ wide, deep, high: 1.36 }),
    usual: { wide: 0.6 },
    recipe: { block: { part: plinth, high: 0.95 }, glass: { part: vitrine, on: 'block.top', high: 0.4, wide: null, deep: null } },
  },
  cardModel: {
    takesRoom: ({ wide = 0.6, deep = 0.45 }) => ({ wide, deep, high: 0.3 }),
    title: 'Model of a house in card',
    bars: false,
    recipe: { model: { part: cardModel } },
  },
  modelOnPlinth: {
    title: 'Model on a plinth, under glass',
    usual: { wide: 0.75, deep: 0.6 },
    recipe: {
      block: { part: plinth, high: 0.9 },
      model: { part: cardModel, on: 'block.top', wide: 0.68, deep: 0.53 },
      glass: { part: vitrine, on: 'block.top', high: 0.36, wide: null, deep: null },
    },
  },
  showcase: {
    title: 'Tall showcase',
    takesRoom: ({ wide = 0.9, deep = 0.45 }) => ({ wide, deep, high: 2.02 }),
    usual: { wide: 0.9, deep: 0.45 },
    recipe: {
      block: { part: plinth, high: 0.3 },
      glass: { part: vitrine, on: 'block.top', high: 1.7, shelves: 3, edge: 0.02, wide: null, deep: null },
    },
  },
  framedPicture: {
    takesRoom: onWall(0.6, 0.04, 0.8),
    title: 'Framed picture',
    hangs: true,
    bars: false,
    recipe: { picture: { part: framedPicture } },
  },
  studyPoster: {
    takesRoom: onWall(0.9, 0.02, 1.2),
    title: 'Poster of a study',
    hangs: true,
    bars: false,
    // on thin board, filled to the edge, in the dark inks such sheets are printed in; `titles` are its own
    recipe: {
      picture: {
        part: framedPicture,
        shows: 'study',
        wide: 0.9,
        high: 1.2,
        broad: 0.012,
        thick: 0.02,
        mount: 0,
        frame: 0x9a9da0,
        inks: [0x23262b, 0x7a2a26, 0x24507a, 0xb8842c, 0xd9dee2],
      },
    },
  },
  displayScreen: {
    takesRoom: ({ wide = 1.2, leaves = 3, high = 2.1 }) => ({ wide: wide * leaves, deep: 0.98, high }),
    title: 'Screens to hang things on',
    recipe: { screen: { part: displayScreen } },
  },
  hungScreen: {
    title: 'Screens hung with pictures',
    takesRoom: ({ wide = 1.2, leaves = 3, high = 2.1 }) => ({ wide: wide * leaves, deep: 0.98, high }),
    recipe: {
      screen: { part: displayScreen },
      before: { part: framedPicture, on: 'screen.faces', wide: 0.75, high: 0.95 },
      behind: { part: framedPicture, on: 'screen.backs', wide: 0.6, high: 0.8 },
    },
  },
  spotRail: {
    takesRoom: ({ wide = 3, high = 0.2 }) => ({ wide, deep: 0.26, high }),
    title: 'Rail of lamps',
    hangs: true,
    bars: false,
    recipe: { rail: { part: spotRail } },
  },
};
