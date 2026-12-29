/**
 * The recipes of what schools of art, design and building have in their rooms besides tables and easels: the tools and pots of a drawing studio, a weaver's and
 * a tailor's machines, those of a print shop, casts in plaster, and walls where work is pinned up.
 *
 * @level whole
 * @module
 */
import { armLamp, cuttingSheet, lightTable, paintKit, pencilPot, planChest, toolBoard } from './atelier-parts.js';
import { scroll } from './book-parts.js';
import { hungCoat } from './coat-parts.js';
import { openSatchel } from './satchel-part.js';
import { cardModel } from './card-models.js';
import { plinth } from './exhibit-parts.js';
import { noticeBoard } from './notice-parts.js';
import { plasterCast } from './plaster-parts.js';
import { dryingRack, enlarger, etchingPress, laserCutter, screenTable, widePrinter } from './print-parts.js';
import { draftingTable } from './studio-parts.js';
import { onWall, spread } from './spread.js';
import { clothRolls, tailorsForm, floorLoom, sewingMachine, yarnCones } from './textile-parts.js';

const SHEETS = [[0.594, 0.42], [0.42, 0.594], [0.594, 0.841], [0.42, 0.297], [0.297, 0.42], [0.21, 0.148], [0.148, 0.148]]; // prettier-ignore

// Restrict the work to the back corner. Leave the front edge to the student's hands.
const STUDIES = [
  { recipe: { model: { part: cardModel, wide: 0.4, deep: 0.28, trees: 0 } } },
  { recipe: { model: { part: cardModel, wide: 0.38, deep: 0.27, shows: 'quarter', trees: 2 } } },
  { recipe: { roll: { part: scroll, long: 0.42, thick: 0.051 } } },
  {
    takesRoom: () => ({ wide: 0.42, deep: 0.31, high: 0.26 }),
    recipe: { bag: { part: openSatchel, wide: 0.285, deep: 0.135, high: 0.24, strap: 0.021, leather: 0x473943 } },
  },
  {
    takesRoom: () => ({ wide: 0.39, deep: 0.3, high: 0.14 }),
    recipe: { jacket: { part: hungCoat, folded: true, broad: 0.33, long: 0.54, deep: 0.11, cloth: [0x3c4048, 0xaba290, 0x413132] } },
  },
];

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
      ...{
        shows: ['plan', 'elevation', 'axonometric', 'sketch', 'fields', 'stillLife', 'poster', 'words'],
        papers: [0xf5f3ec, 0xf5f3ec, 0xf1ead8, 0xe6e2d6],
      },
    },
    recipe: { board: { part: noticeBoard } },
  },
  planChest: { title: 'Chest of plan drawers', recipe: { chest: { part: planChest } } },
  cuttingMat: {
    title: 'Cutting mat',
    bars: false,
    takesRoom: ({ wide = 0.6, deep = 0.45 }) => ({ wide: wide * 1.2, deep: deep * 1.1, high: 0.03 }),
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
    title: 'Palette and tubes',
    bars: false,
    takesRoom: ({ wide = 0.4, deep = 0.3 }) => ({ wide: wide * 1.5, deep: deep * 1.5, high: 0.05, back: deep / 2 }),
    recipe: { kit: { part: paintKit } },
  },
  lightTable: { title: 'Light table', recipe: { table: { part: lightTable } } },
  armLamp: {
    title: 'Lamp on sprung arms',
    bars: false,
    takesRoom: ({ reach = 0.42, high = 0.46 }) => ({ wide: reach * 1.44 + 0.15, deep: 0.15, high }),
    recipe: { lamp: { part: armLamp } },
  },
  drawingPlace: {
    title: 'Drafting table with its lamp',
    takesRoom: ({ wide = 1.2, deep = 0.8, high = 0.86 }) => ({ wide: wide + 0.14, deep: deep + 0.03, high: high + 0.55 }), // its lamp's elbow stands out past the table
    recipe: {
      table: { part: draftingTable, shows: ['plan', 'elevation', 'axonometric'] },
      file: {
        part: planChest,
        on: 'table.under',
        suspended: true,
        drawers: 1,
        tall: 0.075,
        foot: 0,
        open: 0,
        metal: 0x322e30,
        pull: 0x877772,
      },
      work: { part: spread, on: 'table.beside', things: STUDIES, mixed: true, count: 1, turned: 0.18, wide: null, deep: null },
      lamp: { part: armLamp, on: 'table.corner', reach: 0.5, high: 0.42 },
    },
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
    title: 'Sewing machine',
    takesRoom: ({ wide = 0.42 }) => ({ wide: wide * 1.34, deep: wide * 0.48, high: 0.32 }),
    recipe: { machine: { part: sewingMachine } },
  },
  clothRolls: { title: 'Rolls of cloth', recipe: { rolls: { part: clothRolls } } },
  yarnCones: { title: 'Cones of yarn', bars: false, recipe: { cones: { part: yarnCones } } },
  etchingPress: {
    title: 'Etching press',
    takesRoom: ({ wide = 0.75, bed = 1.45, high = 1.3 }) => ({ wide: wide + 0.65, deep: bed * 1.04, high: high + 0.05, back: bed * 0.37 }),
    recipe: { press: { part: etchingPress } },
  },
  screenTable: { title: 'Screen printing table', recipe: { table: { part: screenTable } } },
  dryingRack: {
    title: 'Drying rack',
    takesRoom: ({ wide = 0.95, deep = 0.68, high = 1.5 }) => ({ wide: wide + 0.03, deep: deep + 0.07, high }),
    recipe: { rack: { part: dryingRack } },
  },
  widePrinter: {
    title: 'Wide printer',
    takesRoom: ({ wide = 1.35, high = 1.05 }) => ({ wide, deep: 0.8, high, back: 0.29 }),
    recipe: { printer: { part: widePrinter } },
  },
  laserCutter: { title: 'Laser cutter', recipe: { cutter: { part: laserCutter } } },
  enlarger: {
    title: 'Enlarger',
    takesRoom: ({ wide = 0.46, high = 0.95 }) => ({ wide, deep: wide * 1.15, high }),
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
    takesRoom: () => ({ wide: 0.72, deep: 0.5, high: 0.25 }),
    recipe: { mat: { part: cuttingSheet }, model: { part: cardModel, on: 'mat.top', wide: 0.42, deep: 0.3 } },
  },
};
