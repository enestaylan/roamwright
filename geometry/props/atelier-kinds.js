/**
 * The recipes of what schools of art, design and building have in their rooms besides tables and easels: the tools and pots of a drawing studio, a weaver's and
 * a tailor's machines, those of a print shop, casts in plaster, and walls where work is pinned up.
 *
 * @level whole
 * @module
 */
import { armLamp, cuttingSheet, lightTable, paintKit, pencilPot, planChest, toolBoard } from './atelier-parts.js';
import { cardModel } from './card-models.js';
import { plinth } from './exhibit-parts.js';
import { noticeBoard } from './notice-parts.js';
import { plasterCast } from './plaster-parts.js';
import { dryingRack, enlarger, etchingPress, laserCutter, screenTable, widePrinter } from './print-parts.js';
import { draftingTable } from './studio-parts.js';
import { onWall } from './spread.js';
import { clothRolls, tailorsForm, floorLoom, sewingMachine, yarnCones } from './textile-parts.js';

const SHEETS = [[0.594, 0.42], [0.42, 0.594], [0.594, 0.841], [0.42, 0.297], [0.297, 0.42], [0.21, 0.148], [0.148, 0.148]]; // prettier-ignore

/**
 * The recipes of what schools of art, design and building have in their rooms besides tables and easels, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const ATELIER = {
  toolBoard: { title: 'Board of tools', hangs: true, bars: false, takesRoom: onWall(1.6, 0.08, 1), recipe: { board: { part: toolBoard } } },
  pinUpWall: {
    title: 'Wall with work pinned up',
    hangs: true,
    bars: false,
    takesRoom: onWall(2.4, 0.04, 1.4),
    usual: {
      ...{ wide: 2.4, high: 1.4, rim: 0, surface: 0xd5d1c6, full: 0.9, sizes: SHEETS },
      ...{ shows: ['plan', 'plan', 'sketch', 'fields', 'land', 'poster', 'words'], papers: [0xf5f3ec, 0xf5f3ec, 0xf1ead8, 0xe6e2d6] },
    },
    recipe: { board: { part: noticeBoard } },
  },
  planChest: { title: 'Chest of plan drawers', recipe: { chest: { part: planChest } } },
  cuttingMat: {
    // scraps lie a little past its edge, as they are left; as flat as the papers about it
    takesRoom: ({ wide = 0.6, deep = 0.45 }) => ({ wide: wide * 1.15 + 0.08, deep: deep * 1.15 + 0.08, high: 0 }),
    title: 'Cutting mat',
    bars: false,
    recipe: { mat: { part: cuttingSheet } },
  },
  pencilPot: { title: 'Pot of pencils', bars: false, recipe: { pot: { part: pencilPot } } },
  brushPot: { title: 'Pot of brushes', bars: false, usual: { holds: 'brushes', count: 9, radius: 0.05, high: 0.12, pot: 0xc9ccd0 }, recipe: { pot: { part: pencilPot } } }, // prettier-ignore
  clayTools: {
    title: 'Pot of modelling tools',
    bars: false,
    usual: { holds: 'tools', pot: 0xa9643f },
    recipe: { pot: { part: pencilPot } },
  },
  paintKit: {
    // its tubes and its rag lie about the palette; flat, as papers are
    takesRoom: ({ wide = 0.4, deep = 0.3 }) => ({ wide: wide + 0.28, deep: deep + 0.36, high: 0 }),
    title: 'Palette and tubes',
    bars: false,
    recipe: { kit: { part: paintKit } },
  },
  lightTable: { title: 'Light table', recipe: { table: { part: lightTable } } },
  armLamp: {
    // its arms reach over a desk from a foot far narrower (as armLamp hangs its head: at 0.72 of its reach, in a shade 0.15 across)
    takesRoom: ({ reach = 0.42, high = 0.46 }) => ({ wide: 2 * (reach * 0.72 + 0.075), deep: 0.16, high }),
    title: 'Lamp on sprung arms',
    bars: false,
    recipe: { lamp: { part: armLamp } },
  },
  drawingPlace: {
    title: 'Drafting table with its lamp',
    // (with what its lamp reaches past the board: a hand's breadth at one side, less behind it)
    takesRoom: ({ wide = 1.2, deep = 0.8, high = 0.86 }) => ({ wide: wide + 0.16, deep: deep + 0.08, high: high + 0.55 }),
    recipe: { table: { part: draftingTable }, lamp: { part: armLamp, on: 'table.corner', reach: 0.5, high: 0.42 } },
  },
  floorLoom: { title: 'Floor loom', recipe: { loom: { part: floorLoom } } },
  tailorsForm: { title: "Tailor's form", takesRoom: () => ({ wide: 0.5, deep: 0.5, high: 1.8 }), recipe: { form: { part: tailorsForm } } },
  drapedForm: {
    title: 'Dress form with a first fitting',
    takesRoom: () => ({ wide: 0.75, deep: 0.65, high: 1.8 }),
    usual: { draped: 0xe9e3d3, long: 0.55 },
    recipe: { form: { part: tailorsForm } },
  },
  sewingMachine: {
    // its wheel stands out behind the arm
    takesRoom: ({ wide = 0.42 }) => ({ wide: wide + 0.16, deep: wide, high: wide * 0.72 }),
    title: 'Sewing machine',
    recipe: { machine: { part: sewingMachine } },
  },
  clothRolls: { title: 'Rolls of cloth', recipe: { rolls: { part: clothRolls } } },
  yarnCones: { title: 'Cones of yarn', bars: false, recipe: { cones: { part: yarnCones } } },
  etchingPress: {
    title: 'Etching press',
    // (its bed stands out further as it is run through)
    takesRoom: ({ wide = 0.75, bed = 1.45, high = 1.3 }) => ({ wide: wide + 0.65, deep: bed * 1.28 + 0.12, high: high + 0.05 }),
    recipe: { press: { part: etchingPress } },
  },
  screenTable: { title: 'Screen printing table', recipe: { table: { part: screenTable } } },
  dryingRack: {
    takesRoom: ({ wide = 0.95, deep = 0.68, high = 1.5 }) => ({ wide, deep: deep + 0.1, high }), // its trays stand a little out of its frame
    title: 'Drying rack',
    recipe: { rack: { part: dryingRack } },
  },
  widePrinter: {
    title: 'Wide printer',
    takesRoom: ({ wide = 1.35, high = 1.05 }) => ({ wide, deep: 1.05, high }), // its basket takes the sheet that has come out
    recipe: { printer: { part: widePrinter } },
  },
  laserCutter: { title: 'Laser cutter', recipe: { cutter: { part: laserCutter } } },
  enlarger: {
    takesRoom: ({ wide = 0.46, high = 0.95 }) => ({ wide, deep: wide + 0.08, high }), // its base is longer than it is broad
    title: 'Enlarger',
    recipe: { enlarger: { part: enlarger } },
  },
  plasterHead: { title: 'Plaster head', recipe: { cast: { part: plasterCast } } },
  plasterHand: { title: 'Plaster hand', recipe: { cast: { part: plasterCast, shows: 'hand' } } },
  plasterSolids: { title: 'Plaster solids to draw', bars: false, recipe: { cast: { part: plasterCast, shows: 'solids' } } },
  castOnPlinth: {
    title: 'Plaster cast on a plinth',
    recipe: {
      block: { part: plinth, high: 1.05, wide: 0.36 },
      cast: { part: plasterCast, on: 'block.top', shows: ['head', 'head', 'hand'] },
    },
  },
  modelInMaking: {
    title: 'Model being made',
    bars: false,
    // the mat under it, with its scraps past its edge; low, as what is made at a table is laid beside it, not upon it
    takesRoom: ({ wide = 0.6, deep = 0.45 }) => ({ wide: wide * 1.15 + 0.08, deep: deep * 1.15 + 0.08, high: 0 }),
    recipe: { mat: { part: cuttingSheet }, model: { part: cardModel, on: 'mat.top', wide: 0.42, deep: 0.3 } },
  },
};
