/**
 * What the parts of a cart, a mill or a gate share: the builder of each stuff they are made of, the frame they are built in, a sawn
 * timber from one place to another, a lattice of iron, and a thing turned on a lathe. Worker-safe.
 *
 * ```js
 * beam(into, [[0, 1, -1], [0, 1, 1]], [0.12, 0.16], [0.3, 0.2, 0.12]);
 * ```
 *
 * @level part
 * @need the wood, iron and cloth of a cart, a mill or a crane I build myself
 * @module
 */
import { BoxGeometry, Matrix4, Vector3 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { jointAt } from '../builder/assemble.js';
import { layFrame } from '../builder/builder-frame.js';
import { C, without } from '../builder/primitives.js';

const level = new Vector3(),
  up = new Vector3(),
  way = new Vector3(),
  timber = new Matrix4();

/**
 * A joint anywhere on a part.
 *
 * @param {{ at: Matrix4 | null, bone: number }} own What the part was told.
 * @param {number[]} place Its place in the part's own frame, metres.
 * @param {number} [wide] Metres across there.
 * @param {number} [deep] Metres the other way.
 * @param {Matrix4} [turn] The way out of it, where that is not the part's own.
 * @returns {import('../builder/assemble.js').Joint} The joint.
 */
export function jointOn(own, [x, y, z], wide, deep, turn) {
  const at = new Matrix4().makeTranslation(x, y, z);
  return jointAt(own, 0, wide, deep, turn ? at.multiply(turn) : at);
}

const OUTWARD = { 1: new Matrix4().makeRotationY(Math.PI / 2), [-1]: new Matrix4().makeRotationY(-Math.PI / 2) };

/**
 * A joint on the side of a vehicle, looking out of it. It says which way along itself the vehicle's front is, so that a door or a lever knows
 * what is ahead.
 *
 * @param {{ at: Matrix4 | null, bone: number }} own What the part was told.
 * @param {1 | -1} side Its left, to +x, or its right.
 * @param {number[]} place Its place in the part's own frame, metres.
 * @param {number} [wide] Metres along the vehicle there.
 * @param {number} [deep] Metres the other way.
 * @returns {import('../builder/assemble.js').Joint & { front: 1 | -1 }} The joint; `front` is 1 where its +x is ahead.
 */
export const sideJoint = (own, side, place, wide, deep) => ({ ...jointOn(own, place, wide, deep, OUTWARD[side]), front: -side });

/**
 * Which way along a joint the vehicle's front is.
 *
 * @param {{ fits: object | null }} own What the part was told.
 * @returns {1 | -1} 1 where +x is ahead, as by itself; what {@link sideJoint} says of it.
 */
export const frontOf = ({ fits }) => fits?.front ?? 1;

/**
 * Wood of many pieces, no two of one tone.
 *
 * @param {number} wood The colour, 0xrrggbb.
 * @param {number} seed Its chance.
 * @returns {() => number[]} The linear colour of one more piece.
 */
export function woodOf(wood, seed) {
  const base = C(wood),
    random = mulberry32(seed);
  return () => dim(base, 0.88 + random() * 0.24);
}

// What a kit without a builder for a stuff has it drawn with.
const INSTEAD = { paint: 'wood', gilt: 'trim', light: 'trim' };

/**
 * The builder of one stuff: a kit has one for each (`wood`, `trim`, `cloth`), which its materials draw; a single builder takes them all.
 *
 * @param {object} into A kit of builders, as a house kit's `kitNew` makes one, or one builder.
 * @param {string} stuff `'wood'`, `'trim'` for iron and small things, `'cloth'`; and `'paint'`, `'gilt'` or `'light'` (a lamp's flame), which
 *   a kit may have of its own: else painted wood is drawn as wood, and gilt and flames as trim.
 * @returns {import('../builder/builder.js').GB} The builder.
 */
export const builderOf = (into, stuff) => into[stuff] ?? into[INSTEAD[stuff]] ?? into;

/**
 * Builds in a part's own frame, laid over the one the builders have already, so that a whole can stand anywhere in a kit.
 *
 * @param {object} into As {@link builderOf} takes it.
 * @param {{ at: Matrix4 | null, bone: number }} own What the part was told: the frame it stands in and what moves it.
 * @param {Array<string>} stuffs The stuffs it is made of.
 * @param {(...builders: object[]) => void} build Given the builder of each stuff, in that order.
 */
export function within(into, { at, bone }, stuffs, build) {
  const builders = stuffs.map(stuff => builderOf(into, stuff)),
    before = [...new Set(builders)].map(builder => [builder, builder.bone, layFrame(builder, at)]);
  if (bone) for (const [builder] of before) builder.bone = bone;
  build(...builders);
  for (const [builder, moved, takeOff] of before) {
    takeOff();
    builder.bone = moved;
  }
}

// Unit timbers along +z, narrowed to a share of their breadth at the far end, with or without their two ends: made once for each share.
const TIMBERS = new Map();
function timberShape(taper, ends) {
  const key = (ends ? 1 : -1) * (taper + 1);
  let shape = TIMBERS.get(key);
  if (shape) return shape;
  shape = new BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const { array } = shape.attributes.position;
  for (let i = 0; i < array.length; i += 3)
    if (array[i + 2] > 0.5) {
      array[i] *= taper;
      array[i + 1] *= taper;
    }
  if (!ends) shape = without(shape, '+z', '-z');
  TIMBERS.set(key, shape);
  return shape;
}

/**
 * The run of a level timber from side to side.
 *
 * @param {number} half Metres it goes to each side.
 * @param {number} y Its height, metres.
 * @param {number} z Metres ahead.
 * @returns {number[][]} Its two ends, as {@link beam} takes them.
 */
export const acrossAt = (half, y, z) => [
  [-half, y, z],
  [half, y, z],
];

/**
 * The run of a level timber from back to front.
 *
 * @param {number} x Metres to the side.
 * @param {number} y Its height, metres.
 * @param {number} half Metres it goes each way.
 * @returns {number[][]} Its two ends, as {@link beam} takes them.
 */
export const alongAt = (x, y, half) => [
  [x, y, -half],
  [x, y, half],
];

/**
 * The run of an upright timber.
 *
 * @param {number} x Metres to the side.
 * @param {[number, number]} heights Where its foot and its head are, metres.
 * @param {number} z Metres ahead.
 * @returns {number[][]} Its two ends, as {@link beam} takes them.
 */
export const uprightAt = (x, [foot, head], z) => [
  [x, foot, z],
  [x, head, z],
];

/**
 * A sawn timber from one place to another, as `stick` lays a round one: its breadth stays level, whatever way it runs.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {[number[], number[]]} run The middles of its two ends, metres.
 * @param {[number, number]} thick Its breadth and its height, metres.
 * @param {number[]} color Linear colour.
 * @param {object} [options]
 * @param {number} [options.taper=1] Its breadth and height at the far end, as a share of those at the near one: a pole, a spoke.
 * @param {boolean} [options.ends=true] Whether its two ends are seen; without them it has a third fewer triangles.
 * @param {number[]} [options.side] The way its breadth lies, square to it, where that is not level.
 */
export function beam(builder, [from, to], [wide, high], color, { taper = 1, ends = true, side } = {}) {
  way.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const long = way.length();
  way.divideScalar(long);
  if (side) level.fromArray(side);
  else if (Math.hypot(way.x, way.z) > 1e-4) level.set(way.z, 0, -way.x);
  else level.set(1, 0, 0);
  up.crossVectors(way, level.normalize());
  timber.makeBasis(level.multiplyScalar(wide), up.multiplyScalar(high), way.multiplyScalar(long));
  timber.setPosition(from[0], from[1], from[2]);
  builder.add(timberShape(taper, ends), color, timber);
}

/**
 * A lattice of iron from one place to another: four chords and the braces between them, as a mast, a jib or a bridge has.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {[number[], number[]]} run The middles of its two ends, metres; it runs along one axis.
 * @param {{ wide: number, thick?: number, bays?: number, inset?: number, detail?: number }} make `wide`: how broad it is; `thick`: its chords; `bays`: how many
 *   crossings, by its length unless told. `inset` keeps the braces back from both ends by this many metres.
 * @param {number[]} color Linear colour.
 */
export function lattice(builder, [from, to], { wide, thick = wide * 0.09, bays, inset = 0, detail = 0 }, color) {
  const axis = [0, 1, 2].reduce((most, i) => (Math.abs(to[i] - from[i]) > Math.abs(to[most] - from[most]) ? i : most), 0),
    [side, other] = [0, 1, 2].filter(i => i !== axis),
    long = Math.abs(to[axis] - from[axis]),
    count = bays ?? Math.max(1, Math.round(long / wide / (detail ? 2 : 1))),
    margin = Math.min(inset / long, 0.49),
    brace = (i, point) => corner(margin + (i / count) * (1 - 2 * margin), ...point),
    corner = (share, a, b) => {
      const place = from.map((value, i) => value + (to[i] - value) * share);
      place[side] += (a * wide) / 2;
      place[other] += (b * wide) / 2;
      return place;
    },
    RING = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // prettier-ignore
  for (const [a, b] of RING) beam(builder, [corner(0, a, b), corner(1, a, b)], [thick, thick], color);
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 4; k++) {
      const [one, next] = i % 2 ? [RING[k], RING[(k + 1) % 4]] : [RING[(k + 1) % 4], RING[k]];
      beam(builder, [brace(i, one), brace(i + 1, next)], [thick * 0.6, thick * 0.6], color, { ends: false });
      if (!detail) beam(builder, [brace(i, RING[k]), brace(i, RING[(k + 1) % 4])], [thick * 0.6, thick * 0.6], color, { ends: false }); // prettier-ignore
    }
}

