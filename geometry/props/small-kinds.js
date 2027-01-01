/**
 * The recipes of the small things that lie about: books, food, cloth, sacks, a box of fruit, a game, each a row of parts.
 *
 * @level whole
 * @module
 */
import { spreadMap } from './map-parts.js';
import { fireIrons, leaningLadder, lectern, proppedPlate, standingGlobe, tallySlate, wallPanel } from './chamber-parts.js';
import { book, bookRow, openBook, papers, scroll } from './book-parts.js';
import { chart } from './chart-part.js';
import { boot } from './boot-part.js';
import { heapedCloth, rug, tableCloth } from './cloth-parts.js';
import { sack } from './sacking.js';
import { marchPack } from './pack-parts.js';
import { openSatchel } from './satchel-part.js';
import { waterskin } from './waterskin-part.js';
import { FITTED } from './craft.js';
import { card, cardSpill, counters, pitBoard } from './game-parts.js';
import { flake } from './flake-part.js';
import { looseIrons } from './irons-part.js';
import { fish, roastFowl, slicedMeat } from './meal-parts.js';
import { pairOfScales } from './scales-part.js';
import { easel, paintedBoard } from './easel-parts.js';
import { barbedSpine } from './skeleton-parts.js';
import { candle, cheese, firewood, loaf } from './small-parts.js';
import { clayTablet, rodBundle } from './writing-parts.js';
import { spread } from './spread.js';
import { boundCloth } from './bound-cloth.js';
import { sprig } from './sprig-part.js';
import { torc } from './torc-part.js';
import { CANDLE_FLAME, VESSELS } from './vessel-kinds.js';
import { roundFood } from './round-food.js';
import { clothDoll, ragBeast } from './toy-parts.js';
import { woundBand } from './worn-parts.js';
import { STREET } from './street-kinds.js';

/**
 * What lies about on a table or a shelf.
 * @type {Object<string, { title: string, usual?: object, recipe: object }>}
 */
