/**
 * The recipes of the engine's furniture: what people sit on, eat from, sleep in and keep their goods in, each a row of parts.
 *
 * @level whole
 * @module
 */
import { dressed, hewnSeat } from './dressed-parts.js';
import { bedding, bedroll, bedstead, sling } from './bed-parts.js';
import { bookRow } from './book-parts.js';
import { doors, drawers } from './casework-parts.js';
import { heapedCloth } from './cloth-parts.js';
import { FITTED, LAID } from './craft.js';
import { shelfGoods } from './goods-shelves.js';
import { crossedLegs, slungCloth } from './folding-parts.js';
import { armrests, backrest, cushion, legs, trestles } from './furniture-parts.js';
import { heldRail, panelling, shelving } from './shelf-parts.js';
import { boundCloth } from './bound-cloth.js';
import { boardBox, ironBands, lid } from './box-parts.js';
import { plankTop } from './plank-top.js';
import { carryingPoles, underBlanket } from './stretcher-parts.js';
import { ringSeat } from './ring-seat.js';
import { roundFood } from './round-food.js';
import { STREET } from './street-kinds.js';

const BRASS = 0x9b7a3c;

const top = { part: plankTop, on: 'legs.top' };
const seat = { part: plankTop, on: 'legs.top', planks: 1, dished: 0.006, thick: 0.03 };
// The room of a chair whose back leans out behind its seat, or two that stand back to back would lie in each other.
const LEANS = 0.07, // metres
  withBack = ({ wide, deep, high }) => ({ wide, deep: deep + LEANS, high, back: deep / 2 + LEANS });
const chairLegs = { part: legs, leg: 0.042, inset: 0, apron: 0.055, rails: 'box', thick: 0.03 };

/**
 * What people sit on, eat from and keep their goods in.
 * @type {Object<string, { title: string, usual?: object, takesRoom?: Function, recipe: object }>}
 */
