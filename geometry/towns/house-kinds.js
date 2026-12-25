/**
 * Houses as recipes: the house kit's own that are made of parts, to change one part of or to begin a kind of your own from, and how a recipe
 * meets the place a house stands in. A kind with a recipe is one of the kit's houses in all things: built near and in the middle distance,
 * drawn as a few blocks far away, solid as wide as its walls are.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { HOUSES, buildHouse } from 'roamwright/geometry/towns/house-kinds.js';
 * import { coneRoof } from 'roamwright/geometry/towns/house-parts.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('house', 'witchTower', { title: 'Witch tower', recipe: { ...HOUSES.tower.recipe, roof: { part: coneRoof, on: 'head.top', rise: 9 } } });
 * const houses = createHouseKit({ shapes: createUnitShapes() }); // in a street: { form: 'witchTower', x: 10, z: 4, w: 6, d: 6, h: 9, seed: 3 }
 * buildHouse(houses.site(houses.kitNew(), { seed: 3 }), HOUSES.gable.recipe, { w: 8, d: 6, h: 5, rise: 3, seed: 3 }); // or with no kind at all
 * ```
 *
 * @level whole
 * @need a kind of house of my own, from our walls and roofs
 * @module
 */
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { assemble, definePart } from '../builder/assemble.js';
import { COURTYARD_RECIPE, courtyardWords } from './courtyard-parts.js';
import { roundHouseOpenings } from './drum-openings.js';
import { drumDome, flatRoof } from './roof-parts.js';
import { boxWall, chimney, coneRoof, corbelledHead, cornice, domeRoof, drumWall, gableRoof, hipRoof } from './house-parts.js';

/**
 * What a kind's `moves` are told, each a function by the name of a part (`rendering/towns/house-movers.js` calls it), with its place: how `high` it is, if anything says. It works out from this alone
 * how far its part has turned, in radians about the way out of its joint, and keeps nothing, so that a scene can be wound back.
 *
 * @typedef {object} Air
 * @property {number} time Seconds.
 * @property {number} wind Metres a second, now.
 * @property {number} gust 0 to 1.
 * @property {number} run Metres of wind that have gone by. What the wind turns follows this and not `wind * time`, which would leap with each gust.
 * @property {number} water Metres of water that have gone by, for what a stream turns.
 * @property {number} phase Radians, this house's own, so that no two turn as one.
 */

const roundWalls = { part: drumWall, plinth: 0.13, foot: 0.6, band: 0.18, bandOut: 0.07, openings: roundHouseOpenings };

/** The kit's houses that are recipes (land-houses.js has more, which a world tells), by the name a spec's `form` has for them; the cone and the dome are the `roundhouse` under each `cap`. */
export const HOUSES = Object.freeze({
  gable: { title: 'House', recipe: { walls: { part: boxWall }, roof: { part: gableRoof, on: 'walls.eaves' } } },
  hip: {
    title: 'Hipped house',
    recipe: {
      walls: { part: boxWall },
      cornice: { part: cornice, on: 'walls.eaves' },
      roof: { part: hipRoof, on: 'cornice.top', board: 0, finial: 0 },
      chimneys: { part: chimney, on: 'roof.stacks' },
    },
  },
  tower: {
    title: 'Tower',
    recipe: {
      walls: { part: boxWall, plain: true, bareSides: 0.15 },
      head: { part: corbelledHead, on: 'walls.eaves' },
      roof: { part: hipRoof, on: 'head.top', over: 0.6 },
    },
  },
  round: {
    title: 'Round tower',
    recipe: { walls: { part: drumWall, stuff: 'stone', cornice: 0.5 }, roof: { part: coneRoof, on: 'walls.eaves' } },
  },
  roundCone: { title: 'Round house', recipe: { walls: roundWalls, roof: { part: coneRoof, on: 'walls.eaves', over: 0.3, finial: 0.8 } } },
  flat: { title: 'Flat-roofed house', recipe: { walls: { part: boxWall }, roof: { part: flatRoof, on: 'walls.eaves' } } },
  dome: { title: 'Domed hall', recipe: { walls: { part: boxWall, plain: true }, dome: { part: drumDome, on: 'walls.eaves' } } },
  roundDome: { title: 'Domed round house', recipe: { walls: roundWalls, roof: { part: domeRoof, on: 'walls.eaves' } } },
  // (a kind made from this one keeps its `words` and `oneStream`)
  courtyard: { title: 'Courtyard house', oneStream: true, recipe: COURTYARD_RECIPE, words: courtyardWords },
});

