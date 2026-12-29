/**
 * The ways between lying and standing (motion/people/ground-change.js goes them): where the hips, the trunk, the hands and the feet are at
 * each share of the way up. Lengths are in figure units (a person 1.8 m tall), angles in radians. The times of single parts are
 * estimates; no measured course of somebody getting up was at hand.
 *
 * ```js
 * const ways = Object.keys(GROUND_WAYS);
 * ```
 *
 * @level matter
 * @need in which ways a person can get up, from the back or the front
 * @module
 */
/** In a table, in place of a value: as the body lies. */
export const LOW = -Infinity;
/** In a table, in place of a value: as the body stands. */
export const HIGH = Infinity;

/**
 * What a way tells of, each as [share of the way up, value]... Forward is the way the body faces standing, out is away from its
 * middle. Angles lean forward from upright; a foot's goes down from flat.
 */
export const PARTS = [
  'hipAhead',
  'hipAside',
  'hipUp',
  'pelvis',
  'chest',
  'roll', // of the chest toward the side of its first hand
  'nod',
  // the foot that goes first, and the other: the ball of the foot, how far it is lifted, and its angle
  'toeAhead0',
  'toeOut0',
  'toeUp0',
  'foot0',
  'toeAhead1',
  'toeOut1',
  'toeUp1',
  'foot1',
  // the hand that holds the body up, and the other: the wrist, how high it is over the ground, and how far the hand lies on it
  'handAhead0',
  'handOut0',
  'handUp0',
  'flat0',
  'handAhead1',
  'handOut1',
  'handUp1',
  'flat1',
];
/** The place of each part in `PARTS`, by its name. */
export const AT = Object.fromEntries(PARTS.map((name, i) => [name, i]));
/** How many places on from a part of the first foot the same part of the other foot stands. */
export const OF_FOOT = 4;
/** How many places on from a part of the first hand the same part of the other hand stands. */
export const OF_HAND = 4;

const way = parts => PARTS.map(name => parts[name] ?? [[0, LOW], [1, HIGH]]).map(keys => ({ // prettier-ignore
  at: Float64Array.from(keys, key => key[0]),
  of: Float64Array.from(keys, key => key[1]),
})); // prettier-ignore

/**
 * The whole ways. `stands` is how far ahead of the lying hips the body comes to stand, by the way it faces,
 * and `seconds` how long it takes one who has nothing to hurry for.
 */
