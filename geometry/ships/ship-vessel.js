/**
 * What the parts of a ship share: the numbers of her hull, which her joints carry to all that stands on her; the builders she is written
 * into; and the frame she is built in. A part of a ship goes ahead along +z, as every part does. The shipwright's own arithmetic behind it has
 * her middle at the origin on the waterline, her bow to -z and starboard to +x: a half turn lies between the two. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { definePart } from 'roamwright/geometry/builder/assemble.js';
 * import { hull } from 'roamwright/geometry/ships/ship-hull.js';
 * import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
 * import { aboard, shipUnder } from 'roamwright/geometry/ships/ship-vessel.js';
 *
 * // a chest that stands before the middle of her deck, whatever the ship
 * const chest = definePart('chest', { long: [1.2, 0.4, 3, 'm'] }, (into, own) => {
 *   const vessel = shipUnder(own, 'a chest stands on the "deck" of a hull');
 *   aboard(into, vessel, parts => parts.deck.box(0, vessel.lines.deck(-1), -1, own.long, 0.6, 0.6, [0.2, 0.13, 0.08]));
 *   return {};
 * });
 * buildShip(new GeometryBuilder(), { recipe: { hull: { part: hull, long: 12 }, chest: { part: chest, on: 'hull.deck' } } });
 * ```
 *
 * @level part
 * @need a part of a ship that the engine has not, written by myself
 * @module
 */
import { Matrix4 } from 'three';
import { createHash } from '../../math/numbers/random.js';
import { needed } from '../builder/assemble.js';
import { layFrame } from '../builder/builder-frame.js';
import { sailTag } from '../cloth/cloth-tags.js';
import { shipLines } from './ship-lines.js';

/** The half turn between the way a part looks (+z ahead) and a ship's own frame (bow to -z); exact, so that two of them are none. */
export const HALF_TURN = new Matrix4().makeScale(-1, 1, -1);
const UPRIGHT = new Matrix4(),
  PLAIN = Object.freeze({ hull: 0x7e6c56, deckTone: 0x9e8c70, sail: 0xd0c4a2 }); // the colours of a hull that was told none (ship-hull.js)

/**
 * A builder that takes nothing: what a ship would draw into it is left out (her canvas the other way, say).
 * @type {{ add: () => object, box: () => object, raw: () => void }}
 */
export const NOWHERE = {
  add() {
    return NOWHERE;
  },
  box() {
    return NOWHERE;
  },
  raw() {},
};

/**
 * The builders of a ship, by what is written into them: `hull`, `deck` and `spar` (timber), `rig` and `iron` (rope and ironwork), `set` and
 * `furl` (her canvas spread and stowed), `glass` (her lanterns' panes; left out where none), and those a ship of her own has besides
 * (`createShipKit`): `setOther`, `ridingLight`, `hanging`, `split`, `sailTag`.
 *
 * @param {object} into Such a set, a house kit's builders (`timber` or `wood`, `trim`, `cloth`, `glass`) or one builder for all of her.
 * @returns {object} The set. Of a kit or one builder `one` is true: her canvas is then drawn one way, set unless she is told `furled`.
 */
export function shipBuilders(into) {
  if (into.hull) return into;
  const timber = into.timber ?? into.wood ?? into,
    trim = into.trim ?? into,
    cloth = into.cloth ?? into;
  return {
    hull: timber,
    deck: timber,
    spar: timber,
    rig: trim,
    iron: trim,
    set: cloth,
    furl: cloth,
    glass: into.glass ?? (into.trim ? undefined : into),
    one: true,
  };
}

/**
 * The builders of a sail: set, gathered up, and torn.
 *
 * @param {object} parts A ship's builders ({@link shipBuilders}).
 * @param {boolean | null} furled Whether she lies with her sails gathered up; null for both, each in its own builder where she has one.
 * @returns {{ set: object, furl: object, torn: object }} Builders; {@link NOWHERE} for the way she does not carry it.
 */
export function canvasOf(parts, furled) {
  const { set, furl } = parts,
    gathered = furled ?? (parts.one ? false : null);
  return { set: gathered === true ? NOWHERE : set, furl: gathered === false ? NOWHERE : furl, torn: furl };
}

const WRITTEN = ['hull', 'deck', 'spar', 'rig', 'iron', 'set', 'furl', 'glass'];

// Lays a frame over each builder of a ship, and hands back how to take it off again.
function laidOver(parts, { frame, bone }) {
  const before = [...new Set(WRITTEN.map(name => parts[name]))]
    .filter(builder => builder && builder !== NOWHERE)
    .map(builder => [builder, builder.bone, layFrame(builder, frame)]);
  if (bone) for (const [builder] of before) builder.bone = bone;
  return () => {
    for (const [builder, moved, takeOff] of before) {
      takeOff();
      builder.bone = moved;
    }
  };
}

/**
 * Builds in a ship's own frame, bow to -z, wherever she stands.
 *
 * @template T
 * @param {object} into As {@link shipBuilders} takes it.
 * @param {Vessel} vessel The ship.
 * @param {(parts: object) => T} build Given her builders.
 * @returns {T} What it returns.
 */
