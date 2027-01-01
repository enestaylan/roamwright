/**
 * The recipes of what a studio, a workshop and an exhibition have: a drafting table, easels, a photographer's backdrop and lamps, a bench with its vice,
 * machines, a kiln, a potter's wheel, plinths, glass cases, screens and framed pictures, models of card.
 *
 * @level whole
 * @module
 */
import { cardModel } from './card-models.js';
import { displayScreen, framedPicture, pictureSpace, plinth, spotRail, vitrine } from './exhibit-parts.js';
import { splayedLegs } from './fire-parts.js';
import { onWall } from './spread.js';
import { backdropSweep, cameraBody, draftingTable, frameEasel, softLight } from './studio-parts.js';
import { drawnSheet } from './drawn-sheet.js';
import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from './workshop-parts.js';

// Warm earths, cool glazes and charcoal. The ground of an unfinished painting is still the paper.
const PAINTS = [
  [0x53433c, 0xa25b38, 0x7b8070, 0xd4ac73],
  [0x393a40, 0x925044, 0x566476, 0xcaa475],
  [0x586171, 0xb38459, 0x394e48, 0xdbc6a2],
  [0x453e41, 0x967565, 0x6f7160, 0xccb08a],
  [0x635249, 0xbe943d, 0x4e6671, 0x84a194],
];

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
      canvas: {
        part: drawnSheet,
        on: 'frame.ledge',
        wide: 0.7,
        high: 0.88,
        shows: ['figure', 'stillLife', 'sketch', 'fields', 'figure', 'stillLife', 'land'],
        inks: PAINTS,
        curls: 0,
      },
    },
  },
  backdrop: {
    takesRoom: ({ wide = 2.72, high = 2.8, out = 2.6 }) => ({ wide: wide + 1.06, deep: out + 0.36, high, back: 0.3 }),
    title: 'Photographer’s backdrop',
    bars: false,
    recipe: { sweep: { part: backdropSweep } },
  },
  studioCamera: {
    title: 'Camera on a tripod',
    usual: { wide: 1, high: 1.38 },
    takesRoom: ({ wide = 1, high = 1.38, bodyWidth = 0.16, length = 0.2 }) => {
      const back = Math.max(wide / 2, bodyWidth * 3.1);
      return {
        wide: Math.max(wide, bodyWidth * 2.7),
        deep: back + Math.max(wide / 2, bodyWidth * 0.62 + length),
        back,
        high: high + bodyWidth * 2.18,
      };
    },
    recipe: {
      legs: { part: splayedLegs, head: 0.1, thick: 0.034, color: 0x25262a },
      camera: { part: cameraBody, on: 'legs.top' },
    },
  },
  softLight: {
    takesRoom: ({ wide = 0.8, high = 2, tall, tube = 0, deep = 0.36, foot = 0.48, aim = -0.4, hung = false }) => {
      const reach = hung ? 0 : foot + 0.01,
        half = ((tall ?? wide) + tube) / 2,
        along = Math.cos(aim),
        across = Math.abs(Math.sin(aim)),
        back = Math.max(reach, 0.23, half * across - deep * along + tube / 2),
        front = Math.max(reach, half * across + deep * along + tube / 2);
      return {
        wide: Math.max(tube ? tube * 1.1 : wide + 0.04, reach * 2),
        deep: back + front,
        back,
        high: high + half * along + deep * across,
      };
    },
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
    takesRoom: pictureSpace,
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
    takesRoom: ({ wide = 3, every = 0.75, drop = 0.05, long = 0.16, thick = 0.075, tilt = 0.7 }) => {
      const pitch = wide / Math.max(1, Math.round(wide / every)),
        forward = long * Math.sin(tilt),
        radius = (thick * Math.cos(tilt)) / 2,
        back = Math.max(0.018, 0.3 * forward + radius),
        high = drop + 0.09 + long * Math.cos(tilt) + (thick * Math.sin(tilt)) / 2;
      return { wide: wide + Math.max(0, thick - pitch), deep: back + Math.max(0.018, forward + radius), high, back };
    },
    title: 'Rail of lamps',
    hangs: true,
    bars: false,
    recipe: { rail: { part: spotRail } },
  },
};