const WHOLE = {
  /** From the back, over a hand. */
  back: {
    stands: 0.4,
    seconds: 2.6,
    parts: way({
      hipAhead: [[0, LOW], [0.2, -0.41], [0.42, -0.4], [0.56, -0.34], [0.72, -0.13], [1, HIGH]],
      hipUp: [[0, LOW], [0.2, 0.115], [0.42, 0.12], [0.56, 0.17], [0.72, 0.4], [1, HIGH]],
      pelvis: [[0, LOW], [0.16, -1.42], [0.4, -0.5], [0.56, -0.05], [0.72, 0.52], [1, HIGH]],
      chest: [[0, LOW], [0.2, -1.1], [0.4, -0.12], [0.56, 0.42], [0.72, 0.92], [1, HIGH]],
      roll: [[0, 0], [0.24, 0.24], [0.5, 0.1], [0.7, 0], [1, 0]],
      nod: [[0, LOW], [0.12, -0.75], [0.4, 0.15], [0.72, 0.5], [1, HIGH]],
      toeAhead0: [[0, LOW], [0.1, LOW], [0.38, HIGH], [1, HIGH]],
      toeOut0: [[0, LOW], [0.1, LOW], [0.38, HIGH], [1, HIGH]],
      toeUp0: [[0, LOW], [0.24, 0.04], [0.38, 0], [1, HIGH]],
      foot0: [[0, LOW], [0.1, LOW], [0.38, 0], [1, HIGH]],
      toeAhead1: [[0, LOW], [0.24, LOW], [0.52, HIGH], [1, HIGH]],
      toeOut1: [[0, LOW], [0.24, LOW], [0.52, HIGH], [1, HIGH]],
      toeUp1: [[0, LOW], [0.24, LOW], [0.4, 0.04], [0.52, 0], [1, HIGH]],
      foot1: [[0, LOW], [0.24, LOW], [0.52, 0], [1, HIGH]],
      handAhead0: [[0, LOW], [0.34, -0.6], [0.58, -0.6], [0.76, 0.1], [1, HIGH]],
      handOut0: [[0, LOW], [0.34, 0.32], [0.58, 0.32], [0.76, 0.2], [1, HIGH]],
      handUp0: [[0, LOW], [0.17, 0.1], [0.34, 0], [0.58, 0], [0.76, 0.48], [1, HIGH]],
      flat0: [[0, 0], [0.33, 1], [0.58, 1], [0.7, 0], [1, 0]],
      handAhead1: [[0, LOW], [0.2, -0.36], [0.42, -0.04], [0.58, 0.14], [0.74, 0.17], [1, HIGH]],
      handOut1: [[0, LOW], [0.2, 0.26], [0.42, 0.22], [0.74, 0.17], [1, HIGH]],
      handUp1: [[0, LOW], [0.2, 0.2], [0.42, 0.42], [0.58, 0.42], [0.74, 0.5], [1, HIGH]],
      flat1: [[0, 0], [1, 0]],
    }), // prettier-ignore
  },
  /** From the face, by the hands and knees and over a foot set forward. */
  face: {
    stands: 0.1,
    seconds: 2.9,
    parts: way({
      hipAhead: [[0, LOW], [0.12, LOW], [0.3, -0.24], [0.46, -0.44], [0.62, -0.36], [0.74, -0.28], [1, HIGH]],
      hipUp: [[0, LOW], [0.12, LOW], [0.3, 0.26], [0.46, 0.48], [0.62, 0.5], [0.74, 0.51], [1, HIGH]],
      pelvis: [[0, LOW], [0.12, LOW], [0.3, 1.32], [0.46, 1.36], [0.62, 1.05], [0.76, 0.5], [1, HIGH]],
      chest: [[0, LOW], [0.12, 1.42], [0.3, 1.02], [0.46, 1.3], [0.62, 1.22], [0.76, 0.72], [1, HIGH]],
      roll: [[0, 0], [0.46, 0], [0.6, -0.16], [0.76, 0], [1, 0]],
      nod: [[0, LOW], [0.14, 1.1], [0.46, 0.85], [0.76, 0.35], [1, HIGH]],
      toeAhead0: [[0, LOW], [0.18, LOW], [0.46, -0.76], [0.5, -0.76], [0.64, HIGH], [1, HIGH]],
      toeOut0: [[0, LOW], [0.18, LOW], [0.46, 0.13], [0.5, 0.13], [0.64, HIGH], [1, HIGH]],
      toeUp0: [[0, LOW], [0.46, 0], [0.5, 0], [0.57, 0.09], [0.64, 0], [1, HIGH]],
      foot0: [[0, LOW], [0.3, 1.5], [0.46, 1.2], [0.5, 1.2], [0.64, 0], [1, HIGH]],
      toeAhead1: [[0, LOW], [0.18, LOW], [0.46, -0.76], [0.76, -0.76], [0.94, HIGH], [1, HIGH]],
      toeOut1: [[0, LOW], [0.18, LOW], [0.46, 0.13], [0.76, 0.13], [0.94, HIGH], [1, HIGH]],
      toeUp1: [[0, LOW], [0.46, 0], [0.76, 0], [0.85, 0.08], [0.94, 0], [1, HIGH]],
      foot1: [[0, LOW], [0.3, 1.5], [0.46, 1.2], [0.76, 1.2], [0.94, 0], [1, HIGH]],
      handAhead0: [[0, LOW], [0.21, 0.24], [0.52, 0.24], [0.68, 0.16], [0.8, 0.14], [1, HIGH]],
      handOut0: [[0, LOW], [0.21, 0.25], [0.52, 0.25], [0.68, 0.14], [0.8, 0.14], [1, HIGH]],
      handUp0: [[0, LOW], [0.1, 0.09], [0.21, 0], [0.52, 0], [0.68, 0.46], [0.8, 0.52], [1, HIGH]],
      flat0: [[0, 0], [0.2, 1], [0.52, 1], [0.64, 0], [1, 0]],
      handAhead1: [[0, LOW], [0.24, 0.24], [0.64, 0.24], [0.8, 0.2], [1, HIGH]],
      handOut1: [[0, LOW], [0.24, 0.25], [0.64, 0.25], [0.8, 0.2], [1, HIGH]],
      handUp1: [[0, LOW], [0.12, 0.09], [0.24, 0], [0.64, 0], [0.8, 0.42], [1, HIGH]],
      flat1: [[0, 0], [0.23, 1], [0.64, 1], [0.74, 0], [1, 0]],
    }), // prettier-ignore
  },
  /** From the face, back onto the heels and up, or down so: the feet stay where they are. */
  heels: {
    stands: -0.93,
    seconds: 2.7,
    parts: way({
      hipAhead: [[0, LOW], [0.12, LOW], [0.32, 0.66], [0.48, 0.4], [0.64, 0.04], [0.76, -0.1], [1, HIGH]],
      hipUp: [[0, LOW], [0.12, LOW], [0.32, 0.3], [0.48, 0.48], [0.64, 0.38], [0.76, 0.43], [1, HIGH]],
      pelvis: [[0, LOW], [0.12, LOW], [0.32, 1.35], [0.48, 1.32], [0.64, 0.85], [0.76, 0.58], [1, HIGH]],
      chest: [[0, LOW], [0.12, 1.42], [0.32, 1.05], [0.48, 1.3], [0.64, 1.1], [0.76, 0.95], [1, HIGH]],
      roll: [[0, 0], [1, 0]],
      nod: [[0, LOW], [0.14, 1.1], [0.48, 0.85], [0.76, 0.5], [1, HIGH]],
      toeAhead0: [[0, LOW], [0.18, HIGH], [1, HIGH]],
      toeOut0: [[0, LOW], [0.18, HIGH], [1, HIGH]],
      toeUp0: [[0, LOW], [0.18, 0], [1, HIGH]],
      foot0: [[0, LOW], [0.2, 1.4], [0.5, 1.15], [0.62, 0.8], [0.76, 0.1], [1, HIGH]],
      toeAhead1: [[0, LOW], [0.18, HIGH], [1, HIGH]],
      toeOut1: [[0, LOW], [0.18, HIGH], [1, HIGH]],
      toeUp1: [[0, LOW], [0.18, 0], [1, HIGH]],
      foot1: [[0, LOW], [0.2, 1.4], [0.5, 1.15], [0.64, 0.8], [0.78, 0.1], [1, HIGH]],
      handAhead0: [[0, LOW], [0.21, 1.14], [0.46, 1.14], [0.56, 0.64], [0.68, 0.64], [0.8, 0.2], [1, HIGH]],
      handOut0: [[0, LOW], [0.21, 0.25], [0.46, 0.25], [0.56, 0.22], [0.68, 0.22], [0.8, 0.2], [1, HIGH]],
      handUp0: [[0, LOW], [0.1, 0.09], [0.21, 0], [0.46, 0], [0.51, 0.05], [0.56, 0], [0.68, 0], [0.8, 0.45], [1, HIGH]],
      flat0: [[0, 0], [0.2, 1], [0.68, 1], [0.76, 0], [1, 0]],
      handAhead1: [[0, LOW], [0.24, 1.14], [0.5, 1.14], [0.6, 0.6], [0.66, 0.6], [0.8, 0.2], [1, HIGH]],
      handOut1: [[0, LOW], [0.24, 0.25], [0.5, 0.25], [0.6, 0.22], [0.66, 0.22], [0.8, 0.2], [1, HIGH]],
      handUp1: [[0, LOW], [0.12, 0.09], [0.24, 0], [0.5, 0], [0.55, 0.05], [0.6, 0], [0.66, 0], [0.8, 0.45], [1, HIGH]],
      flat1: [[0, 0], [0.23, 1], [0.66, 1], [0.74, 0], [1, 0]],
    }), // prettier-ignore
  },
};

