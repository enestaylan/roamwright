/**
 * Parts, and wholes put together from them. A part is a plain function that writes its shape into a builder at the place it is told, and
 * gives back its joints: the places where other parts stand on it. A recipe is a table of parts by name, each with the joint it stands on,
 * and `assemble` builds a whole from one. Both run in a worker as on the page, and nothing of them is alive in a frame.
 *
 * Metres and radians, Y up. A part goes out from its joint along +z, as a blade points and a figure faces.
 *
 * ```js
 * const knob = definePart('knob', { size: [0.05, 0.01, 1, 'm'], wood: [0x6b5236] }, (into, { at, size, wood }) => {
 *   into.M = at;
 *   into.box(0, 0, size / 2, size, size, size, new THREE.Color(wood).toArray());
 *   into.M = null;
 *   return { top: jointAt({ at }, size, size, size) };
 * });
 * const into = new GeometryBuilder();
 * assemble(into, { foot: { part: knob, size: 0.2 }, knob: { part: knob, on: 'foot.top' } }, { wood: 0x3f6fae });
 * ```
 *
 * @level part
 * @need a part of my own, and a whole put together from parts
 * @module
 */
import { Matrix4 } from 'three';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { seedOfText } from '../../math/numbers/random.js';
import { atOnce, isWork } from '../../runtime/frames/in-steps.js';
import { layFrame } from './builder-frame.js';

// What every part is told beside its own parameters: the frame it stands in, the bone it follows, how finely it is made (0 near, 1 in the
// middle, 2 far), its chance, the joint it stands on, and a second one, of another part, that it runs to.
const PLACING = Object.freeze({ at: [null], bone: [0], detail: [0, 0, 2], seed: [1], fits: [null], joins: [null] });

function refuse(what, word, words) {
  throw new Error(`${what} has no "${word}". Did you mean "${nearestWord(word, words)}"? It takes ${words.join(', ')}.`);
}

// What a part is told, with its defaults where nothing was said. What is not its own, or out of its range, is refused.
function filled(name, takes, options) {
  const told = {};
  for (const key in PLACING) told[key] = PLACING[key][0];
  for (const key in takes) told[key] = takes[key][0];
  for (const key in options) {
    const value = options[key],
      [, least, most, unit = ''] = takes[key] ?? PLACING[key] ?? refuse(name, key, Object.keys(takes));
    if (value === undefined || value === null) continue;
    if (least !== undefined && !(value >= least && value <= most))
      throw new RangeError(`${name}: ${key} is ${value}, and may be ${least} to ${most} ${unit}`.trimEnd());
    told[key] = value;
  }
  return told;
}

/**
 * Where another part stands: a frame, how big what fits there is, and what moves it.
 *
 * @typedef {object} Joint
 * @property {Matrix4} at Its frame, in the builder's space.
 * @property {number} [wide] Metres across (x).
 * @property {number} [deep] Metres (y).
 * @property {number} [bone] The bone it follows.
 */

/**
 * Makes a part, the one way each is written.
 *
 * @param {string} name What it calls itself when it is told something wrong.
 * @param {Object<string, Array>} takes Its parameters by name: `[default]`, or `[default, least, most, unit]` for a number; a
 *   default of null is one the part works out from the rest.
 * @param {(into: object, told: object) => Object<string, Joint | Joint[]>} make Writes it into the builder and gives back its joints. It is
 *   told every parameter, and `at`, `bone`, `detail`, `seed`, `fits`, the joint it stands on, and `joins`, a second joint for what runs from
 *   one part to another. A large part may be a generator that yields now and then, so that a page can draw between its steps ({@link assembleWork}).
 * @returns {Function} `(into, options) => joints`. Its parameters can be read from its `takes`.
 */
export function definePart(name, takes, make) {
  const part = (into, options) => {
    const made = make(into, filled(name, takes, options));
    return isWork(made) ? atOnce(made) : made;
  };
  part.work = (into, options) => make(into, filled(name, takes, options));
  part.takes = takes;
  part.check = options => void filled(name, takes, options);
  return part;
}

/**
 * A joint on a part, for another to stand on.
 *
 * @param {object} own What the part was told: `at`, the frame it stands in (the builder's own if none), and `bone`, what moves it.
 * @param {number} z Metres along the part.
 * @param {number} [wide] Metres across there (x).
 * @param {number} [deep] Metres there (y).
 * @param {Matrix4} [turn] The way out of the joint, where it is not the part's own.
 * @returns {Joint} The joint.
 */
