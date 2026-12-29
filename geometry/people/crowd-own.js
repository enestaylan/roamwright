/**
 * What each one of a crowd has of their own, by their own seed: the shape of the face, how stout and how broad they are, how full their
 * hair is, a second colour of cloth, how worn their clothes are, and which of a look's choices they wear. It goes into one texel at the
 * end of a person's row of the pose texture, from which the crowd's vertex shader bends the one body all of a look share
 * (rendering/people/crowd-own-shader.js). Pure arithmetic; worker-safe.
 *
 * ```js
 * const [coat, hat, shoes] = choicesOf(createHash(3), 41, [['blue', 'brown'], ['cap', 'hood', 'none'], ['boots', 'clogs']]); // a number into each
 * ```
 *
 * @level part
 * @need no two people of a crowd with the same face, build, hair and clothes
 * @module
 */

import { CROWD_BONES } from './crowd-weld.js';

/** Texels that end a person's row: the colours of their cloth, skin and hair, then what is their own (`writeOwn`). */
export const CROWD_TINTS = 4;

/** Texels of one person's row of the pose texture: three to a bone, then the last few. */
export const CROWD_POSE_WIDTH = CROWD_BONES * 3 + CROWD_TINTS;

/** Numbers of the texels that end a row. */
export const CROWD_TINT_FLOATS = CROWD_TINTS * 4;

/** Where among those numbers a person's own begin. */
export const OWN_AT = CROWD_TINT_FLOATS - 4;

/** How many groups of choices a look can have (`either`, crowd-either.js). */
export const EITHER_GROUPS = 3;
/** How many choices a group can have. */
export const EITHER_CHOICES = 4;

/** Added to the last number of a person's own where they are in a room, whose lamps light them (rendering/people/crowd-room-light.js). */
export const IN_ROOM = 65536;

/** The middle of a shape's six bits: the body as it was made. */
export const MIDDLE = 31;

/** Second colours where a kind of crowd names none: undyed wool, hides and leather (sRGB hex). */
export const DEFAULT_CROWD_SECOND = Object.freeze([0x4a3b2c, 0x5d4c38, 0x39302a, 0x6d5d47, 0x504a42, 0x5a3f2c]);

const six = v => Math.max(0, Math.min(2 * MIDDLE, Math.round((v + 1) * MIDDLE))),
  packed = (a, b, c, d) => six(a) + six(b) * 64 + six(c) * 4096 + six(d) * 262144;

/**
 * A colour in one number of 24 bits, its channels by their roots so that the dark ones keep their steps.
 * @param {number} r Red, green and blue, linear, 0..1.
 * @param {number} g
 * @param {number} b
 * @returns {number}
 */
export const packColour = (r, g, b) =>
  Math.round(Math.sqrt(Math.min(1, r)) * 255) +
  Math.round(Math.sqrt(Math.min(1, g)) * 255) * 256 +
  Math.round(Math.sqrt(Math.min(1, b)) * 255) * 65536;

/**
 * The number by which a crowd's people are told from those of another: without it the first of every troop would be one man.
 * @param {(x: number, y: number, salt?: number) => number} hash Seeded 2D hash.
 * @param {{ cx?: number, cz?: number }} crowd Where it stands.
 * @returns {number} Added to a member's index wherever something is drawn for them.
 */
export const crowdShift = (hash, { cx = 0, cz = 0 }) => Math.floor(hash(Math.round(cx * 4), Math.round(cz * 4), 47) * 65536);

/**
 * Which of each group's choices one wears.
 * @param {(x: number, y: number, salt?: number) => number} hash
 * @param {number} who The person's number (`crowdShift` added).
 * @param {object[][]} [either] The look's groups of choices.
 * @returns {number[]} One number for each of `EITHER_GROUPS`.
 */
export const choicesOf = (hash, who, either = []) =>
  Array.from({ length: EITHER_GROUPS }, (_, group) => Math.floor(hash(who, 60 + group, 79) * (either[group]?.length ?? 1)));

/** Metres within which two people are neighbours, whom nobody should take for twins. */
export const NEIGHBOURS = 1.9;
const DRAWS = 12; // how often one draws again who would be dressed as a neighbour is

/**
 * Hands out the choices of a crowd's people one after another, so that nobody is dressed and shorn as somebody beside them, as long as their
 * look has choices enough.
 * @param {(x: number, y: number, salt?: number) => number} hash
 * @returns {(who: number, look: number, either: object[][] | undefined, x: number, z: number) => number[]} The choices (`choicesOf`) of the
 *   person numbered `who`, who has this look and stands at (x, z).
 */
export function createChooser(hash) {
  const cells = new Map(), // of each square of ground NEIGHBOURS wide, who stands there: where, and in what
    cellOf = (x, z) => `${Math.floor(x / NEIGHBOURS)},${Math.floor(z / NEIGHBOURS)}`;
  const beside = (x, z, worn) => {
    for (const dx of [-NEIGHBOURS, 0, NEIGHBOURS])
      for (const dz of [-NEIGHBOURS, 0, NEIGHBOURS])
        for (const other of cells.get(cellOf(x + dx, z + dz)) ?? [])
          if (other.worn === worn && Math.hypot(other.x - x, other.z - z) < NEIGHBOURS) return true;
    return false;
  };
  return (who, look, either, x, z) => {
    let choices, worn;
    for (let draw = 0; draw < DRAWS; draw++) {
      choices = choicesOf(hash, who + draw * 7919, either);
      worn = `${look} ${choices}`;
      if (!beside(x, z, worn)) break;
    }
    const cell = cellOf(x, z);
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push({ x, z, worn });
    return choices;
  };
}