/**
 * What a place says of a house, in the words of its parts. A part's own row goes before them.
 *
 * @param {object} spec The house's spec (`createHouseKit`).
 * @returns {{ ground: object, all: object, parts?: object }} Words for the parts that stand on the ground, for whichever part takes them, and
 * for one part by its name, null to leave it out. A kind's row may have its own in place of this, `words(spec, house, tools)`.
 */
export function placeWords(spec) {
  return {
    ground: { wide: spec.w, deep: spec.d, high: spec.h, storeys: spec.n || undefined },
    all: {
      rise: spec.rise,
      roof: spec.rc,
      wall: spec.col,
      found: spec.found || undefined,
      turn: spec.turn,
      chimney: spec.chim && (spec.chimAt ?? true),
      party: spec.party,
      timber: spec.timber,
      shop: spec.shop,
      center: spec.center,
      doorBay: spec.doorCol,
      arch: spec.arch,
      bay: spec.loadingBay,
      boarded: spec.boarded,
      hollow: spec.hollow,
      balcony: !spec.noBal,
      bare: spec.skip,
      bareSides: spec.sideSkip,
      coarse: spec.lite,
      laidStone: spec.domeStone,
      look: spec.domeLook,
      unfinished: spec.domeUnfinished || undefined,
      room: spec.col2,
    },
  };
}

/**
 * The words of a place over what its kind says for whichever part takes it, where neither the part's row nor the place says otherwise.
 *
 * @param {object} [usual] The kind's: `{ stone: 0xb3a186 }`.
 * @param {{ ground: object, all: object, parts?: object }} words The place's, as `placeWords` gives them.
 * @returns {{ ground: object, all: object, parts?: object }}
 */
export function overUsual(usual, words) {
  const said = Object.entries(words.all).filter(([, value]) => value !== undefined && value !== null);
  return usual ? { ...words, all: { ...usual, ...Object.fromEntries(said) } } : words;
}

// A recipe with the words of the place in each row that takes them and does not say otherwise.
function placed(recipe, { ground, all }) {
  const rows = {};
  for (const [name, row] of Object.entries(recipe)) {
    if (!row) continue; // a part left out of a recipe that was spread
    const words = row.on ? all : { ...ground, ...all },
      taken = Object.entries(words).filter(([word, value]) => value !== undefined && value !== null && word in row.part.takes);
    rows[name] = { ...Object.fromEntries(taken), ...row };
  }
  return rows;
}

// A row's part with something done round it.
const around = (name, row, build) => ({ ...row, part: definePart(name, row.part.takes, (into, told) => build(row.part, into, told)) });

/**
 * Builds a house from a recipe into its site.
 *
 * @param {object} into The site (`houseSite`).
 * @param {Object<string, { part: Function, on?: string }>} recipe Its parts.
 * @param {object} spec The house's spec; `parts` in it says something of one part by its name.
 * @param {object} [o]
 * @param {number} [o.detail=0] 0 near, 1 in the middle, 2 far.
 * @param {object} [o.usual] What the kind says for whichever part takes it (`overUsual`).
 * @param {object} [o.words] What the place says, where it is not all of the spec (`placeWords`).
 * @param {(name: string, part: Function, into: object, told: object) => object} [o.each] Builds each part in place of itself, and gives back its joints.
 * @returns {object} The joints of each part by its name.
 */
export function buildHouse(into, recipe, spec, { detail = 0, usual, words = overUsual(usual, placeWords(spec)), each = null } = {}) {
  let rows = placed(recipe, words);
  if (each)
    rows = Object.fromEntries(
      Object.entries(rows).map(([name, row]) => [name, around(name, row, (part, ...at) => each(name, part, ...at))]),
    );
  return assemble(into, rows, { seed: spec.seed >>> 0, detail, ...partsTold(rows, words.parts, spec.parts) });
}

// What the place says of each part of a recipe by its name, and over it what the spec does.
function partsTold(rows, ours = {}, theirs = {}) {
  const both = { ...Object.fromEntries(Object.entries(ours).filter(([name]) => name in rows)), ...theirs };
  for (const name in both) if (ours[name] && theirs[name]) both[name] = { ...ours[name], ...theirs[name] };
  return both;
}

/**
 * Checks a kind's row once, when it is first asked for: each part that moves is one of its parts.
 *
 * @param {string} name The kind's.
 * @param {{ recipe: object, moves?: object }} row
 */
export function checkHouse(name, { recipe, moves = {} }) {
  for (const part in moves)
    if (!recipe[part])
      throw new Error(`The house "${name}" has no part "${part}" to move. Did you mean "${nearestWord(part, Object.keys(recipe))}"?`);
}
