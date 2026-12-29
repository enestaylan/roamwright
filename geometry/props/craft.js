/**
 * What the parts of a thing share as they are made: the builder of each stuff, the frame they stand in, and how use has left their wood.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * buildThing(into, 'chair', { at: standing(2, 0, -1, Math.PI / 2) }); // two metres to the right, turned a quarter
 * ```
 *
 * @level matter
 * @need the place a part or a thing stands at, and which way it is turned
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { layFrame } from '../builder/builder-frame.js';
import { C } from '../builder/primitives.js';
import { flatPiece, timber } from './timber.js';

const SLENDER = 0.1; // metres: a leg or a rail thinner than this shows no change of light along half a metre of it

// Where a stuff goes that has no builder of its own: a room keeps wood, metal and cloth; a house kit has trim for small
// ironwork, and its metal is sheets of lead on a roof.
const BUILDERS = Object.freeze({
  wood: ['wood'],
  iron: ['trim', 'metal', 'cloth'],
  cloth: ['cloth'],
  clay: ['clay', 'cloth'], // earth and earthenware: matt, unless there is a builder for what the land is made of
  leaf: ['leaf', 'cloth', 'wood'], // matt as cloth is, with no grain of wood in it
  stone: ['stone', 'cloth'],
  rock: ['rock', 'rubble', 'stone', 'cloth'], // as it lies in the open: no builder that lays courses over it, where there is another
  polished: ['polished', 'trim', 'metal'],
  mirror: ['mirror', 'polished', 'trim', 'metal', 'cloth'], // a looking-glass, where somebody draws what is seen in it: `createRoomMirror`
  tinted: ['tinted', 'clear', 'cloth'], // glass coated against the sun, in its own colour
  clear: ['clear', 'cloth'], // glass one sees through, where somebody has a builder for it: `solid` of stage-props.js
  ice: ['ice', 'clear', 'cloth'],
  glow: ['flame', 'cloth'], // what shines by itself, where a room has a builder for its flames
  pane: ['flame', 'glass', 'cloth'], // a lamp's glass, lit from within: a house kit's own panes burn from dusk on
});

/**
 * The builder a stuff is written into.
 *
 * @param {object} into One builder for all that is made, or a table of them by stuff, as a room (`room.B`) and a house kit have.
 * @param {'wood' | 'iron' | 'cloth' | 'clay' | 'leaf' | 'stone' | 'polished' | 'mirror' | 'tinted' | 'clear' | 'ice' | 'glow' | 'pane'} stuff The stuff.
 * @returns {import('../builder/builder.js').GB} Its builder.
 */
export function builderOf(into, stuff) {
  if (into.box) return into;
  if (!BUILDERS[stuff]) throw new Error(`There is no stuff "${stuff}". It is one of ${Object.keys(BUILDERS).join(', ')}.`);
  const name = BUILDERS[stuff].find(each => into[each]);
  if (!name) throw new Error(`There is no builder for ${stuff}. It goes into ${BUILDERS[stuff].join(' or ')}.`);
  return into[name];
}

/**
 * Writes into the builder of a stuff, in the frame a part stands in. A builder that stands in a frame already keeps it, and the part's is
 * laid within that.
 *
 * @param {object} into As `builderOf` takes it.
 * @param {string} stuff As `builderOf` takes it.
 * @param {{ at?: Matrix4, bone?: number }} own What the part was told.
 * @param {(builder: import('../builder/builder.js').GB) => void} write Writes the shape.
 */
export function within(into, stuff, { at, bone }, write) {
  const builder = builderOf(into, stuff),
    { bone: followed } = builder,
    takeOff = layFrame(builder, at);
  if (bone) builder.bone = bone;
  if (builder.pb) builder.endPart(); // or it would be one part with what was built before it, in another street
  write(builder);
  takeOff();
  builder.bone = followed;
}

/**
 * Writes a body of rock or earth that is no stone of a family: a vein, the face of a torn-up root. A kit's builder for walls lays its joints
 * over what is drawn with it; this is drawn as natural rock is, beside the stones there (`addUncut`).
 *
 * @param {object} into As `builderOf` takes it.
 * @param {{ at?: Matrix4, bone?: number }} own What the part was told.
 * @param {(builder: import('../builder/builder.js').GB) => void} write Writes the shape.
 */
export function withinRock(into, own, write) {
  within(into, 'rock', own, builder => {
    const { apart } = builder;
    builder.apart = true; // stones are told from walls only where no corners are shared
    builder.addUncut(() => write(builder));
    builder.apart = apart;
  });
}

/**
 * Writes in the stuff a part is told (`own.stuff`), which may be `rock`: `within`, or `withinRock`.
 *
 * @param {object} into As `builderOf` takes it.
 * @param {{ stuff: string, at?: Matrix4, bone?: number }} own What the part was told.
 * @param {(builder: import('../builder/builder.js').GB) => void} write Writes the shape.
 */
export function withinOwn(into, own, write) {
  if (own.stuff === 'rock') withinRock(into, own, write);
  else within(into, own.stuff, own, write);
}

/**
 * A place on a part for another to stand on, upright: x across it, y up, z to its front.
 *
 * @param {{ at?: Matrix4, bone?: number }} own What the part was told.
 * @param {number[]} place `[x, y, z]` metres in the part's frame.
 * @param {number} [wide] Metres of room across there.
 * @param {number} [deep] Metres of room from back to front.
 * @param {object} [more]
 * @param {number} [more.turn=0] Its turn about the upright, radians.
 * @param {number} [more.high] Metres of room over it.
 * @returns {import('../builder/assemble.js').Joint & { high?: number }} The joint.
 */
