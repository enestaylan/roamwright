/**
 * Whole creatures by name: each a recipe of the parts in creature-parts.js and creature-wear.js and how it moves, or a breed (breeds.js). A world tells its own
 * with `defineKind('creature', name, row)`; whatever takes a creature's name takes those too.
 *
 * ```js
 * const build = creatureBuild('grazer'); // the numbers its parts come to
 * const manner = creatureManner('grazer', build);
 * ```
 *
 * @level whole
 * @need a creature of my own world made of parts: a trunk, a neck, legs, wings, horns
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { kindOf, toldKind } from '../../runtime/kinds/kinds.js';
import { assemble } from '../builder/assemble.js';
import { NO_ANIMAL_OPTIONS, hasBody } from './animal-options.js';
import { DRAKE_MANNER } from './drake-build.js';
import { drakeBuild, drakeNumbers } from './drake-breeds.js';
import { limbedWork } from './limbed-body.js';
import { LIMBED_MANNERS, PROWLER, SIX_HANDED } from './limbed-builds.js';
import { bareDress } from './bare-dress.js';
import { coatedWork } from './coated-body.js';
import { head, leg, neck, trunk } from './creature-parts.js';
import { tail } from './creature-tail.js';
import { buildOfShape, createCreatureShape } from './creature-shape.js';
import { coat, ears, horns } from './creature-wear.js';
import { REPTILES } from './reptile-kinds.js';

/**
 * @typedef {object} CreatureRow A kind of creature.
 * @property {string} title What it is called.
 * @property {Object<string, { part: Function, on?: string }>} [recipe] Its parts by name, as `assemble` (geometry/builder/assemble.js) takes them.
 * @property {string} [like] Or the name of another creature of parts that it is but for what it says here: its `told`, and how it `moves`.
 * @property {object} [told] With `like`: what that one is told to become this one, as `createCreature` takes it: `{ neck: { long: 4 }, horns: null }`.
 * @property {string | object} [breed] Or, for one that is like a dog, a cat, a horse, a cow or another that was measured in life, the numbers of its breed (`breedKind` of breeds.js), with `high` and `coat`; one like the drake has those of
 *   drake-breeds.js.
 * @property {import('./limbed-landmarks.js').LimbedBuild} [build] Or a whole body as numbers, for one that no parts make; `high`, metres to its top; and
 *   `dress`, what it wears, drawn into its skin (`limbedWork`). It is told the colours of its hide alone: `{ hide: { back: 0x553311 } }`.
 * @property {Partial<import('../../motion/animals/limbed-pose.js').LimbedManner>} [moves] How it goes; what it does not say follows from its shape.
 */

/** The recipe of a hoofed beast that grazes, for kinds that change some of its parts. */
const GRAZER = {
  trunk: { part: trunk, high: 1.3 },
  neck: { part: neck, on: 'trunk.neck', up: 0.6 },
  head: { part: head, on: 'neck.poll', long: 0.46 },
  hindLegs: { part: leg, on: 'trunk.hips', foot: 'cloven' },
  foreLegs: { part: leg, on: 'trunk.shoulders', foot: 'cloven' },
  tail: { part: tail, on: 'trunk.dock', long: 0.7, thick: 0.05, up: -1.35, brush: 0.14 },
  ears: { part: ears, on: 'head.brow' },
  coat: { part: coat },
};

/**
 * The kinds the engine has.
 * @type {Object<string, CreatureRow>}
 */
export const CREATURES = Object.freeze({
  grazer: { title: 'horned grazer', recipe: { ...GRAZER, horns: { part: horns, on: 'head.brow', long: 0.42 } } },
  prowler: { title: 'prowler', build: PROWLER, moves: LIMBED_MANNERS.prowler },
  sixHanded: { title: 'six-handed climber', build: SIX_HANDED, moves: LIMBED_MANNERS.sixHanded },
  ...REPTILES,
});

/**
 * The row of a creature. A row a world told with a cast's or a street's words alone leaves the engine's own animal of that name as it is.
 *
 * @param {string} kind Its name, in `CREATURES` or told by `defineKind`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, if it has one.
 * @returns {CreatureRow} The row.
 */
