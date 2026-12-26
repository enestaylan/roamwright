/**
 * What a horse's head has beside its skin (animal-horse-body.js): the eyes in the sockets the skull leaves for them (a withered
 * horse's are empty), and the ears.
 *
 * @level part
 * @module
 */

import { cross } from '../../math/numbers/vectors.js';
import { EYE_TAG } from './animal-skin.js';
import { coatTag } from './coat-tags.js';
import { MEALY, SLEEK } from './animal-horse-coat.js';
import { horseEar } from './animal-horse-ear.js';
import { squareTo } from './creature-body.js';
import { levelOf, lidHinge, socketEye } from './creature-eye.js';
import { wayOn } from './head-frame.js';
import { EYE } from './horse-landmarks.js';
import { muzzle } from './animal-horse-muzzle.js';
import { veins, whiskers } from './animal-horse-skin-lines.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';

const SEGMENTS = [6, 12, 20],
  EAR_LAY = 2.2, // its hair lies from the root to the tip
  LOOSE = 0.42; // the tag of long hair

// Where an eye sits, as `socketEye` and `lidHinge` take it: the ball looks out to the side and a little forward and down; its brow is towards the poll and
// out from the face.
function eyeSet(build, head, way, side) {
  const face = way(side * 0.93, 0.24, 0.22),
    set = { side, face, up: squareTo(way(side * -0.12, 0.96, -0.28), face) };
  return {
    ...set,
    at: head(side * (EYE[0] - 0.0178), EYE[1], EYE[2]),
    r: 0.0212 * build.head,
    level: levelOf(set),
    open: [0.9, 0.46, 0.42],
    droop: 0.16,
    tilt: -0.08,
  };
}

/**
 * What the bones of the eyes are set by (`hangEyes` of geometry/animals/creature-eye.js), left and right; null for a withered horse, which has none.
 *
 * @param {object} build The build.
 * @param {Function} head The head's frame (`headFrame`).
 * @returns {{ at: number[], look: number[], lid: { at: number[], axis: number[], shut: number } }[] | null} In withers heights.
 */
function horseEyes(build, head) {
  if (build.withered) return null;
  const way = wayOn(head);
  return [-1, 1].map(side => {
    const set = eyeSet(build, head, way, side);
    return { at: set.at, look: set.face, lid: lidHinge(set) };
  });
}

/**
 * @param {import('../builder/builder.js').GB} builder The horse being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.build Its build.
 * @param {object} options.coat
 * @param {number} options.detail The detail.
 * @param {Function} options.head The head's frame (`headFrame`).
 * @param {object} options.field The body's field, and
 * @param {(p: number[], n: number[]) => number[]} options.skin the coat at a point of it: the lids run out into both.
 * @returns {Generator<void, void>} In steps (runtime/frames/in-steps.js): each piece is sought out on the field.
 */
function* face(builder, { build, coat, detail, head, field, skin }) {
  const k = build.head,
    way = wayOn(head);
  if (detail > 0) yield* muzzle(builder, { field, head, size: k, detail, skin }); // from afar the skin's own dark hollows do
  if (detail > 1) {
    if (!build.withered) yield* veins(builder, { field, head, size: k, skin, much: 1 + (build.face?.dry ?? 0) });
    whiskers(builder, field, head, k, coat.points);
  }
  for (const side of [1, -1]) {
    yield;
    if (!build.withered)
      socketEye(builder, {
        ...eyeSet(build, head, way, side),
        field,
        skin,
        reach: 1.38,
        sink: 0.07,
        inset: 0.17,
        settle: detail > 1 ? 1 : 1.8, // the coarser net lies further under
        iris: 0.97,
        irisColour: [0.013, 0.0065, 0.004],
        pupil: [0.44, 0.22],
        edge: [0.012, 0.0095, 0.009],
        glint: [0.42, 0.46, 0.52],
        wet: EYE_TAG,
        margin: 1.2,
        bone: BONE.head,
        ballBone: side > 0 ? BONE.eyeR : BONE.eyeL,
        lidBone: side > 0 ? BONE.lidR : BONE.lidL,
        segments: SEGMENTS[detail],
        lashes: detail === 2 ? 0.52 : 0,
        lashTag: LOOSE,
        lashTo: 0.54,
      });
    // the ears stand on the poll, their hollow turned forward and out
    const up = way(side * 0.14, 0.78, -0.6),
      front = squareTo(way(side * 0.62, 0.62, 0.7), up),
      height = 0.1 * build.ear * k,
      outer = coat.body.map((v, i) => v * 0.8 + coat.points[i] * 0.2),
      own = coat.shared; // its colours are shares: no light or dark of them can be made here
    horseEar(
      builder,
      {
        base: head(side * 0.03, 0.027, 0.014),
        up,
        front,
        inward: cross(front, up).map(v => v * -side),
        height,
        width: 0.047 * k * Math.min(1.3, build.ear),
        outer,
        rim: coat.points,
        inner: coat.mealy ? MEALY : own ? outer : outer.map(v => v * 0.8 + 0.03),
        deep: own ? coat.points : outer.map(v => v * 0.12),
        tag: detail > 1 ? coatTag(EAR_LAY) : SLEEK,
        loose: LOOSE,
        bone: side > 0 ? BONE.earR : BONE.earL,
        way: side,
      },
      detail,
    );
  }
}

export { face, horseEyes };