export function standAt({ at, bone }, [x, y, z], wide, deep, { turn = 0, high } = {}) {
  const frame = new Matrix4().makeRotationY(turn).setPosition(x, y, z);
  return { at: at ? at.clone().multiply(frame) : frame, wide, deep, high, bone };
}

/**
 * How high the ground lies under places of a part's own frame, from what a part is told as `groundAt`: the ground's height by place in the frame
 * the whole is built in, or `true` for the ground its site knows (a house raised on a set or on a land).
 *
 * @param {{ at?: Matrix4, groundAt?: ((x: number, z: number) => number) | true | null }} own What the part was told.
 * @param {{ groundAt?: (x: number, z: number) => number }} [into] The site, for `true`.
 * @returns {(x: number, z: number) => number} Metres over the part's joint; nought where it was told of no ground.
 */
export function underOf({ at, groundAt: told }, into) {
  const groundAt = told === true ? into?.groundAt : told;
  if (!groundAt) return () => 0;
  const frame = at ?? new Matrix4(),
    spot = new Vector3();
  return (x, z) => {
    spot.set(x, 0, z).applyMatrix4(frame);
    return groundAt(spot.x, spot.z) - spot.y;
  };
}

/**
 * Where a thing stands: a frame for `at`.
 *
 * @param {number} x Metres; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @param {number} [yaw=0] Which way its front looks, radians from +z towards +x.
 * @param {number} [tilt=0] How far it leans to its front, radians: a sunk statue; a log that lies down a slope.
 * @returns {Matrix4} A frame of its own.
 */
export function standing(x, y, z, yaw = 0, tilt = 0) {
  const frame = new Matrix4().makeRotationY(yaw);
  if (tilt) frame.multiply(new Matrix4().makeRotationX(tilt));
  return frame.setPosition(x, y, z);
}

/**
 * What burns in a thing, and on what.
 *
 * @param {object} joints The joints of its parts, as `furnish` and `buildThing` give them.
 * @returns {{ place: number[], clear?: number, bed?: { wide: number, heap: number, under: number } }[]} Each of its flames: its middle,
 *   `[x, y, z]`, in the frame it was built in; how far the case it is in reaches round it, metres; and the bed of coals it stands on, its
 *   width, its heap's height and how far `under` the flame's middle its top is.
 */
export const burningIn = joints =>
  Object.values(joints)
    .flat()
    .flatMap(({ flame }) => flame ?? [])
    .map(({ at, clear, bed }) => ({ place: [...new Vector3().setFromMatrixPosition(at)], clear, bed }));

/**
 * Where a thing burns.
 *
 * @param {object} joints The joints of its parts, as `furnish` and `buildThing` give them.
 * @returns {number[][]} The place of each of its flames, `[x, y, z]`, in the frame it was built in; and fourth, of one in a case, how far
 *   the case reaches round it, metres.
 */
export const flamesOf = joints => burningIn(joints).map(({ place, clear }) => [...place, ...(clear ? [clear] : [])]);

/** For a part's row: it is as large as the place it lies on allows, whatever the whole is told of its own size; `LAID` for what is long. */
export const FITTED = { wide: null, deep: null },
  LAID = { wide: null, long: null };

/** What a board of a joiner's lies against, for `more.against`: the board `OVER` it, the one `UNDER` it, those `BESIDE` it, the one `BEHIND` it. */
export const OVER = [[0, 1, 0]],
  UNDER = [[0, -1, 0]],
  BESIDE = [
    [1, 0, 0],
    [-1, 0, 0],
  ],
  BEHIND = [[0, 0, -1]],
  FACES = [
    [0, 0, 1],
    [0, 0, -1],
  ]; // before and behind

/**
 * A joiner's bench: lays boards of one wood, each with a tone of its own, its edges as worn as the thing is.
 *
 * @param {import('../builder/builder.js').GB} builder The builder of the wood.
 * @param {{ seed: number, detail: number, wear: number }} own What the part was told.
 * @param {number} color The wood, 0xrrggbb.
 * @returns {{ board: Function, flat: Function, chance: () => number }} `board(from, to, wide, thick, more)` and `flat(outline, low, high, more)`,
 *   as `timber` and `flatPiece` take them, with `more.tone` how bright beside the rest; `chance` the part's own stream.
 */
export function joinersBench(builder, { seed, detail, wear }, color) {
  const chance = mulberry32(seed),
    wood = C(color),
    ease = detail ? 0 : 0.002 + 0.006 * wear,
    toned = tone => {
      const own = tone * (0.87 + 0.26 * chance());
      return [wood[0] * own, wood[1] * own, wood[2] * own];
    };
  return {
    chance,
    board: (from, to, wide, thick, { tone = 1, ...more } = {}) =>
      timber(
        builder,
        from,
        to,
        { wide, thick, ease, step: detail ? Infinity : Math.max(wide, thick) < SLENDER ? 1 : 0.5, seed: 1 + chance() * 99, ...more },
        toned(tone),
      ),
    flat: (outline, low, high, { tone = 1, ...more } = {}) => flatPiece(builder, outline, { low, high, ease, ...more }, toned(tone)),
  };
}