export const creatureRow = (kind, list) =>
  Object.hasOwn(CREATURES, kind) && !hasBody(toldKind('creature', kind, list))
    ? CREATURES[kind]
    : kindOf('creature', kind, { builtIn: CREATURES, list });

// What is said of a part, over what was said of it before; null leaves it out.
const overlaid = (under = {}, over = {}) =>
  Object.fromEntries(
    Object.entries({ ...under, ...over }).map(([name, value]) => {
      const before = under[name],
        both = before && value && value !== before && [before, value].every(one => typeof one === 'object' && !Array.isArray(one));
      return [name, both ? { ...before, ...value } : value];
    }),
  );

// A creature's own row, or that of the one it is `like` with all that is told on the way there laid over it.
function wholeRow(kind, list, passed = []) {
  const { like, ...row } = creatureRow(kind, list);
  if (!like) return row;
  if (passed.includes(like)) throw new Error(`The creature "${kind}" is like itself`);
  const { told, moves, ...root } = wholeRow(like, list, [...passed, kind]);
  return { ...root, ...row, told: overlaid(told, row.told), moves: { ...moves, ...row.moves } };
}

/**
 * The build of a creature: the numbers its skins, its skeleton and its movement are made from.
 *
 * @param {string} kind Its name, in `CREATURES` or told by `defineKind`.
 * @param {object} [options] What it is told, as `assemble` takes it: `{ trunk: { high: 2 }, coat: { color: 0x553311 }, horns: null }`; for a breed of drake
 *   `{ breed: { neck: 1.2 }, hide: { back: 0x334422 } }`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, if it has one.
 * @returns {object} The build (`buildOfShape`).
 */
export function creatureBuild(kind, options, list) {
  const { recipe, build, dress, breed, told } = wholeRow(kind, list),
    shape = createCreatureShape();
  if (breed) return drakeOf(kind, overlaid(told, options), list);
  if (build) return wholeBuild(kind, build, dress, overlaid(told, options));
  assemble(shape, recipe, overlaid(told, options));
  return buildOfShape(shape);
}

// One of the breeds of drake, over what its kind says.
function drakeOf(kind, { breed: own, ...told } = {}, kinds) {
  const numbers = drakeNumbers(own ? { like: kind, ...own } : kind, { kinds }),
    { dress, ...build } = drakeBuild(numbers);
  return wholeBuild(kind, build, dress, told);
}

// A body told whole, in the hide it is told; what it is not told stays its own.
function wholeBuild(kind, build, dress, { hide = {}, ...others } = {}) {
  const [other] = Object.keys(others);
  if (other) throw new Error(`The creature "${kind}" is a whole body and takes no "${other}", but the colours of its \`hide\``);
  const told = Object.fromEntries(Object.entries(hide).filter(([, colour]) => colour !== undefined));
  return { ...build, hide: { ...build.hide, ...told }, hooves: [], worn: [], dress };
}

const STRIDE_OF_GAP = 1.1; // the longest stride of a walk in which no foot is set down where the one before it still stands, by the room between them
const FIRST_OF_MANY = 0.5; // the first stride of a beast with more than two pairs of legs, as a share of those after it
const ABREAST = 0.15; // hip heights between feet that stand beside one another

// The least room between two pairs of feet, one behind the other, in hip heights. Those that stand side by side are not in one another's way.
function gapOf(legs) {
  const along = legs.map(limb => limb.at[3][2]).sort((a, b) => a - b);
  return Math.min(
    ...along
      .slice(1)
      .map((z, i) => z - along[i])
      .filter(gap => gap > ABREAST),
  );
}

/**
 * How a creature moves: what its row says, over what follows from its shape. A long thin one winds as it goes and a stout one does not; one of many
 * legs takes steps short enough for the room between them; it lies as high as it is broad;
 * it strikes with the limbs that end in hands or claws.
 *
 * @param {string} kind Its name.
 * @param {object} build What `creatureBuild` gives.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds.
 * @returns {import('../../motion/animals/limbed-pose.js').LimbedManner} The manner.
 */
