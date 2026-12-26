/**
 * A hand by itself: the one sculpted hand everybody in the engine has, of any skin, size, age and build, with two to six fingers, at rest
 * or closed on what it holds. A statue, a puppet, a glove on a shelf or a people of one's own takes it as it is; the bodies of the engine's
 * own people end in it too (figure-hands.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hand } from 'roamwright/geometry/people/hand-part.js';
 * import { haft } from 'roamwright/geometry/props/tool-parts.js';
 *
 * const into = new GeometryBuilder();
 * hand(into, { skin: 0x3f6fae }); // a blue hand
 * const { held } = hand(into, { skin: 0x3f6fae, grip: 0.0145, side: 'left' }); // closed on a stick 29 mm thick, whose middle is at held.at
 * haft(into, { at: held.at });
 * ```
 *
 * @level part
 * @need a hand, empty or round what it holds
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { HAND_JOINTS, flatPose, handOf, pointPose, slackPose, spreadPose, tapPose } from '../../motion/people/figure-fingers.js';
import { EARED, cradlePose, gripMiddle, shutPose } from '../../motion/people/hand-grasp.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { builderOf } from '../props/craft.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { handGirth } from './figure-limbs.js';
import { FINGERS, chainOf } from './hand-bones.js';
import { handScars, scarColour } from './hand-scars.js';
import { JOINT, handKind, handSkin, turnedRound } from './hand-skin.js';
import { ovalEnd } from './limb-end.js';
import { handColour, nailColour } from './limb-colour.js';

const FINENESS = ['near', 'far', 'light'], // by the level of detail
  RINGED = [0.027, 0.0315], // from where to where down a finger from its knuckle a ring lies on it (metres),
  RING_REACH = 0.0115, //      and how far to each side of its bone
  WRIST = { wide: 0.0504, deep: 0.0356 }, // of a common arm where it meets the hand
  PALM = [0.0135, 0.055], // the middle of the palm: how far out its skin is, and how far from the wrist
  FINGER = 0.0145, // how thick a finger's end is
  // How large a hand is at an age, beside a grown one: years, times
  GROWS = [
    [0, 0.34],
    [2, 0.57],
    [5, 0.68],
    [8, 0.77],
    [12, 0.89],
    [16, 0.98],
    [18, 1],
  ],
  CHILD = [12, 17]; // the years over which a child's hand becomes a grown one's
/** The years over which a grown person ages. */
const AGES = [20, 80];

/**
 * How large a hand is at an age, beside a grown one's.
 * @param {number} years
 * @returns {number}
 */
function handSizeAt(years) {
  const next = GROWS.findIndex(([age]) => age > years);
  if (next < 0) return 1;
  const [[from, small], [to, large]] = [GROWS[next - 1], GROWS[next]];
  return lerp(small, large, (years - from) / (to - from));
}

/**
 * The years that a look of figure-body.js means by its age.
 * @param {number} age - 0 in youth to 1 in great age.
 * @param {boolean} [child=false] - Whether it is a child, of no given age.
 * @returns {number} For a part's `age`.
 */
const yearsOf = (age, child) => (child ? CHILD[0] : lerp(...AGES, clamp(age, 0, 1)));

const colourOf = color => (Array.isArray(color) ? color : C(color)); // (the engine's own bodies have theirs worked out already)

// How the fingers lie, by the name of a grip or the radius of what it is closed on.
const GRIPS = {
  slack: (of, seed) => slackPose(of, mulberry32(seed)()),
  open: of => of.open,
  flat: of => flatPose(of),
  spread: of => spreadPose(of),
  point: of => pointPose(of, 1),
  tap: of => tapPose(of),
  cradle: of => cradlePose(of),
  listen: of => cradlePose(of, EARED),
};
function poseOf(of, grip, larger, seed) {
  if (typeof grip === 'number') return shutPose(of, grip, larger);
  if (typeof grip === 'object') return grip;
  if (!Object.hasOwn(GRIPS, grip))
    throw new Error(`hand: there is no grip "${grip}". It takes ${Object.keys(GRIPS).join(', ')}, or a radius.`);
  return GRIPS[grip](of, seed);
}