export function aboard(into, vessel, build) {
  const parts = shipBuilders(into),
    takeOff = laidOver(parts, vessel),
    made = build(parts);
  takeOff();
  return made;
}

/**
 * The same for work done in steps (runtime/frames/in-steps.js).
 *
 * @param {object} into As {@link shipBuilders} takes it.
 * @param {Vessel} vessel The ship.
 * @param {(parts: object) => Generator} build Given her builders.
 * @returns {Generator<void, void>} The work.
 */
export function* aboardWork(into, vessel, build) {
  const parts = shipBuilders(into),
    takeOff = laidOver(parts, vessel);
  yield* build(parts);
  takeOff();
}

/**
 * A ship as her joints carry her: the numbers of her hull as {@link shipLines} and the shipwright's modules read them (half her length `L`, half
 * her breadth `beam`, stations with the bow to -z), and with them her lines, her chance and where she stands.
 * @typedef {object} Vessel
 * @property {ReturnType<typeof shipLines>} lines Her lines.
 * @property {(x: number, y: number, salt: number) => number} hash Her chance: it shades every plank, cloth and coil.
 * @property {boolean} far Whether she is the light shape seen from afar.
 * @property {Matrix4 | null} frame Her own frame (bow to -z) in the builders' space; null where that is it.
 * @property {number} bone What moves her.
 */

// Where she stands: her own frame in the builders' space, from the frame of a part that goes ahead along +z.
function frameOf(at) {
  if (!at) return HALF_TURN;
  const frame = at.clone().multiply(HALF_TURN);
  return frame.equals(UPRIGHT) ? null : frame;
}

/**
 * A ship from the numbers of her hull.
 *
 * @param {object} numbers As {@link shipLines} takes them.
 * @param {object} own What the hull was told: `at`, `bone`, `detail`, `seed`, and a `hash` in place of the seed.
 * @returns {Vessel} The ship.
 */
export const vesselOf = (numbers, { at, bone, detail, seed, hash }) => ({
  ...numbers,
  lines: shipLines(numbers),
  hash: hash ?? createHash(seed),
  far: detail > 1,
  frame: frameOf(at),
  bone,
});

/**
 * The ship a part stands on.
 *
 * @param {{ fits: object | null }} own What the part was told.
 * @param {string} words Which part stands where, for whoever left it out: `'a rudder stands on the "stern" of a hull'`.
 * @returns {Vessel} The ship.
 */
export const shipUnder = ({ fits }, words) => needed(fits, 'ship', words).ship;

// Flat ground, as a hull's lines would tell of it: what ropes and rails are made fast to under a mast that stands ashore.
const ashore = reach => ({
  L: reach,
  deck: () => 0,
  top: () => 0.1,
  inner: () => reach * 0.4,
  half: () => reach * 0.4,
  frame: (z, u) => [reach * 0.4, (u - 0.5) * 0.2, z],
  uAt: () => 0.5,
});

/**
 * The ship a mast is stepped in; or, for one that stands ashore, flat ground in her place.
 *
 * @param {object} own What the part was told.
 * @param {number} reach How far from it its ropes come down ashore, metres.
 * @returns {Vessel} The ship, or the ground with a chance and the colours of its own.
 */
export const shipOrGround = (own, reach) =>
  own.fits?.ship ?? {
    ...PLAIN,
    lines: ashore(reach),
    hash: createHash(own.seed),
    far: own.detail > 1,
    frame: frameOf(own.at),
    bone: own.bone,
  };

/**
 * How a point of canvas is tagged for the wind on this ship: her sails are bent in her own frame, so where she is turned in her builders' space,
 * and made larger or smaller, their tags are too.
 *
 * @param {object} parts Her builders; one with a `sailTag` of its own knows how they stand.
 * @param {Vessel} vessel The ship.
 * @returns {(give: number, way: number) => number} As `sailTag` (geometry/cloth/cloth-tags.js).
 */
export function canvasTag(parts, { frame }) {
  if (parts.sailTag || !frame) return parts.sailTag ?? sailTag;
  const { elements } = frame,
    turn = Math.atan2(-elements[8], elements[10]),
    size = Math.hypot(elements[0], elements[1], elements[2]);
  return (give, way) => sailTag(give * size, way + turn);
}

/**
 * A place on a ship for another part to stand on, upright, the way ahead along its +z. It carries her along.
 *
 * @param {Vessel} vessel The ship.
 * @param {number[]} place [x, y, z] in her own frame, metres.
 * @param {object} [more] What else whoever stands there may ask: `wide`, the mast it is on.
 * @returns {import('../builder/assemble.js').Joint & { ship: Vessel }} The joint.
 */
export function jointAboard(vessel, [x, y, z], more) {
  const at = new Matrix4().makeTranslation(x, y, z).multiply(HALF_TURN);
  return { at: vessel.frame ? at.premultiply(vessel.frame) : at, bone: vessel.bone, ship: vessel, ...more };
}