export function jointAt({ at, bone }, z, wide, deep, turn) {
  const frame = new Matrix4().makeTranslation(0, 0, z);
  if (turn) frame.multiply(turn);
  return { at: at ? at.clone().multiply(frame) : frame, wide, deep, bone };
}

/**
 * Asks for the joint without which a part has no place, and says so in words where there is none.
 *
 * @param {object | null} fits The joint the part was told that it stands on.
 * @param {string} has What that joint must carry.
 * @param {string} words Which part stands where: "mirrors stand on the \"skin\" of a body".
 * @returns {object} The joint.
 */
export function needed(fits, has, words) {
  if (fits?.[has] === undefined) throw new Error(`${words}: say so with \`on\`, or hand the joint in as \`at\` and \`fits\``);
  return fits;
}

/**
 * Builds in the frame a part was told, on the bone it was told, and leaves the builder as it was.
 *
 * @param {object} into The builder; or a table of them by stuff, a room's or a house kit's, each of which then has the frame laid within its own.
 * @param {{ at?: Matrix4 | null, bone?: number }} own What the part was told.
 * @param {() => void} build Writes into the builder, its joint at the origin.
 */
export function inFrame(into, { at = null, bone = 0 }, build) {
  if (!into.box && !('M' in into)) {
    const takeOff = [...new Set(Object.values(into))].filter(builder => builder?.box).map(builder => layFrame(builder, at));
    build();
    for (const off of takeOff) off();
    return;
  }
  const { M, bone: before } = into;
  into.M = at;
  into.bone = bone;
  build();
  into.M = M;
  into.bone = before;
}

// A part's name with words in braces, or `null`, is said of that part. With a plain value it is a word like any other: a boulder is one `stone`,
// and `stone: 0x7c776d` its colour.
const saysOf = (recipe, key, value) => key in recipe && (value === null || (typeof value === 'object' && !Array.isArray(value)));

// The parts a caller left in, each with its row and what was said of it by its name. A word that none of them takes is refused.
function rowsOf(recipe, options) {
  // another part in the place of one keeps the joint and nothing else: the numbers were the old one's
  const rows = Object.entries(recipe)
      .filter(([name, row]) => row && options[name] !== null)
      .map(([name, row]) => {
        const change = saysOf(recipe, name, options[name]) ? options[name] : undefined;
        return { name, change, row: change?.part && change.part !== row.part ? { part: change.part, on: row.on } : row };
      }),
    words = new Set(rows.flatMap(({ row }) => Object.keys(row.part.takes)));
  for (const key in options) {
    if (words.has(key) || key in PLACING || options[key] === undefined || saysOf(recipe, key, options[key])) continue;
    if (key in recipe) throw new Error(`"${key}" is a part of this whole: what is said of it comes in braces, ${key}: { … }`);
    refuse('This whole', key, [...new Set([...Object.keys(recipe), ...words])]);
  }
  return rows;
}

// A row's `detail` is the finest its part is made: what is seen from farther off is coarser still.
const coarser = (row, options) => (row.detail ? { detail: Math.max(row.detail, options.detail ?? 0) } : null);

// All that is to be built, each part with what it is told, checked before the first of them writes a thing. What is offered gives way to what
// a part's row says, that to what the whole is told, and that to what is said of the part by its name.
function planned(recipe, options, offered) {
  const { seed = 1 } = options,
    rows = rowsOf(recipe, options),
    before = new Set();
  return rows.map(({ name, change, row }) => {
    const { takes } = row.part,
      // the words of a part's own among those said of the whole; its chance is worked out from the whole's
      taken = words =>
        Object.fromEntries(
          Object.entries(words).filter(
            ([key, value]) => value !== undefined && !saysOf(recipe, key, value) && key !== 'seed' && (key in takes || key in PLACING),
          ),
        ),
      { part, on, joins, ...told } = {
        ...taken(offered),
        seed: (seed ^ seedOfText(name)) >>> 0,
        ...row,
        ...taken(options),
        ...coarser(row, options),
        ...change,
      };
    part.check(told);
    if (on && !before.has(on.split('.')[0])) throw new Error(`"${name}" stands on "${on}", which is not built before it`);
    if (joins && !before.has(joins.split('.')[0])) throw new Error(`"${name}" joins "${joins}", which is not built before it`);
    before.add(name);
    return { name, part, on, joins, told };
  });
}

