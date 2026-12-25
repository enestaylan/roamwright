/**
 * A leg by itself, bare, from the hip to the ankle: the leg of the sculpted body everybody in the engine has, of any skin, size, build and length,
 * straight or bent at the knee. A foot stands under its ankle and takes on its form there, so that the two are one skin.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { assemble } from 'roamwright/geometry/builder/assemble.js';
 * import { foot } from 'roamwright/geometry/people/foot-part.js';
 * import { leg } from 'roamwright/geometry/people/leg-part.js';
 *
 * const into = new GeometryBuilder(),
 *   { ankle } = leg(into, { skin: 0x3f6fae, bend: 0.4 }); // a blue leg, bent
 * foot(into, { skin: 0x3f6fae, at: ankle.at, fits: ankle }); // and its foot
 * // the same as a recipe, told once
 * assemble(into, { leg: { part: leg, bend: 0.4 }, foot: { part: foot, on: 'leg.ankle' } }, { skin: 0x3f6fae });
 * ```
 *
 * @level part
 * @need a leg, with a foot on it
 * @module
 */
import { Matrix4 } from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { HIPS, LEG_L, SHANK, SHIN_L, THIGH } from '../bodies/figure-bones.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { createBuild, shares } from './body-build.js';
import { NEAR_NET, bodyNet } from './body-net.js';
import { closeRim } from './close-rim.js';
import { cutMesh, meshNormals, openEdges } from './cloth-cut.js';
import { SHIN, ankleHeight } from './foot-place.js';
import { thinned } from './garment-finish.js';
import { turnedRound } from './hand-skin.js';
import { endAt } from './limb-end.js';

const LEFT = [1, 0.3, 0.1], // what share of its triangles it keeps, by the level of detail
  SIDE = -1, // the side of the sculpted body it is cut from: a right leg, whose bones are called left there (figure-hands.js)
  GROIN = [HIPS - 0.13, 0.95], // it is cut off along the groin: how high that is at the middle of the body, and how much higher for each metre out
  OUT = 0.28, // metres out from the middle, between the thigh and the hand that hangs beside it
  ENDS = ankleHeight(1, 1), // the height over the sole at which the foot takes over
  INTO = 0.003, // and how far it goes on into the foot
  ROUNDED = 0.03, // how far the middle of its closed end stands out toward the body (metres)
  cuts = new Map(); // the leg cut from the sculpted body, for a man's and a woman's and each level of detail: six at most

// The sculpted leg as it is cut: its points, its triangles, and the bones each point follows.
function cutLeg(fem, detail) {
  const name = `${fem} ${detail}`;
  if (!cuts.has(name)) {
    const inside = (x, y) => Math.min(x * SIDE, OUT - x * SIDE, GROIN[0] + GROIN[1] * Math.abs(x) - y, y - ENDS + INTO),
      whole = cutMesh(bodyNet('body', fem, NEAR_NET), inside),
      { at, index } = detail ? thinned(whole, LEFT[detail], fem, true) : whole;
    cuts.set(name, { at, index, bones: Array.from({ length: at.length / 3 }, (_, i) => shares(at[i * 3], at[i * 3 + 1], fem, true)) });
  }
  return cuts.get(name);
}

// How far along a leg of these lengths a point lies that is so far down the sculpted one: past the ankle it is drawn out no more.
function drawnOut(down, upper, lower) {
  if (down <= 0) return down;
  if (down < THIGH) return (down * upper) / THIGH;
  return down < THIGH + SHANK ? upper + ((down - THIGH) * lower) / SHANK : upper + lower + down - THIGH - SHANK;
}

/**
 * A leg. It hangs from its hip's joint along +z, its front up (+y); of a right leg +x is the inner side, where the great toe is. It bends at the
 * knee toward -y.
 *
 * `skin` is its colour. `size` is times a grown man's; `build`, `muscle` and `gaunt` (starved) make it thicker or thinner, `fem` a woman's. `long` is
 * how far it is from the hip to the knee and from there to the ankle, before `size`. `bend` is how far the knee is bent, in radians.
 *
 * On a skeleton (geometry/bodies/skeleton.js): `bone` moves the thigh, `shin` the shin and `hips` what the thigh grows out of; those not named go with the
 * thigh.
 *
 * Its open end at the hip is closed, for a doll or a statue, and lies hidden in whatever body it stands on.
 *
 * Joints: `hip`; `knee`; and `ankle`, where a foot hangs as it is made, upright and its toes to the leg's front, with the form of the skin there as
 * `round`.
 */