export const SMALL = {
  book: { title: 'Book', recipe: { book: { part: book } } },
  openBook: { title: 'Open book', recipe: { book: { part: openBook } } },
  books: { title: 'Row of books', usual: { wide: 0.6, deep: 0.24, high: 0.32 }, recipe: { row: { part: bookRow } } },
  scroll: { title: 'Scroll', recipe: { scroll: { part: scroll } } },
  papers: {
    takesRoom: ({ wide = 0.22, long = 0.3, count = 5, strewn = 0.05 }) => ({
      wide: wide + 2 * strewn,
      deep: long + 2 * strewn,
      high: count * 0.0016,
    }),
    title: 'Papers',
    recipe: { papers: { part: papers } },
  },
  chart: { title: 'Sea chart', recipe: { chart: { part: chart } } },
  mapSheet: { title: 'Map spread out', recipe: { map: { part: spreadMap } } },
  clayTablet: { title: 'Clay tablet', recipe: { tablet: { part: clayTablet } } },
  scribers: { title: 'Bundle of scribers', recipe: { bundle: { part: rodBundle } } },
  ladder: { title: 'Ladder that leans', bars: false, recipe: { ladder: { part: leaningLadder } } },
  globe: { title: 'Globe in its ring', recipe: { globe: { part: standingGlobe } } },
  lectern: { title: 'Lectern', recipe: { desk: { part: lectern } } },
  wallPanel: { title: 'Panelled wall', bars: false, recipe: { panel: { part: wallPanel } } },
  slate: { title: 'Slate of tallies', bars: false, recipe: { slate: { part: tallySlate } } },
  fireIrons: { title: 'Poker and tongs', bars: false, recipe: { irons: { part: fireIrons } } },
  proppedPlate: { title: 'Plate on its edge', recipe: { plate: { part: proppedPlate } } },
  easel: {
    title: 'Easel with a painting',
    recipe: { easel: { part: easel }, board: { part: paintedBoard, on: 'easel.ledge' } },
  },
  firewood: { title: 'Firewood', recipe: { logs: { part: firewood } } },
  candle: { title: 'Candle', flame: CANDLE_FLAME, recipe: { candle: { part: candle } } },
  dishCandle: {
    title: 'Candle on a dish',
    flame: CANDLE_FLAME,
    recipe: {
      ...VESSELS.plate.recipe,
      body: { ...VESSELS.plate.recipe.body, wide: 0.11, high: 0.014, detail: 1 },
      candle: { part: candle, on: 'body.inside' },
    },
  },
  loaf: { title: 'Loaf', recipe: { loaf: { part: loaf } } },
  cheese: { title: 'Cheese', recipe: { cheese: { part: cheese } } },
  fish: { title: 'Fish', recipe: { fish: { part: fish } } },
  roastFowl: { title: 'Roast fowl', recipe: { fowl: { part: roastFowl } } },
  slicedMeat: { title: 'Sliced meat', recipe: { slices: { part: slicedMeat } } },
  flake: { title: 'Flake of flint', recipe: { flake: { part: flake } }, bars: false },
  fishSpine: { title: 'Fish spine', recipe: { spine: { part: barbedSpine } } },
  satchel: { title: 'Open satchel', recipe: { bag: { part: openSatchel } } },
  waterskin: { title: 'Waterskin', recipe: { skin: { part: waterskin } } },
  pack: { title: 'Pack', recipe: { pack: { part: marchPack } } },
  marchingPack: {
    title: 'Marching pack',
    recipe: {
      pack: { part: marchPack },
      bedroll: { part: boundCloth, on: 'pack.top', shape: 'roll', long: 0.5, wide: 0.17, cloth: 0x57503f, cord: 0x33271c },
    },
  },
  strap: {
    title: 'Strap round a limb',
    usual: { wide: 0.1, deep: 0.1, broad: 0.024, tilt: 0, tail: 0.03, cloth: 0x2a2019 },
    recipe: { band: { part: woundBand } },
  },
  sprig: { title: 'Sprig', recipe: { sprig: { part: sprig } } },
  torc: { title: 'Torc', recipe: { ring: { part: torc } } },
  scales: { title: 'Pair of scales', recipe: { scales: { part: pairOfScales } } },
  card: { title: 'Card', recipe: { card: { part: card } } },
  cardSpill: { title: 'Spilled cards', recipe: { cards: { part: cardSpill } } },
  boot: { title: 'Boot', recipe: { boot: { part: boot } } },
  irons: { title: 'Cast-off irons', recipe: { irons: { part: looseIrons } } },
  doll: { title: 'Doll', recipe: { doll: { part: clothDoll } } },
  ragBeast: { title: 'Beast of rags', recipe: { beast: { part: ragBeast } } },
  apple: STREET.apple,
  onion: { title: 'Onion', usual: { wide: 0.07, high: 0.07, color: 0xa87a3c }, recipe: { fruit: { part: roundFood, hollow: 0 } } },
  roll: {
    title: 'Bread roll',
    usual: { wide: 0.1, high: 0.055, color: 0x9a662e },
    recipe: { fruit: { part: roundFood, hollow: 0, stalk: false, blush: 1.2 } },
  },
};
SMALL.fruitBowl = {
  title: 'Bowl of fruit',
  usual: { wide: 0.26, high: 0.085 },
  recipe: {
    ...VESSELS.bowl.recipe,
    fruit: { part: spread, on: 'body.inside', ...FITTED, things: [SMALL.apple], lay: 'heaped', count: 6 },
  },
};

SMALL.droppedCloth = { title: 'Dropped cloth', recipe: { heap: { part: heapedCloth } } };
SMALL.rug = {
  takesRoom: ({ wide = 2.2, deep = 1.4, fringe = 0.05, round = false }) => ({
    wide: wide + (round ? 0 : 2.2 * fringe),
    deep,
    high: 0.01,
  }),
  title: 'Rug',
  recipe: { rug: { part: rug } },
};
SMALL.tableCloth = { title: 'Table cloth', usual: { wide: 1.4, deep: 0.8 }, recipe: { cloth: { part: tableCloth, drop: 0 } } };
SMALL.pitBoard = { title: 'Board of cups', recipe: { board: { part: pitBoard } } };
SMALL.counters = { title: 'Counters', recipe: { pile: { part: counters } } };
SMALL.foldedCloth = STREET.foldedCloth;
SMALL.sack = { title: 'Sack', usual: { wide: 0.46, long: 0.72 }, recipe: { sack: { part: sack } } };
SMALL.openSack = { title: 'Open sack', usual: { wide: 0.46, long: 0.5 }, recipe: { sack: { part: sack, open: true } } };
SMALL.lyingSack = STREET.lyingSack;
SMALL.jars = STREET.jars;
SMALL.fruitBox = STREET.fruitBox;