// The joint, or joints, that `on` names: 'haft.top', or one of a list, 'mast.yards.0'.
function standing(made, name, on, how = 'stands on') {
  const [from, joint, one] = on.split('.'),
    given = joints => (one === undefined ? joints[joint] : joints[joint]?.[one]),
    parts = [made[from]].flat();
  // a list with nothing in it is a trunk without boughs; a joint of no such name is a mistake
  if (parts.length && !parts.some(given)) throw new Error(`"${name}" ${how} "${on}", which is not there`);
  return parts.flatMap(joints => given(joints) ?? []);
}

/**
 * Builds a whole from its recipe. All it is told is checked before anything is written.
 *
 * @param {object} into The builder.
 * @param {Object<string, { part: Function, on?: string }>} recipe Its parts by name, in the order they are built. `on` names the joint a part
 *   stands on, `'haft.top'`; where that is a list of joints, one is built on each, none on an empty one, or on one of them alone,
 *   `'mast.yards.0'`. `joins` names a second joint, for a rope or a shaft that runs from one part to another; of two lists as long as each
 *   other, each to its own. All else in a row is what the part is told; its `detail` is the
 *   finest that part is made, however near the whole is seen. A row of null is a part left out, for a kind made from another's recipe.
 * @param {object} [options] What the whole is told. The name of one of its parts changes that part alone: `{ head: { size: 1.4 } }`, another
 *   `part` in its place, or null for none. Any other word goes to each part that takes it. Each part has a chance of its own, from `seed`.
 * @param {object} [offered] Words for those parts that take them and whose row does not say otherwise: a bearer's leather, a room's timber.
 * @returns {Object<string, Object<string, Joint | Joint[]> | Array>} The joints of each part by its name; a list where it was built on several.
 */
export const assemble = (into, recipe, options, offered) => atOnce(assembleWork(into, recipe, options, offered));

/**
 * The same in steps (runtime/frames/in-steps.js), for a large whole on a page that must not be held: it yields after each part, and within the parts that
 * do so themselves.
 *
 * @param {object} into The builder.
 * @param {Object<string, { part: Function, on?: string }>} recipe As `assemble` takes it.
 * @param {object} [options] As `assemble` takes them.
 * @param {object} [offered] As `assemble` takes it.
 * @returns {Generator<void, Object<string, Object<string, Joint | Joint[]> | Array>>} It returns the joints of each part by its name.
 */
export function* assembleWork(into, recipe, options = {}, offered = {}) {
  const made = {};
  for (const { name, part, on, joins, told } of planned(recipe, options, offered)) {
    const ends = joins ? standing(made, name, joins, 'joins') : [];
    if (joins) [told.joins] = ends;
    const places = on ? standing(made, name, on).map((fits, i) => ({ at: fits.at, bone: fits.bone, seed: told.seed + i, fits })) : [null],
      each = [];
    if (ends.length === places.length) places.forEach((place, i) => place && (place.joins = ends[i])); // each to its own
    for (const place of places) {
      const joints = part.work(into, place ? { ...told, ...place } : told);
      each.push(isWork(joints) ? yield* joints : joints);
      yield;
    }
    const all = on ? each.flat() : each; // a part may itself give back several
    made[name] = all.length === 1 ? all[0] : all;
  }
  return made;
}

/**
 * Builds a whole whose rows have the last word: as `assemble`, but what a row says of its part stands against what the whole is told, so a
 * cork is no wider for a wider jar. Only what is said of the part by its name changes that.
 *
 * @param {object} into The builder.
 * @param {Object<string, { part: Function, on?: string }>} recipe Its parts by name, as `assemble` takes them.
 * @param {object} [options] What the whole is told, as `assemble` takes it.
 * @returns {Object<string, Object<string, Joint | Joint[]> | Array>} The joints of each part by its name.
 */
export function assembleFitted(into, recipe, options = {}) {
  rowsOf(recipe, options); // refuses here what is only offered below
  const said = Object.entries(options),
    named = ([key, value]) => saysOf(recipe, key, value) || key in PLACING;
  return assemble(into, recipe, Object.fromEntries(said.filter(named)), Object.fromEntries(said.filter(entry => !named(entry))));
}