export const leg = definePart(
  'leg',
  {
    skin: [0xb98463],
    side: ['right'],
    size: [1, 0.1, 40, 'times'],
    build: [1, 0.6, 2, 'times'],
    fem: [false],
    muscle: [0, 0, 1],
    gaunt: [0, 0, 1],
    long: [[THIGH, SHANK]],
    bend: [0, 0, 2.4, 'radians'],
    shin: [null],
    hips: [null],
  },
  (into, own) => {
    const { side, build, bend, bone, size } = own;
    if (side !== 'left' && side !== 'right') throw new Error(`leg: side is "${side}", and may be "left" or "right"`);
    const way = side === 'left' ? -1 : 1, // which way along x its inner side is
      fem = own.fem ? 1 : 0,
      [upper, lower] = own.long,
      skin = Array.isArray(own.skin) ? own.skin : C(own.skin),
      { at: sculpted, index, bones } = cutLeg(fem, own.detail),
      body = createBuild({ w: build, fem, gaunt: own.gaunt, muscle: own.muscle, bony: 0 }),
      stood = body.shaped(sculpted, true),
      end = endAt({ at: stood, index }, ENDS, SIDE),
      middle = SIDE * body.lx, // where the leg's joints stand across the body
      count = bones.length,
      at = new Float64Array(count * 3),
      [sin, cos] = [Math.sin(bend), Math.cos(bend)],
      shinOf = list => list.reduce((sum, name, k) => (k % 2 === 0 && name === SHIN_L ? sum + list[k + 1] : sum), 0);
    // out of the bound body into the leg's own frame, as long as it is to be, and bent as a skeleton bends it
    for (let i = 0; i < count; i++) {
      const front = stood[i * 3 + 2],
        beyond = drawnOut(HIPS - stood[i * 3 + 1], upper, lower) - upper, // past the knee
        turned = shinOf(bones[i]);
      at[i * 3] = way * size * (stood[i * 3] - middle);
      at[i * 3 + 1] = size * lerp(front, cos * front - sin * beyond, turned);
      at[i * 3 + 2] = size * (upper + lerp(beyond, cos * beyond + sin * front, turned));
    }
    const corners = way < 0 ? turnedRound(Array.from(index)) : index,
      normal = meshNormals(at, corners),
      from = into.count / 3,
      shin = own.shin ?? bone,
      hips = own.hips ?? bone,
      boneOf = name => (name === SHIN_L ? shin : name === LEG_L ? bone : hips),
      put = (i, facing) => {
        const list = bones[i],
          two = list.length > 2;
        into.raw(...at.subarray(i * 3, i * 3 + 3), ...facing, ...skin, boneOf(list[0]), boneOf(list[two ? 2 : 0]), two ? list[1] / (list[1] + list[3]) : 1); // prettier-ignore
      };
    into.M = own.at;
    for (let i = 0; i < count; i++) put(i, normal.subarray(i * 3, i * 3 + 3));
    into.triangles(from, Uint32Array.from(corners));
    const highest = loop => loop.reduce((sum, i) => sum + at[i * 3 + 2], 0) / loop.length,
      [top] = openEdges(corners).sort((a, b) => highest(a) - highest(b));
    closeRim(into, at, top, {
      put,
      middle: (place, facing) => into.raw(...place, ...facing, ...skin, hips),
      rounded: ROUNDED,
    });
    into.M = null;

    const knee = jointAt({ at: own.at, bone: shin }, size * upper, undefined, undefined, new Matrix4().makeRotationX(bend)),
      { x, z, wide, deep, round } = end ?? { x: middle, z: 0, ...SHIN, round: null },
      // a foot hangs upright: its up is back along the shin, and its toes go to the leg's front
      ankle = knee.at
        .clone()
        .multiply(new Matrix4().makeTranslation(way * size * (x - middle), size * z, size * (drawnOut(HIPS - ENDS, upper, lower) - upper)))
        .multiply(new Matrix4().makeRotationX(-Math.PI / 2));
    return {
      hip: { at: own.at ?? new Matrix4(), wide: clamp(0.17 * build, 0.1, 0.4) * size, deep: 0.17 * size, bone },
      knee,
      ankle: { at: ankle, wide: wide * size, deep: deep * size, bone: shin, round: round?.map(far => far * size) ?? null },
    };
  },
);