// Somebody who ends on a knee, on their haunches, sitting on the ground or on all fours leaves the way before its end.
const LEAVES = {
  back: { kneel: 0.84, crouch: 0.82, rest: 0.5, crawl: 0.84 },
  face: { kneel: 0.76, crouch: 0.82, rest: 0.56, crawl: 0.5 },
  heels: { kneel: 0.6, crouch: 0.8, rest: 0.66, crawl: 0.5 },
};
const SETTLES = 0.12; // the share of the way before its end in which it goes on into that posture

// Onto a knee, the haunches or all fours, what leaves the way's own course, by the share of the way to that posture.
const ON_A_KNEE = {
  // from the back onto all fours: up to sit, the feet drawn in, and over them onto the hands, as the feet go behind one by one
  'back to crawl': {
    toeAhead0: [[0, LOW], [0.24, LOW], [0.5, 0.2], [0.72, 0.2], [0.92, HIGH], [1, HIGH]],
    toeOut0: [[0, LOW], [0.24, LOW], [0.5, 0.16], [0.72, 0.16], [0.82, 0.24], [1, HIGH]],
    toeUp0: [[0, LOW], [0.24, LOW], [0.5, 0], [0.72, 0], [0.82, 0.05], [0.92, 0], [1, HIGH]],
    foot0: [[0, LOW], [0.24, LOW], [0.5, 0], [0.72, 0.4], [0.92, HIGH], [1, HIGH]],
    toeAhead1: [[0, LOW], [0.2, LOW], [0.42, 0.14], [0.56, 0.14], [0.78, HIGH], [1, HIGH]],
    toeOut1: [[0, LOW], [0.2, LOW], [0.42, 0.16], [0.56, 0.16], [0.67, 0.26], [1, HIGH]],
    toeUp1: [[0, LOW], [0.2, LOW], [0.42, 0], [0.56, 0], [0.67, 0.05], [0.78, 0], [1, HIGH]],
    foot1: [[0, LOW], [0.2, LOW], [0.42, 0], [0.56, 0.4], [0.78, HIGH], [1, HIGH]],
    handAhead0: [[0, LOW], [0.16, LOW], [0.3, -0.42], [0.46, -0.42], [0.66, HIGH], [1, HIGH]],
    handOut0: [[0, LOW], [0.3, 0.3], [0.46, 0.3], [0.66, HIGH], [1, HIGH]],
    handUp0: [[0, LOW], [0.2, 0.08], [0.3, 0], [0.46, 0], [0.56, 0.2], [0.66, 0], [1, HIGH]],
    flat0: [[0, 0], [0.3, 1], [0.46, 1], [0.54, 0], [0.66, 1], [1, 1]],
    handAhead1: [[0, LOW], [0.4, 0.05], [0.58, HIGH], [1, HIGH]],
    handOut1: [[0, LOW], [0.4, 0.24], [0.58, HIGH], [1, HIGH]],
    handUp1: [[0, LOW], [0.4, 0.3], [0.58, 0], [1, HIGH]],
    flat1: [[0, 0], [0.44, 0], [0.58, 1], [1, 1]],
    hipUp: [[0, LOW], [0.24, 0.115], [0.5, 0.13], [0.66, 0.3], [0.85, HIGH], [1, HIGH]],
    chest: [[0, LOW], [0.2, -0.9], [0.4, -0.1], [0.58, 0.85], [0.85, HIGH], [1, HIGH]],
  }, // prettier-ignore
  // from the back both feet are set down under the body first, and one goes behind as its knee comes down
  'back to kneel': {
    toeAhead1: [[0, LOW], [0.28, LOW], [0.6, 0.12], [0.8, 0.12], [1, HIGH]],
    toeUp1: [[0, LOW], [0.28, LOW], [0.46, 0.04], [0.6, 0], [0.8, 0], [0.9, 0.05], [1, HIGH]],
    foot1: [[0, LOW], [0.28, LOW], [0.6, 0], [0.8, 0.35], [1, HIGH]],
    toeOut1: [[0, LOW], [0.28, LOW], [0.6, 0.14], [0.76, 0.14], [0.9, 0.24], [1, HIGH]],
    hipUp: [[0, LOW], [0.24, 0.115], [0.5, 0.12], [0.64, 0.2], [0.8, 0.5], [1, HIGH]],
  }, // prettier-ignore
  // from the face the foot that is to stand stays behind until the hands are off the ground
  'heels to kneel, heels to crouch': {
    toeAhead0: [[0, LOW], [0.3, -0.12], [0.62, -0.12], [1, HIGH]],
    toeUp0: [[0, LOW], [0.3, 0], [0.62, 0], [0.8, 0.04], [1, HIGH]],
    foot0: [[0, LOW], [0.33, 1.4], [0.62, 1.2], [0.85, 0.3], [1, HIGH]],
    toeOut0: [[0, LOW], [0.3, 0.13], [0.62, 0.13], [0.8, 0.24], [1, HIGH]],
    hipUp: [[0, LOW], [0.2, LOW], [0.5, 0.3], [0.7, 0.5], [1, HIGH]],
  }, // prettier-ignore
};

