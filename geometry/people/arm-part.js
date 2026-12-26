/**
 * An arm by itself, bare, from the shoulder to the wrist: the arm of the sculpted body everybody in the engine has, of any skin, size, age,
 * build and length, straight or bent at the elbow. A hand stands on its wrist and takes on its form there, so that the two are one skin.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { assemble } from 'roamwright/geometry/builder/assemble.js';
 * import { arm } from 'roamwright/geometry/people/arm-part.js';
 * import { hand } from 'roamwright/geometry/people/hand-part.js';
 *
 * const into = new GeometryBuilder(),
 *   { wrist } = arm(into, { skin: 0x3f6fae, bend: 0.6 }); // a blue arm, bent
 * hand(into, { skin: 0x3f6fae, at: wrist.at, fits: wrist }); // and its hand
 * // the same as a recipe, told once
 * assemble(into, { arm: { part: arm, bend: 0.6 }, hand: { part: hand, on: 'arm.wrist' } }, { skin: 0x3f6fae });
 * ```
 *
 * @level part
 * @need an arm, with a hand on it
 * @module
 */
import { Matrix4 } from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { FOREARM, FORE_L, HAND_L, ROOT, SHOULDERS, UPPER_ARM } from '../bodies/figure-bones.js';
import { builderOf } from '../props/craft.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { armShare, createBuild, downArm, shares } from './body-build.js';
import { NEAR_NET, bodyNet } from './body-net.js';
import { closeRim } from './close-rim.js';
import { cutMesh, meshNormals, openEdges } from './cloth-cut.js';
import { thinned } from './garment-finish.js';
import { handSizeAt } from './hand-part.js';
import { JOINT, narrowedArm, turnedRound, wristOf } from './hand-skin.js';

const LEFT = [1, 0.3, 0.1], // what share of its triangles it keeps, by the level of detail
  ENDS = 0.632, // how far down the sculpted arm it ends, inside the hand (metres)
  SIDE = -1, // the side of the sculpted body it is cut from: a right arm, whose bones are called left there (figure-hands.js)
  ROUNDED = 0.012, // how far the middle of its closed end stands out toward the body (metres)
  WRIST = { wide: 0.0504, deep: 0.0356 }, // of a common one, where the skin about it is not known
  cuts = new Map(); // the arm cut from the sculpted body, for a man's and a woman's and each level of detail: six at most

// The sculpted arm as it is cut: its points, its triangles, and the bones each point follows.
function cutArm(fem, detail) {
  const name = `${fem} ${detail}`;
  if (!cuts.has(name)) {
    const inside = (x, y) => (x * SIDE <= 0 ? -1 : Math.min(armShare(x, y, fem) - 0.5, ENDS - downArm(x, y, fem))),
      whole = cutMesh(bodyNet('body', fem, NEAR_NET), inside),
      { at, index } = detail ? thinned(whole, LEFT[detail], fem, true) : whole;
    cuts.set(name, { at, index, bones: Array.from({ length: at.length / 3 }, (_, i) => shares(at[i * 3], at[i * 3 + 1], fem, true)) });
  }
  return cuts.get(name);
}

// The share a bone has in a list of bones and shares.
function shareOf(list, bone) {
  for (let k = 0; k < list.length; k += 2) if (list[k] === bone) return list[k + 1];
  return 0;
}

// How far along an arm of these lengths a point lies that is so far down the sculpted one: past the wrist it is drawn out no more.
function drawnOut(down, upper, lower) {
  if (down <= 0) return down;
  if (down < UPPER_ARM) return (down * upper) / UPPER_ARM;
  return down < -JOINT ? upper + ((down - UPPER_ARM) * lower) / FOREARM : upper + lower + down + JOINT;
}

// How far round from the palm's side toward the thumb a form of the wrist reaches at its widest, across and in depth.
function measured(round) {
  let [wide, deep] = [0, 0];
  round.forEach((far, k) => {
    const turn = ((k + 0.5) / round.length) * 2 * Math.PI;
    deep = Math.max(deep, far * Math.abs(Math.cos(turn)));
    wide = Math.max(wide, far * Math.abs(Math.sin(turn)));
  });
  return { wide: 2 * wide, deep: 2 * deep };
}

/**
 * An arm. It hangs from its shoulder's joint along +z, the back of the hand up (+y); a right arm bends at the elbow toward +x, where its thumb is.
 *
 * `skin` is its colour. `size` is times a grown one's, and by itself what it is at that `age` in years; `build`, `muscle` and `gaunt` (starved)
 * make it thicker or thinner, `fem` a woman's. `long` is how far it is from the shoulder to the elbow and from there to the wrist, before
 * `size`. `bend` is how far the elbow is bent, in radians.
 *
 * On a skeleton: `bone` moves the upper arm, `fore` the forearm, `palm` the hand and `chest` what the shoulder grows out of; those not named
 * go with the one above. `bears` is how many times larger the skeleton makes the hand's bone, as the hand is told too.
 *
 * Its open end at the shoulder is closed, for a doll or a statue, and lies hidden in whatever body it stands on.
 *
 * Joints: `shoulder`; `elbow`; and `wrist`, where a hand stands, with the form of the skin there as `round`.
 */
