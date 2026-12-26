/**
 * How long the short hair of a beast is from its nose to its rump, for the tag of its skin (geometry/animals/coat-tags.js): a coat covers the whole of it, finest
 * at the lips, short on the face and the legs, and grows longer over the neck, the back and the hump by soft passages. The tufts that stand off the skin
 * (geometry/animals/creature-locks.js) come on top of it.
 *
 * @level matter
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** A length between two, each doubling an equal step, so that a passage from short to long hair is even all along. */
const between = (short, long, share) => short * (long / short) ** clamp(share, 0, 1);

/**
 * The hair of the hoofed kinds (geometry/animals/cattle-kinds.js), metres: at the `nose`, on the `face`, the `crown` between the ears, the `throat`, the `neck`,
 * the `body`, the `belly`, the `leg`s; and where a kind has them, on the `cape` of the forequarters, the `hump` and the `arm`s of the forelegs.
 */
const HOOFED_HAIR = {
  cattle: { nose: 0.003, face: 0.007, crown: 0.022, throat: 0.013, neck: 0.012, body: 0.01, belly: 0.016, leg: 0.007 },
  sheep: { nose: 0.003, face: 0.006, crown: 0.02, throat: 0.02, neck: 0.03, body: 0.03, belly: 0.02, leg: 0.006 },
  goat: { nose: 0.003, face: 0.008, crown: 0.022, throat: 0.04, neck: 0.04, body: 0.042, belly: 0.05, leg: 0.01 },
  bison: { nose: 0.004, face: 0.03, crown: 0.09, throat: 0.09, neck: 0.075, body: 0.024, belly: 0.03, leg: 0.012, cape: 0.085 },
  camel: {
    nose: 0.004,
    face: 0.009,
    crown: 0.045,
    throat: 0.055,
    neck: 0.024,
    body: 0.026,
    belly: 0.02,
    leg: 0.009,
    hump: 0.06,
    arm: 0.036,
  },
};

const POLL = 0.06; // metres: the curls between the horns of a build whose `poll` is 1

/**
 * How long the hair is at a point of a hoofed beast.
 *
 * @param {object} p Its build: its `kind`, and how high its `hump` is.
 * @param {object} A Its landmarks.
 * @returns {(point: number[], up: number, head: { face: number, along: number, up: number }, cape: number) => number} Asked with a point in withers heights, how
 *   far the skin faces up there, how much of the point is the head's and where on it that is, in head lengths, and how much of a cape it wears: the
 *   length in metres.
 */
function hoofedHair(p, A) {
  const hair = HOOFED_HAIR[p.kind] ?? HOOFED_HAIR.cattle,
    crown = Math.max(hair.crown, POLL * (p.hair?.poll ?? 0));
  return ([, y, z], up, head, cape) => {
    const neck = sstep(A.shoulder[1] - 0.06, A.shoulder[1] + 0.12, z);
    let long = between(hair.body, hair.neck, neck);
    long = between(long, hair.throat, neck * sstep(0.1, -0.7, up));
    long = between(long, hair.belly, (1 - neck) * sstep(-0.1, -0.8, up) * sstep(0.4, 0.5, y));
    if (hair.hump && p.hump) long = between(long, hair.hump, sstep(0.88, 1 + 0.14 * p.hump, y));
    if (hair.arm)
      long = between(
        long,
        hair.arm,
        sstep(0, 0.06, z) * sstep(A.knee[0] + 0.04, A.elbow[0], y) * sstep(A.elbow[0] + 0.24, A.elbow[0] + 0.08, y),
      );
    if (cape) long = between(long, hair.cape ?? hair.body, cape);
    long = between(long, hair.leg, sstep(A.elbow[0] + 0.06, A.knee[0] + 0.02, y) * (1 - 0.8 * cape));
    if (!head.face) return long;
    let face = between(hair.nose, hair.face, sstep(0.95, 0.6, head.along));
    face = between(face, crown, sstep(0.3, 0.06, head.along) * sstep(-0.12, 0.02, head.up));
    return between(long, face, head.face);
  };
}

/**
 * The hair of the clawed kinds, in withers heights, for a coat of the breed's `fur` 1 (a wolf's): the parts as `HOOFED_HAIR` has them, with the `cheek`
 * before the ruff, the `brow` over the eyes and the `ruff` round the neck.
 */
const CLAWED_HAIR = { nose: 0.0028, face: 0.0075, brow: 0.011, cheek: 0.028, ruff: 0.05, body: 0.034, belly: 0.03, leg: 0.011 },
  SHORTEST_FUR = 0.18; // of a wolf's: a smooth-haired breed still wears a coat

/**
 * How long the hair is at a point of a clawed beast.
 *
 * @param {object} p Its breed's numbers: `fur` and `ruff`.
 * @param {object} A Its landmarks.
 * @param {boolean} [folds] Whether its thigh keeps the body's coat, and its shank loses it only towards the hock: a dog that sits folds them together
 *   against its flank. Else its hair is short from the elbow's height down, behind as before.
 * @returns {(point: number[], up: number, head: { face: number, along: number, up: number }) => number} Asked as `hoofedHair`'s is, the head's place in lengths of
 *   a wolf's head as the canines' landmarks count them: the length, in withers heights.
 */
function clawedHair(p, A, folds = false) {
  const fur = Math.max(p.fur, SHORTEST_FUR),
    some = fur ** 0.5, // the hair of the face and the legs differs less from breed to breed than the coat does
    hair = CLAWED_HAIR;
  return ([, y, z], up, head) => {
    const neck = sstep(A.fore - 0.2, A.fore + 0.1, z);
    let long = between(hair.body * fur, hair.ruff * fur * Math.max(0.5, p.ruff), neck);
    long = between(long, hair.belly * fur, (1 - neck) * sstep(-0.2, -0.8, up));
    const behind = folds ? sstep(A.hind + 0.42, A.hind + 0.34, z) : 0,
      short = behind < 1 ? sstep(A.elbow[0] + 0.06, A.elbow[0] - 0.14, y) : 0,
      shank = behind > 0 ? sstep(A.hock[0] + 0.1, A.hock[0] - 0.02, y) : 0;
    long = between(long, hair.leg * some, lerp(short, shank, behind));
    if (!head.face) return long;
    let face = between(hair.face, hair.nose, sstep(0.16, 0.3, head.along)) * some;
    face = between(face, hair.brow * some, sstep(0.17, 0.12, head.along) * sstep(0.02, 0.05, head.up));
    face = between(face, hair.cheek * fur, sstep(0.13, 0.02, head.along) * sstep(0.06, 0.0, head.up));
    face = between(face, long, sstep(0.05, -0.03, head.along));
    return between(long, face, head.face);
  };
}

export { clawedHair, hoofedHair };
