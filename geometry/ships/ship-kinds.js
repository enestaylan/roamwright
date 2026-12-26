/**
 * The kinds of ship and boat, and how one is built. A kind is a recipe of parts (`{ recipe }`: ship-hull.js, ship-decks.js, ship-rig.js, ship-fittings.js and
 * the rest of this folder), or a row of numbers like those of `SHIP_PRESETS`, which are put to the same parts. A world tells its own with `defineKind('ship',
 * ...)`; from then on the kit, the meshes, the moorings and the fleet know it by its name as they know the engine's. How she floats, heels, rolls and is
 * rowed follows from her parts.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boatInside } from 'roamwright/geometry/ships/ship-decks.js';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * const boat = new GeometryBuilder();
 * defineKind('ship', 'ferry', {
 *   recipe: { hull: { part: hull, long: 9, wide: 3, open: true }, inside: { part: boatInside, on: 'hull.deck', thwarts: [2, 0, -2] } },
 * });
 * buildShip(boat, 'ferry');
 * ```
 *
 * @level whole
 * @need a ship or a boat of my own, built from parts
 * @module
 */
import { kindOf, kindsOf } from '../../runtime/kinds/kinds.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { assembleWork } from '../builder/assemble.js';
import { SHIP_PRESETS } from './ship-presets.js';
import { hull } from './ship-hull.js';
import { numbersOf, shipRecipe } from './ship-recipe.js';

/**
 * A ship as whoever builds, moors or sails one takes her: the name of a kind; `{ kind: name, ...changes }`, that kind with other words beside it; or a row.
 * What is said of a row beside her parts is how she is worked now: `brace` (the radians her yards are braced round, `braceFor`), `lateenYard`
 * ('hoisted', 'stowed' or 'apart'), `rags` (her sails rotted on their yards), `underway` (she sails, in a moored fleet); and `tones`, `{ wood, boards,
 * canvas }`, her own shades of what her hull is told (`oneOf`, ship-kit.js).
 * @typedef {string | { kind: string } | object} Ship
 */

/**
 * The row of a ship.
 *
 * @param {Ship} ship Her name, her name and what is changed, or her row, which is handed back as it is.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} `{ recipe }` or a row of numbers, with how she is worked beside it.
 */
export function shipKind(ship, list) {
  if (typeof ship === 'string') return kindOf('ship', ship, { builtIn: SHIP_PRESETS, list });
  if (!ship.kind) return ship;
  const { kind, ...changes } = ship;
  return { ...shipKind(kind, list), ...changes };
}

/**
 * Every kind of ship by name, the engine's and the world's own.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {Object<string, object>} The row of each, as `shipKind` gives it.
 */
export const shipKinds = list => kindsOf('ship', { builtIn: SHIP_PRESETS, list });

/**
 * The numbers of a ship, which say how she floats and is rowed, and where her masts and hatch are: a row like those of `SHIP_PRESETS`, whichever way she
 * is told. Half measures (`L`, `beam`) and stations with the bow to -z.
 *
 * @param {Ship} ship Which.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} Her numbers, for `shipLines`, `hullDimensions` (motion/ships/hull-hydrostatics.js) and `oarPorts`.
 */
export const shipNumbers = (ship, list) => numbersOf(shipKind(ship, list));

/**
 * Whether a ship can be sent to a worker: by her name, with whatever is said beside it, or as a row of numbers. A recipe holds functions and cannot be.
 *
 * @param {Ship} ship Which.
 * @returns {boolean} Whether.
 */
export const canBeSent = ship => !ship.recipe;

const WORKED = ['brace', 'lateenYard', 'rags'],
  RECIPES = new WeakMap(); // the recipe of each row of numbers: a fleet's one kind is built many times

function recipeOf(row) {
  if (row.recipe) return row.recipe;
  if (!RECIPES.has(row)) RECIPES.set(row, shipRecipe(row));
  return RECIPES.get(row);
}

/**
 * Builds a ship, floating with her middle over the origin and her waterline on y = 0, her bow to +z.
 *
 * @param {object} into One builder for all of her, a house kit of builders (`timber`, `trim`, `cloth`, `glass`), or a ship's own set (`shipBuilders`, ship-vessel.js).
 * @param {Ship} ship Which.
 * @param {object} [options] As `assemble` takes them: `seed`, `detail`, a part by its name; and of the whole ship `furled` (her sails gathered up), `berth` (the side
 *   she lies against a quay, where her fenders hang: 1 starboard, -1 port, 2 either, 0 none), `riding` (false for no riding light), `moving` (her oars left
 *   out, to pull), `flagColour`, `lanternColour`, `hash`. What a part's row says for itself stands against these.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {Object<string, Object<string, import('../builder/assemble.js').Joint>>} The joints of each part.
 */
export const buildShip = (into, ship, options, list) => atOnce(buildShipWork(into, ship, options, list));

const OFFERED = ['furled', 'berth', 'riding', 'moving', 'flagColour', 'lanternColour', 'hash', ...WORKED];

/**
 * The same in steps (runtime/frames/in-steps.js), for a page that must not be held.
 *
 * @param {object} into As `buildShip` takes it.
 * @param {Ship} ship Which.
 * @param {object} [options] As `buildShip` takes them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {Generator<void, object>} The work; it returns the joints of each part.
 */
export function* buildShipWork(into, ship, options = {}, list) {
  const row = shipKind(ship, list),
    offered = {},
    told = {};
  for (const word of WORKED) if (row[word] !== undefined) offered[word] = row[word];
  if (row.tones && row.recipe) for (const [name, { part }] of Object.entries(row.recipe)) if (part === hull) told[name] = row.tones;
  for (const [word, value] of Object.entries(options)) (OFFERED.includes(word) ? offered : told)[word] = value;
  return yield* assembleWork(row.recipe ? withTimber(into) : into, recipeOf(row), told, offered);
}

// A ship's own set of builders, for the parts of a recipe that are no ship's and write into one builder or a house kit's: a barrel on her deck, a lamp.
function withTimber(into) {
  if (!into.hull) return into;
  const { deck, iron, rig } = into,
    named = { timber: deck, wood: deck, trim: iron, cloth: rig, ...into };
  return new Proxy(named, {
    get(set, word) {
      if (word in set) return set[word];
      const own = deck[word];
      return typeof own === 'function' ? own.bind(deck) : own;
    },
    set(set, word, value) {
      deck[word] = value;
      return true;
    },
  });
}