export function creatureManner(kind, build, list) {
  const { moves = {}, build: whole, breed } = wholeRow(kind, list);
  if (breed) return { ...DRAKE_MANNER, ...moves };
  if (whole) return moves;
  const girth = Math.max(...build.trunk.map(row => row[4])),
    first = build.trunk.find(row => row[7] === 'hips')[1],
    last = build.trunk.findLast(row => row[7] === 'chest')[1],
    slender = (last - first) / (2 * girth),
    bones = 2 + Object.keys(build.joints).filter(name => name.startsWith('nape')).length,
    level = Array.from({ length: bones + 1 }, () => 0),
    legs = build.limbs.filter(limb => !limb.hangs),
    // told for a neck of more bones than it has, or fewer, it is bent as far in all; the last turn is the head's
    fitted = turns => {
      const told = turns.length - 1;
      if (told === bones) return turns;
      const at = level.slice(1).map((_, i) => (i / (bones - 1)) * (told - 1)),
        of = u => lerp(turns[Math.floor(u)], turns[Math.min(told - 1, Math.ceil(u))], u % 1);
      return [...at.map(u => (of(u) * told) / bones), turns[told]];
    },
    room = STRIDE_OF_GAP * gapOf(legs);
  return {
    ...(legs.length > 2 && { first: FIRST_OF_MANY }),
    // a hoof swings low over the ground: lifted as a paw is, its knee would come up to the belly at a walk
    ...(build.hooves.length ? { lift: 0.06, stride: Math.min(0.75, room) } : { lift: 0.1, stride: Math.min(0.9, room) }),
    sway: Math.min(0.09, 0.008 * slender),
    weave: 0.03,
    crouch: 0.1,
    rear: 0.3,
    arms: build.limbs.filter(limb => limb.on !== 'hips' && limb.digits?.claw).map(limb => limb.name),
    ...moves,
    neck: Object.fromEntries(Object.entries({ stand: level, fly: level, ...moves.neck }).map(([way, turns]) => [way, fitted(turns)])),
    lie: { high: 0.95 * girth, roll: 1.45, neck: 0.1, ...moves.lie },
  };
}

/**
 * One skin of a creature, made in steps, whatever it is covered in.
 *
 * @param {object} build What `creatureBuild` gives.
 * @param {object} [options] `level`, `finer` and `dress`, as `coatedWork` and `limbedWork` take them.
 * @returns {Generator<undefined, object>} Gives at its end the skin's arrays for `geometryOf`, in metres.
 */
export function creatureSkin(build, options) {
  if (build.cover?.hair) return coatedWork(build, options);
  return limbedWork(build, {
    ...options,
    dress(builder, body) {
      bareDress(builder, body);
      build.dress?.(builder, body);
      options?.dress?.(builder, body);
    },
  });
}

/**
 * What one of parts, or one told whole, comes to.
 *
 * @param {string} kind Its name.
 * @param {object} [told] What it is told, as `creatureBuild` takes it.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ family: string, build: object, moves: object, high: number | undefined }} Its `build` (`creatureBuild`), how it `moves` (`creatureManner`) and, if its row
 *   says so, how `high` it is, metres.
 */
export function partsOf(kind, told, { kinds } = NO_ANIMAL_OPTIONS) {
  const build = creatureBuild(kind, told, kinds);
  return { family: 'limbed', build, moves: creatureManner(kind, build, kinds), high: wholeRow(kind, kinds).high };
}

/**
 * Its far and its near skin, in steps.
 *
 * @param {object} beast What `partsOf` gives.
 * @param {object} beast.build Its build.
 * @returns {Generator<undefined, [object, object]>} [far, near], as arrays for `geometryOf`.
 */
export function* breedSkins({ build }) {
  const near = yield* creatureSkin(build, { level: 3 });
  return [yield* creatureSkin(build, { level: 2, finer: 3 }), near];
}

/**
 * One skin of a creature, made without a pause, for a worker, a test or a tool.
 *
 * @param {object} build What `creatureBuild` gives.
 * @param {object} [options] As `creatureSkin` takes them.
 * @returns {object} The skin's arrays for `geometryOf`, in metres.
 */
export const creatureAtOnce = (build, options) => atOnce(creatureSkin(build, options));