/**
 * Lets friends draw apart: of those who share a `kin` none is given what another has, as long as there is something else to draw.
 *
 * ```js
 * const draw = createApart();
 * const looks = members.map((member, i) => draw(member.kin, again => pick(i + again, 38, wardrobe)));
 * ```
 *
 * @param {(what: number) => *} [alike] What of a thing nobody else of them may have: the thing itself, unless told.
 * @returns {(kin: number, drawn: (again: number) => number) => number} Draws once for one of `kin` (0: of nobody's), and again with another number while a friend has the same.
 */
export function createApart(alike = what => what) {
  const taken = new Map();
  return (kin, drawn) => {
    let what = drawn(0);
    if (!kin) return what;
    if (!taken.has(kin)) taken.set(kin, new Set());
    const theirs = taken.get(kin);
    for (let draw = 1; draw < DRAWS && theirs.has(alike(what)); draw++) what = drawn(draw * 7919);
    theirs.add(alike(what));
    return what;
  };
}

/**
 * Deals out what a crowd wears as cards of a shuffled pack, dealt to its end before it is shuffled anew: of so many people as there are things none has what another has, where drawing by chance gives
 * three of ten the same shirt.
 *
 * ```js
 * const deal = createDeal(hash, 38);
 * const looks = members.map((member, i) => deal(i, wardrobe));
 * ```
 *
 * @param {(x: number, y: number, salt?: number) => number} hash
 * @param {number} salt Another for each thing that is dealt.
 * @returns {<T>(i: number, list: readonly T[]) => T} What the person of number `i` is dealt; the same number has the same.
 */
export function createDeal(hash, salt) {
  const packs = new Map(); // by the pack's size, and which time it is dealt
  return (i, list) => {
    const { length } = list,
      round = Math.floor(i / length),
      name = round * 4096 + length;
    if (!packs.has(name)) {
      const pack = Array.from({ length }, (_, n) => n);
      for (let n = length - 1; n > 0; n--) {
        const other = Math.floor(hash(round * 131 + n, salt, 83) * (n + 1));
        [pack[n], pack[other]] = [pack[other], pack[n]];
      }
      packs.set(name, pack);
    }
    return list[packs.get(name)[i - round * length]];
  };
}

/**
 * @typedef {object} OwnShape One's own shape, each part -1..1 about the look's body as made.
 * @property {number[]} face How wide the head is, how long the face, how wide the jaw, how far out the nose, how broad it, how heavy the brow.
 * @property {number} girth How stout.
 * @property {number} breadth How broad across the shoulders.
 * @property {number} hair How full the hair.
 * @property {number} wear How worn and dusty the clothes, 0..1.
 * @property {boolean} [inRoom=false] Whether they are in a room, whose lamps light them.
 */

/**
 * The shape of one person of a look.
 * @param {(x: number, y: number, salt?: number) => number} hash
 * @param {number} who The person's number (`crowdShift` added).
 * @param {{ girth?: number[], wear?: number[] }} [look] The girths (-1..1) and the wear (0..1) its people have.
 * @param {boolean} [plainFace=false] Leaves the face and the hair as they were made.
 * @returns {OwnShape}
 */
export function ownShape(hash, who, { girth = [-0.75, 0.75], wear = [0, 0.7] } = {}, plainFace = false) {
  const at = salt => hash(who, salt, 79),
    // most lie about the middle, a few far out
    about = salt => Math.max(-1, Math.min(1, (at(salt) + at(salt + 20) - 1) * 1.35));
  return {
    face: plainFace ? [0, 0, 0, 0, 0, 0] : [70, 71, 72, 73, 74, 75].map(about),
    girth: girth[0] + (girth[1] - girth[0]) * (0.5 + about(76) / 2),
    breadth: about(77),
    hair: plainFace ? 0 : at(78) * 1.3 - 0.3,
    wear: wear[0] + (wear[1] - wear[0]) * at(79),
  };
}

/**
 * Writes what is one's own into the last texel of their row.
 * @param {Float32Array} out The pose texture's numbers.
 * @param {number} offset Where the texel begins.
 * @param {OwnShape} shape
 * @param {number[]} choices `choicesOf`.
 * @param {number} second Their second colour of cloth (`packColour`).
 */
export function writeOwn(out, offset, { face, girth, breadth, hair, wear, inRoom = false }, choices, second) {
  out[offset] = packed(face[0], face[1], face[2], face[3]);
  out[offset + 1] = packed(face[4], face[5], girth, hair);
  out[offset + 2] = second;
  out[offset + 3] =
    choices[0] + choices[1] * 4 + choices[2] * 16 + Math.round(wear * 15) * 64 + six(breadth) * 1024 + (inRoom ? IN_ROOM : 0);
}

/**
 * What `writeOwn` wrote into somebody's row, but for the second colour and the wear.
 * @param {ArrayLike<number>} data The pose texture's numbers.
 * @param {number} offset Where the texel begins.
 * @returns {Omit<OwnShape, 'wear' | 'inRoom'> & { choices: number[] }}
 */
export function readOwn(data, offset) {
  const sixAt = (word, place) => ((word >> (place * 6)) & 63) / MIDDLE - 1,
    [first, more, last] = [data[offset], data[offset + 1], data[offset + 3]];
  return {
    face: [sixAt(first, 0), sixAt(first, 1), sixAt(first, 2), sixAt(first, 3), sixAt(more, 0), sixAt(more, 1)],
    girth: sixAt(more, 2),
    breadth: ((last >> 10) & 63) / MIDDLE - 1,
    hair: sixAt(more, 3),
    choices: [last & 3, (last >> 2) & 3, (last >> 4) & 3],
  };
}