/**
 * A thing turned on a lathe, its axis along z: a hub, a drum, a post.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {Array<[number, number, number[]]>} rings Its run from the back to the front: metres along, its radius there, and what the
 *   band from there on is of: its linear colour (the last ring needs none).
 * @param {number} sides How many sides it has.
 */
export function turned(builder, rings, sides) {
  for (let i = 0; i + 1 < rings.length; i++) {
    const [z, radius, color] = rings[i],
      [nextZ, nextRadius] = rings[i + 1],
      slope = Math.hypot(nextZ - z, nextRadius - radius) || 1,
      out = (nextZ - z) / slope, // how far the band faces outward, and how far along
      along = (radius - nextRadius) / slope,
      corner = (atNext, k) => {
        const c = Math.cos((k / sides) * TAU),
          s = Math.sin((k / sides) * TAU),
          far = atNext ? nextRadius : radius;
        builder.raw(c * far, s * far, atNext ? nextZ : z, c * out, s * out, along, ...color);
      },
      face = (...corners) => {
        for (const [atNext, k] of corners) corner(atNext, k);
      };
    for (let k = 0; k < sides; k++) {
      if (radius > 0) face([false, k], [false, k + 1], [true, k + 1]);
      if (nextRadius > 0) face([false, k], [true, k + 1], [true, k]);
    }
  }
}