export const FURNITURE = {
  table: {
    title: 'Table',
    usual: { wide: 1.4, deep: 0.8, high: 0.76 },
    recipe: { legs: { part: legs, leg: 0.075 }, board: { ...top, ends: true } },
  },
  roundTable: {
    title: 'Round table',
    usual: { wide: 1.1, deep: 1.1, high: 0.76 },
    recipe: { legs: { part: legs, inset: 0.17, rails: 'none', splay: 0.06 }, board: { ...top, round: true } },
  },
  trestleTable: { title: 'Trestle table', usual: { wide: 2.2, deep: 0.8, high: 0.76 }, recipe: { legs: { part: trestles }, board: top } },
  desk: {
    title: 'Desk',
    usual: { wide: 1.3, deep: 0.7, high: 0.76 },
    recipe: {
      legs: { part: legs, shape: 'turned', apron: 0.12 },
      board: { ...top, ends: true },
      drawers: { part: drawers, on: 'board.front', wide: 1, high: 0.1, from: -0.145, across: 2 },
    },
  },
  bench: {
    title: 'Bench',
    usual: { wide: 1.6, deep: 0.3, high: 0.45 },
    recipe: { legs: { part: legs, leg: 0.055, splay: 0.09, apron: 0.05 }, board: { ...top, planks: 1 } },
  },
  stoneBench: {
    title: 'Stone bench',
    usual: { wide: 1.7, deep: 0.42, high: 0.5 },
    recipe: {
      feet: { part: dressed, high: 0.42, many: 2, thick: 0.22 },
      slab: { part: dressed, on: 'feet.top', wide: null, deep: null, high: 0.09, over: 0.04 },
    },
  },
  slattedBench: {
    title: 'Planks on stone feet',
    usual: { wide: 1.85, deep: 0.46, high: 0.41 },
    recipe: {
      feet: { part: dressed, many: 2, thick: 0.18 },
      board: { part: plankTop, on: 'feet.top', rests: true, planks: 5, thick: 0.05 },
    },
  },
  stoneThrone: {
    title: 'Throne cut from the rock',
    recipe: { step: { part: dressed, wide: 3, deep: 2.2, high: 0.35, ease: 0.04 }, seat: { part: hewnSeat, on: 'step.top' } },
  },
  curvedBench: { title: 'Curved bench', recipe: { bench: { part: ringSeat } } },
  settle: {
    title: 'Settle',
    usual: { wide: 1.6, deep: 0.45, high: 0.44 },
    recipe: {
      legs: { ...chairLegs, leg: 0.055 },
      seat: { ...top, thick: 0.03 },
      back: { part: backrest, on: 'seat.back', filled: 'panel', tall: 0.85, post: 0.055 },
      arms: { part: armrests, on: 'seat.top', post: 0.05 },
    },
  },
  stool: {
    title: 'Stool',
    usual: { wide: 0.34, deep: 0.34, high: 0.46 },
    recipe: {
      legs: { part: legs, legs: 3, leg: 0.036, inset: 0.05, splay: 0.17, apron: 0, shape: 'tapered' },
      seat: { ...seat, round: true, thick: 0.04 },
    },
  },
  chair: {
    title: 'Chair',
    usual: { wide: 0.46, deep: 0.44, high: 0.46 },
    takesRoom: withBack,
    recipe: { legs: chairLegs, seat, back: { part: backrest, on: 'seat.back' } },
  },
  elbowChair: {
    title: 'Elbow chair',
    usual: { wide: 0.52, deep: 0.46, high: 0.46 },
    takesRoom: withBack,
    recipe: { legs: chairLegs, seat, back: { part: backrest, on: 'seat.back' }, arms: { part: armrests, on: 'seat.top', post: 0.042 } },
  },
  armchair: {
    title: 'Armchair',
    usual: { wide: 0.62, deep: 0.56, high: 0.45 },
    recipe: {
      legs: { ...chairLegs, leg: 0.05 },
      seat,
      back: { part: backrest, on: 'seat.back', filled: 'panel', tall: 0.66, post: 0.05 },
      arms: { part: armrests, on: 'seat.top', post: 0.05 },
      cushion: { part: cushion, on: 'seat.top', ...FITTED },
      padding: { part: cushion, on: 'back.rest', upright: true, thick: 0.06, ...FITTED },
    },
  },
  foldingStool: {
    title: 'Folding stool',
    usual: { wide: 0.46, deep: 0.42, high: 0.42 },
    recipe: { legs: { part: crossedLegs }, seat: { part: slungCloth, on: 'legs.seat', ...FITTED } },
  },
  foldingChair: {
    title: 'Folding chair',
    usual: { wide: 0.56, deep: 0.48, high: 0.44 },
    recipe: {
      legs: { part: crossedLegs, back: 0.54 },
      seat: { part: slungCloth, on: 'legs.seat', ...FITTED },
      rest: { part: slungCloth, on: 'legs.rest', ...FITTED, sag: 0.022 },
    },
  },
  throne: {
    title: 'Throne',
    usual: { wide: 0.9, deep: 0.72, high: 0.48 },
    recipe: {
      legs: { ...chairLegs, leg: 0.09, apron: 0.12 },
      seat: { ...top, thick: 0.04 },
      back: { part: backrest, on: 'seat.back', filled: 'panel', tall: 1.35, post: 0.09, lean: 0.06 },
      arms: { part: armrests, on: 'seat.top', post: 0.085, rise: 0.27 },
      cushion: { part: cushion, on: 'seat.top', ...FITTED, thick: 0.09 },
      padding: { part: cushion, on: 'back.rest', upright: true, thick: 0.06, wide: null, deep: 1.05 },
      finials: { part: roundFood, on: 'arms.ends', wide: 0.1, high: 0.1, hollow: 0, stalk: false, blush: 1, color: BRASS },
    },
  },
  shelves: { title: 'Shelves', usual: { wide: 1.2, deep: 0.3, high: 1.8 }, recipe: { case: { part: shelving } } },
  openShelves: {
    title: 'Open shelves',
    usual: { wide: 1.2, deep: 0.3, high: 1.8 },
    recipe: { case: { part: shelving, back: false, topped: false } },
  },
  // hung on a wall, its foot at the joint: nobody walks into it
  wallShelves: {
    title: 'Shelves hung on a wall',
    bars: false,
    usual: { wide: 1.4, deep: 0.26, high: 0.75 },
    recipe: { case: { part: shelving, shelves: 2, back: false, topped: false } },
  },
  // the same with rows of what is sold or drunk there: `goods` and `colors` as `shelfGoods` takes them
  goodsShelves: {
    title: 'Shelves of goods hung on a wall',
    bars: false,
    usual: { wide: 1.8, deep: 0.26, high: 0.9 },
    recipe: {
      case: { part: shelving, shelves: 3, back: false, topped: false },
      goods: { part: shelfGoods, on: 'case.boards', ...FITTED, high: null },
    },
  },
  bookcase: {
    takesRoom: ({ wide, deep, high, case: frame = {} }) => {
      const lip = frame.cornice ?? 0.03,
        body = frame.deep ?? deep;
      return { wide: (frame.wide ?? wide) + 2 * lip, deep: body + lip, high: frame.high ?? high, back: body / 2 };
    },
    title: 'Bookcase',
    usual: { wide: 1.3, deep: 0.32, high: 2.1 },
    recipe: {
      case: { part: shelving, shelves: 5, plinth: 0.12, cornice: 0.03 },
      books: { part: bookRow, on: 'case.boards', ...FITTED, high: null },
    },
  },
  cupboard: {
    takesRoom: ({ wide, deep, high, case: frame = {} }) => {
      const lip = frame.cornice ?? 0.04,
        body = frame.deep ?? deep;
      return { wide: (frame.wide ?? wide) + 2 * lip, deep: body + lip, high: frame.high ?? high, back: body / 2 };
    },
    title: 'Cupboard',
    usual: { wide: 1.1, deep: 0.45, high: 1.7 },
    recipe: {
      case: { part: shelving, shelves: 3, plinth: 0.1, cornice: 0.04 },
      doors: { part: doors, on: 'case.front', high: null, from: 0.1 },
    },
  },
  counter: {
    title: 'Counter',
    usual: { wide: 3, deep: 0.66, high: 1.05 },
    recipe: {
      case: { part: shelving, shelves: 2, plinth: 0.1, cornice: 0.05, thick: 0.04, back: false },
      front: { part: panelling, on: 'case.front', wide: null, high: null },
      rail: { part: heldRail, on: 'case.front', wide: null, high: 0.17 },
    },
  },
  chestOfDrawers: {
    title: 'Chest of drawers',
    usual: { wide: 1, deep: 0.48, high: 0.95 },
    recipe: {
      case: { part: shelving, shelves: 1, plinth: 0.1, cornice: 0.02 },
      drawers: { part: drawers, on: 'case.front', high: null, from: 0.1, rows: 4 },
    },
  },
  chest: {
    title: 'Chest',
    usual: { wide: 0.95, deep: 0.52, high: 0.46 },
    recipe: { case: { part: boardBox }, lid: { part: lid, on: 'case.hinge', bands: 2 }, bands: { part: ironBands, on: 'case.foot' } },
  },
  openChest: {
    title: 'Open chest',
    usual: { wide: 1.08, deep: 0.58, high: 0.5 },
    recipe: {
      case: { part: boardBox },
      lid: { part: lid, on: 'case.hinge', open: 1.9, bands: 2 },
      bands: { part: ironBands, on: 'case.foot' },
      packed: { part: heapedCloth, on: 'case.inside', ...FITTED, high: null, full: 7, clothes: [0x7c7058, 0x5a3f33, 0x8d8876] },
    },
  },
  coffer: STREET.coffer,
  crate: STREET.crate,
  bed: { title: 'Bed', recipe: { stead: { part: bedstead }, bedding: { part: bedding, on: 'stead.beds', ...LAID } } },
  pallet: { title: 'Pallet on the floor', usual: { wide: 0.9, long: 2 }, recipe: { bedding: { part: bedding, thick: 0.14 } } },
  bunk: {
    title: 'Bunk',
    usual: { wide: 0.78, long: 1.92, high: 0.5, tiers: 2 },
    recipe: {
      stead: { part: bedstead, headboard: 0.24, footboard: 0.14 },
      bedding: { part: bedding, on: 'stead.beds', ...LAID, thick: 0.09 },
    },
  },
  cot: {
    title: 'Cot',
    usual: { wide: 0.86, long: 1.96, high: 0.5 },
    recipe: {
      stead: { part: bedstead, headboard: 0, footboard: 0, post: 0.05 },
      sling: { part: sling, on: 'stead.beds', ...LAID },
      bedding: { part: bedding, on: 'sling.beds', ...LAID, thick: 0.03 },
    },
  },
  // drawn behind a beast or a person, their shoulders at its narrow end: `poles.rises` is how high those are
  travois: {
    title: 'Travois',
    recipe: {
      poles: {
        part: carryingPoles,
        long: 2.2,
        apart: 0.86,
        thick: 0.05,
        handles: 0.4,
        up: 0.03,
        rises: 0.72,
        narrows: 0.34,
        wood: 0x8a7350,
      },
      load: { part: boundCloth, on: 'poles.slung', shape: 'roll', long: 0.8, wide: 0.46, cloth: 0x5f4632, cord: 0x3b2c1f },
    },
  },
  stretcher: { title: 'Stretcher', recipe: { poles: { part: carryingPoles }, sling: { part: sling, on: 'poles.slung', ...LAID } } },
  bedroll: { title: 'Bedroll', recipe: { roll: { part: bedroll } } },
};
FURNITURE.laidStretcher = {
  title: 'Stretcher with somebody on it',
  recipe: { ...FURNITURE.stretcher.recipe, body: { part: underBlanket, on: 'sling.beds' } },
};