// The colour of each point under a ring, by its number.
function ringed(rings, of, made) {
  const under = new Map();
  rings.forEach((ring, finger) => {
    if (ring === null || ring === undefined || finger >= of.fingers) return;
    const colour = colourOf(ring),
      [, high, beside] = of.root[finger];
    for (let i = 0; i < made.rest.length / 3; i++) {
      const down = high - made.rest[i * 3 + 1];
      if (down > RINGED[0] && down < RINGED[1] && Math.abs(made.rest[i * 3 + 2] - beside) < RING_REACH) under.set(i, colour);
    }
  });
  return under;
}

const _x = new Vector3(),
  _y = new Vector3(),
  _z = new Vector3();
// A joint of the hand, from places and ways in its own frame: `out` is its +z, `up` as near its +y as may be.
function jointOn(frame, scale, bone, at, out, up, wide, deep) {
  _z.set(...out).normalize();
  _x.set(...up)
    .cross(_z)
    .normalize();
  _y.copy(_z).cross(_x);
  const own = new Matrix4().makeBasis(_x, _y, _z).setPosition(at[0] * scale, at[1] * scale, at[2] * scale);
  return { at: frame ? own.premultiply(frame) : own, wide: wide * scale, deep: deep * scale, bone };
}

/**
 * A hand. It goes out from its wrist along +z, the back of it up (+y); a right hand's thumb lies toward +x.
 *
 * `skin` and `nail` are its colours (a nail's is worked out from the skin if not said). `size` is times a grown one's, and by itself what it
 * is at that `age` in years; `build` makes it heavier as it does its owner's arms, `fem` narrower. `fingers` stand beside the thumb, whose
 * bones are `joints` long (metres). `grip` is 'slack', 'open', 'flat', 'spread', 'point', 'tap', 'cradle' or 'listen' (a telephone), the radius
 * of what it is closed on in metres, or a pose of your own (motion/people/figure-fingers.js). `scars` lie on its back by `seed`, and `rings` are
 * colours by finger from the first. On an arm it takes the form of its end (`fits`,
 * whose `round` is that form by which way round it is, where the arm says it: arm-part.js).
 *
 * On a skeleton: `bone` moves it, `fore` is the bone of the arm above it, `first` the first of its fingers' bones where they have any, and
 * `bears` how many times larger that skeleton makes the bone. `tapers` is how much the arm narrows toward it, metres a metre; `fineness` is
 * one of hand-form.js's in place of the one that goes with `detail`.
 *
 * Joints: `wrist`; `palm`, out of the palm; `held`, the middle of what it holds, which lies along +z toward the thumb; `fingers`, their ends,
 * a list; and `thumb`, its end.
 */