export const arm = definePart(
  'arm',
  {
    skin: [0xb98463],
    side: ['right'],
    size: [null, 0.1, 40, 'times'],
    build: [1, 0.6, 2, 'times'],
    age: [30, 0, 120, 'years'],
    fem: [false],
    muscle: [0, 0, 1],
    gaunt: [0, 0, 1],
    long: [[UPPER_ARM, FOREARM]],
    bend: [0, 0, 2.4, 'radians'],
    fore: [null],
    palm: [null],
    chest: [null],
    bears: [1, 0.1, 40, 'times'],
  },
  (given, own) => {
    const into = builderOf(given, 'cloth'), // skin, in a kit or a room, is as matt as cloth
      laid = given.box ? null : into.M;
    const { side, build, age, bend, bears, bone } = own;
    if (side !== 'left' && side !== 'right') throw new Error(`arm: side is "${side}", and may be "left" or "right"`);
    const way = side === 'left' ? -1 : 1, // which way along x it bends
      fem = own.fem ? 1 : 0,
      size = own.size ?? handSizeAt(age),
      [upper, lower] = own.long,
      skin = Array.isArray(own.skin) ? own.skin : C(own.skin),
      { at: sculpted, index, bones } = cutArm(fem, own.detail),
      body = createBuild({ w: build, fem, gaunt: own.gaunt, muscle: own.muscle, bony: 0 }),
      hung = body.hung(body.stood(body.shaped(sculpted, true), bones), bones),
      round = wristOf({ at: hung, bones }, SIDE, body.sx),
      count = bones.length,
      at = new Float64Array(count * 3),
      [sin, cos] = [Math.sin(bend), Math.cos(bend)],
      point = [0, 0, 0];
    // out of the bound body into the arm's own frame, as long as it is to be, and bent as a skeleton bends it
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < 3; k++) point[k] = hung[i * 3 + k];
      narrowedArm(point, body.sx, bears, !own.detail);
      const x = point[2],
        y = SIDE * point[0] - body.sx,
        beyond = drawnOut(SHOULDERS - point[1], upper, lower) - upper, // past the elbow
        turned = shareOf(bones[i], FORE_L) + shareOf(bones[i], HAND_L);
      at[i * 3] = way * size * lerp(x, cos * x + sin * beyond, turned);
      at[i * 3 + 1] = size * y;
      at[i * 3 + 2] = size * (upper + lerp(beyond, cos * beyond - sin * x, turned));
    }
    const corners = way < 0 ? turnedRound(Array.from(index)) : index,
      normal = meshNormals(at, corners),
      from = into.count / 3,
      fore = own.fore ?? bone,
      palm = own.palm ?? fore,
      chest = own.chest ?? bone,
      boneOf = (list, k) => {
        const named = list[k];
        return named === ROOT ? chest : named === FORE_L ? fore : named === HAND_L ? palm : bone;
      },
      put = (i, facing) => {
        const list = bones[i];
        into.raw(
          at[i * 3],
          at[i * 3 + 1],
          at[i * 3 + 2],
          ...facing,
          ...skin,
          boneOf(list, 0),
          boneOf(list, list.length > 2 ? 2 : 0),
          list.length > 2 ? list[1] / (list[1] + list[3]) : 1,
        );
      };
    into.M = laid ? laid.clone().multiply(own.at ?? new Matrix4()) : own.at;
    for (let i = 0; i < count; i++) put(i, normal.subarray(i * 3, i * 3 + 3));
    into.triangles(from, Uint32Array.from(corners));
    const highest = loop => loop.reduce((sum, i) => sum + at[i * 3 + 2], 0) / loop.length,
      [shoulder] = openEdges(corners).sort((a, b) => highest(a) - highest(b));
    closeRim(into, at, shoulder, {
      put,
      middle: (place, facing) => into.raw(...place, ...facing, ...skin, chest),
      rounded: ROUNDED,
    });
    into.M = laid;

    const elbow = jointAt({ at: own.at, bone: fore }, size * upper, undefined, undefined, new Matrix4().makeRotationY(way * bend)),
      form = round?.map(far => far * size),
      { wide, deep } = form ? measured(form) : { wide: WRIST.wide * size, deep: WRIST.deep * size };
    return {
      shoulder: { at: own.at ?? new Matrix4(), wide: 0.12 * size, deep: 0.12 * size, bone },
      elbow,
      wrist: { ...jointAt({ at: elbow.at, bone: palm }, size * lower, wide, deep), round: form ?? null },
    };
  },
);