function leaveAt({ at, of }, end) {
  const keys = [];
  for (let i = 0; i < at.length; i++) if (at[i] < end - SETTLES) keys.push([at[i] / end, of[i]]);
  keys.push([1, HIGH]);
  return { at: Float64Array.from(keys, key => key[0]), of: Float64Array.from(keys, key => key[1]) };
}

/**
 * Every way between lying and another posture, by how the body lies (`back`, `face`, or `heels`: from the face, with the feet where
 * they are) and, where it does not end standing, the posture: `'back to kneel'`. Each has `parts` (a course for each of `PARTS`),
 * `stands` (how far ahead of the lying hips it comes to stand, figure units), `seconds`, and `share`, how much of the whole way it is.
 */
export const GROUND_WAYS = {};
for (const [name, whole] of Object.entries(WHOLE)) {
  GROUND_WAYS[name] = { ...whole, share: 1 };
  for (const [posture, end] of Object.entries(LEAVES[name]))
    GROUND_WAYS[`${name} to ${posture}`] = {
      stands: whole.stands,
      seconds: whole.seconds * end,
      share: end,
      parts: whole.parts.map(part => leaveAt(part, end)),
    };
}
for (const [names, own] of Object.entries(ON_A_KNEE))
  for (const name of names.split(', ')) {
    const { parts } = GROUND_WAYS[name],
      kneels = way(own);
    for (const part of Object.keys(own)) parts[AT[part]] = kneels[AT[part]];
  }
Object.freeze(GROUND_WAYS);