export const hand = definePart(
  'hand',
  {
    skin: [0xb98463],
    nail: [null],
    side: ['right'],
    grip: ['slack'],
    size: [null, 0.1, 40, 'times'],
    build: [1, 0.6, 2, 'times'],
    age: [30, 0, 120, 'years'],
    fem: [false],
    fingers: [FINGERS.usual, FINGERS.least, FINGERS.most],
    joints: [HAND_JOINTS],
    scars: [0, 0, 12],
    rings: [null],
    fore: [null],
    first: [null],
    bears: [1, 0.1, 40, 'times'],
    tapers: [0, 0, 1],
    fineness: [null],
  },
  (given, own) => {
    const into = builderOf(given, 'cloth'), // skin, in a kit or a room, is as matt as cloth
      laid = given.box ? null : into.M;
    const { side, grip, build, age, fem, seed, detail, fits, bears, bone } = own;
    if (side !== 'left' && side !== 'right') throw new Error(`hand: side is "${side}", and may be "left" or "right"`);
    const left = side === 'left',
      way = left ? -1 : 1, // which way along x the thumb is
      of = handOf(own.joints, own.fingers),
      scale = (own.size ?? handSizeAt(age)) * handGirth(build),
      pose = poseOf(of, grip, scale, seed),
      skin = colourOf(own.skin),
      nail = own.nail === null ? nailColour(skin) : colourOf(own.nail),
      frame = scale === 1 ? own.at : (own.at ?? new Matrix4()).clone().scale(new Vector3(scale, scale, scale)),
      made = handSkin(
        of,
        { palm: bone, first: own.first ?? undefined, fore: own.fore, pose },
        {
          fineness: own.fineness ?? FINENESS[detail],
          kind: handKind({ fem, age: clamp((age - AGES[0]) / (AGES[1] - AGES[0]), 0, 1), child: sstep(CHILD[1], CHILD[0], age) }),
          wrist: fits?.round ?? (fits?.wide ? ovalEnd(fits.deep / 2, fits.wide / 2) : null),
          tapers: own.tapers,
          larger: bears,
          scale,
        },
      ),
      scars = detail || !own.scars ? [] : handScars(made, own.scars, seed),
      under = detail || !own.rings ? null : ringed(own.rings, of, made),
      tone = [0, 0, 0],
      // out of the arm's frame: its u is toward the palm (here -y), its v up the arm (-z), its z toward the thumb
      point = ({ at, normal }, i, colour, bones) =>
        into.raw(
          way * at[i + 2],
          -at[i],
          JOINT - at[i + 1],
          way * normal[i + 2],
          -normal[i],
          -normal[i + 1],
          ...colour,
          bones[0],
          bones[2] ?? bones[0],
          bones.length > 2 ? bones[1] / (bones[1] + bones[3]) : 1,
        ),
      // some of its skin in one go: `colour(i)` and `bones(i)` of each point
      piece = (mesh, colour, bones) => {
        const from = into.count / 3;
        for (let i = 0; i < mesh.at.length / 3; i++) point(mesh, i * 3, colour(i), bones(i));
        into.triangles(from, Uint32Array.from(left ? turnedRound(mesh.index) : mesh.index));
      };
    into.M = laid ? laid.clone().multiply(frame ?? new Matrix4()) : frame;
    piece(
      made,
      i => under?.get(i) ?? handColour(skin, made.flush[i], made.facing[i * 3], made.rest[i * 3 + 1], tone),
      i => made.bones[i],
    );
    for (const plate of made.nails)
      piece(
        plate,
        () => nail,
        () => plate.bones,
      );
    const healed = scars.length ? scarColour(skin) : null;
    for (const scar of scars)
      piece(
        scar,
        () => healed,
        i => scar.bones[i],
      );
    into.M = laid;

    const placed = ([u, v, z]) => [way * z, -u, JOINT - v],
      going = ([u, v, z]) => [way * z, -u, -v],
      onto = (...told) => jointOn(own.at, scale, bone, ...told),
      // the end of a finger, or of the thumb
      endOf = chain => {
        const { first, bones } = chainOf(of, chain),
          end = [...of.root[chain]];
        for (let i = first; i < first + bones; i++) for (let k = 0; k < 3; k++) end[k] += pose.way[i * 3 + k] * of.length[i];
        const last = first + bones - 1,
          joint = onto(placed(end), going(pose.way.subarray(last * 3, last * 3 + 3)), [0, 1, 0], FINGER, FINGER);
        return own.first === null ? joint : { ...joint, bone: own.first + last };
      },
      radius = typeof grip === 'number' ? grip : 0;
    return {
      wrist: { at: own.at ?? new Matrix4(), wide: fits?.wide ?? WRIST.wide * scale, deep: fits?.deep ?? WRIST.deep * scale, bone },
      palm: onto([0, -PALM[0], PALM[1]], [0, -1, 0], [0, 0, 1], 0.07, 0.07),
      held: {
        ...onto(placed(gripMiddle(radius, scale, [])), [way, 0, 0], [0, 0, -1], 1, 1),
        wide: 2 * radius,
        deep: 2 * radius,
      },
      fingers: Array.from({ length: of.fingers }, (_, finger) => endOf(finger)),
      thumb: endOf(of.fingers),
    };
  },
);

export { AGES, handSizeAt, yearsOf };
