/**
 * What a cast has to know of a kind of creature to place it, move it and draw it: how high it stands, from how far it is seen, what
 * shade it throws, how fast it goes. All of it is words of the kind's one row, beside those its body is made from, so a creature told
 * once stands in a film, is seen, shaded and paced there with nothing said again. Its body and its motions are fetched when one of it is first
 * wanted (rendering/animals/cast-creatures.js).
 *
 * ```js
 * import { createCastKinds, statureOf } from 'roamwright/motion/bodies/cast-kinds.js';
 * import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
 *
 * defineKind('creature', 'heron', { title: 'Heron', high: 0.95, sight: 160, rest: 'perch', footShade: 'none' });
 * statureOf({ kind: 'heron', h: 1.2 }, createCastKinds()).height; // 1.14
 * ```
 *
 * @level whole
 * @need how high a creature of my own stands in a film, how far it is seen and how fast it goes
 * @module
 */
import { FIGURE_HEIGHT, RIDER } from '../../geometry/bodies/figure-bones.js';
import { kitOf } from '../../geometry/animals/animal-options.js';
import { familyOf } from '../../geometry/animals/creature-names.js';
import { kindsOf } from '../../runtime/kinds/kinds.js';

/**
 * The words of a creature's row that a cast reads. A function is given the look of the one it is asked about.
 * @typedef {object} CastKind
 * @property {number | ((look: object) => number)} [high] Metres it stands at its full size; a person's height if left out.
 * @property {number | ((look: object) => number)} [scale=1] How much larger its body is drawn than it was made.
 * @property {number} [sight] Metres from which it is seen, in a scene or out of one; a look's own `sight` comes before it. Left out, it
 *   is seen from as far as anybody (createCastManager, `sight`).
 * @property {number} [nearIn] Metres within which it has its near body in a scene, where its world lets nobody have it further off.
 * @property {'round' | 'wide' | 'none'} [footShade='round'] The shade under it: a person's, a broad one for a big beast on four feet, or
 *   none for what flies, swims or is too small to throw any.
 * @property {string} [rest='idle'] The pose it takes at home.
 * @property {boolean} [legged] Whether it walks on legs, turns to face its way and steps round people. Others glide as they are sent. Left out, one that has the
 *   engine's own body and motions does so, unless it is a bird, a fish or an insect; any other glides.
 * @property {number} [pace] Metres a second it is never sent faster than.
 * @property {boolean} [inWorker=false] Whether its bodies are made in the page's workers (createCastStage, `orderBodies`).
 * @property {() => Promise<import('../../rendering/animals/cast-creatures.js').CastCreature>} [cast] Fetches what builds its figure and what moves it, where a film's cast is not to have
 *   the engine's own of it: `() => import('./kites.js').then(module => module.kite)`. It is called once, when the first of the kind is wanted.
 */

/** The kind of whoever has none in their look. @type {Readonly<Record<string, CastKind>>} */
export const CAST_KINDS = Object.freeze({
  human: Object.freeze({ title: 'Person', high: FIGURE_HEIGHT, legged: true, inWorker: true }),
});

const SAYS_NOTHING = Object.freeze({}),
  OFF_THE_GROUND = ['bird', 'fish', 'insect'],
  forLook = (word, look) => (typeof word === 'function' ? word(look) : word);

/**
 * How large one of the cast stands before its body is made, and once it is: the figure reports the same.
 * @param {object} look Its look: `kind` (a person if left out), `h` its own size over its kind's, `horse` where it rides.
 * @param {(kind: string) => CastKind} castKind Reads a kind's row (`createCastKinds`).
 * @returns {{ kind: string, height: number, scale: number }} Metres to its crown, and what its body is scaled by.
 */
export function statureOf(look, castKind) {
  const kind = look.kind || 'human',
    size = look.h || 1,
    { high = FIGURE_HEIGHT, scale = 1 } = castKind(kind);
  return { kind, height: forLook(high, look) * size + (look.horse ? RIDER : 0), scale: size * forLook(scale, look) };
}

// A kind's row, and for one with the engine's own motions what it leaves out and its body tells.
function rowOf(kind, told, kinds) {
  const row = Object.hasOwn(told, kind) ? told[kind] : SAYS_NOTHING;
  if (row.cast || row.legged !== undefined) return row;
  const family = familyOf(kind, kitOf(kinds));
  return family ? { ...row, legged: !OFF_THE_GROUND.includes(family) } : row;
}

/**
 * Creates the reader of a cast's kinds. A kind that was never told is no fault here: it says nothing, and whoever builds its body
 * refuses what it cannot build.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {(kind: string) => CastKind} A kind's row, looked up when it is first asked for: a world tells its kinds before its cast is
 *   enlisted, and a frame may ask for every actor.
 */
export function createCastKinds(kinds) {
  const rows = new Map();
  let told = null;
  return kind => {
    let row = rows.get(kind);
    if (!row) {
      told ??= kindsOf('creature', { builtIn: CAST_KINDS, list: kinds });
      rows.set(kind, (row = rowOf(kind, told, kinds)));
    }
    return row;
  };
}
