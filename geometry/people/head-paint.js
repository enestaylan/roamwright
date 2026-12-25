/**
 * Writes a head that is worked out in the millimetres of the sculpted one into a plain builder, with its colours painted in: the parts of a
 * head (face-part.js, hair-part.js) are made with it. It stands on the foot of its neck, facing +z, and may have its eyes shut or its
 * mouth open. Its points follow the bones of whatever skeleton it is told, or none.
 * @level part
 * @module
 */
import { Matrix4 } from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { CHEST, HAIR, HEAD, HEAD_BONES, NECK } from '../bodies/figure-bones.js';
import { FLESH } from './flesh-mesh.js';
import { SHUT } from './person-eyes.js';
import { JAW_HINGE } from './person-head.js';

const FOOT = [0, -186, -22], // where a head stands: the middle of the foot of its neck, in the head's millimetres
  MILLIMETRE = 0.001,
  // how much darker a place is for each share of the open sky less than this that it sees, and the darkest: of skin, and of what lies within
  SHADED = { open: 0.8, share: 0.8, skin: 0.66, within: 0.3 },
  _p = [0, 0, 0],
  _n = [0, 0, 0];

/**
 * Turns a point or a way about an axis across the head, forward down.
 *
 * @param {number[]} p The point; changed.
 * @param {number} angle Radians.
 * @param {number[]} axis How high `up` and how far `ahead` the axis lies.
 * @param {number} share How much of it the point takes.
 */
function nodded(p, angle, [up, ahead], share) {
  const [y, z] = [p[1] - up, p[2] - ahead],
    [c, s] = [Math.cos(angle), Math.sin(angle)];
  p[1] = lerp(p[1], up + y * c - z * s, share);
  p[2] = lerp(p[2], ahead + z * c + y * s, share);
}

/**
 * The frame a place of the head stands in.
 *
 * @param {?Matrix4} at Where the head stands.
 * @param {number} size How many times a grown one's size it is.
 * @param {number[]} p The place, in the head's millimetres.
 * @returns {Matrix4}
 */
function frameAt(at, size, p) {
  const own = new Matrix4().makeTranslation(...p.map((v, k) => (v - FOOT[k]) * MILLIMETRE * size));
  return at ? own.premultiply(at) : own;
}

/** A mesh of flesh or hair (as flesh-mesh.js's FleshMesh is filled) that goes into a builder, its shade in its colours. */
class PaintedHead {
  /**
   * @param {object} into The builder.
   * @param {object} own
   * @param {?Matrix4} own.at Where the head stands.
   * @param {number} own.size How many times a grown one's size it is.
   * @param {number} own.bone The bone of the skull.
   * @param {?object} own.bones Other bones it has, by name: `jaw`, `neck`, `chest`, `lid` and `hair`, and `brow`, `corner` and `eye` as lists, right first.
   * @param {number} own.shut How far the upper lids are drawn down, 0 as they are sculpted to 1.
   * @param {number} own.gape How far the jaw is let down, radians.
   * @param {number[]} own.eye Where the lids turn, in the head's millimetres.
   */
  constructor(into, { at, size, bone, bones, shut, gape, eye }) {
    Object.assign(this, { into, count: 0, corners: [], placed: [], locks: [], shut: shut * SHUT, gape, eye: [eye[1], eye[2]] });
    this.first = into.count / 3;
    const scale = size * MILLIMETRE;
    this.frame = (at ?? new Matrix4())
      .clone()
      .multiply(new Matrix4().makeScale(scale, scale, scale))
      .multiply(new Matrix4().makeTranslation(...FOOT.map(v => -v)));
    const own = bones ?? {},
      neck = own.neck ?? bone;
    this.boneOf = new Map([
      [HEAD, bone],
      [NECK, neck],
      [CHEST, own.chest ?? neck],
      [HAIR, own.hair ?? bone],
      [HEAD_BONES.jaw, own.jaw ?? bone],
      [HEAD_BONES.lid, own.lid ?? bone],
      ...['brow', 'corner', 'eye'].flatMap(name => HEAD_BONES[name].map((id, side) => [id, own[name]?.[side] ?? bone])),
    ]);
  }

  /**
   * The bones a point follows as the skeleton names them.
   *
   * @param {number[]} bones The head's bones and their shares, as `add` takes them.
   * @returns {{ list: number[][], lid: number, jaw: number }} Each bone and its share, the one it follows most first; and how much of the lids and the
   *   jaw it has.
   */
  followed(bones) {
    const shares = new Map();
    let [left, lid, jaw] = [1, 0, 0];
    for (let i = 0; i < bones.length; i += 2) {
      const share = i + 2 >= bones.length ? left : Math.min(left, bones[i + 1]),
        bone = this.boneOf.get(bones[i]);
      left -= share;
      if (bones[i] === HEAD_BONES.lid) lid += share;
      if (bones[i] === HEAD_BONES.jaw) jaw += share;
      shares.set(bone, (shares.get(bone) ?? 0) + share);
    }
    return { list: [...shares].sort((a, b) => b[1] - a[1]), lid, jaw };
  }

  /**
   * Adds a point and gives its number.
   *
   * @param {...*} told As FleshMesh's `add` takes it (flesh-mesh.js), the place in the head's millimetres: its light, of 255, goes into the colour, and
   *   its place in an image is not read.
   * @returns {number} Its number.
   */
  add(...told) {
    const [point, normal, colour, , , light, , tag, bones] = told,
      { into } = this,
      { list, lid, jaw } = this.followed(bones),
      flesh = typeof tag === 'number',
      open = (light % 256) / 255,
      darkest = flesh && Math.floor(tag) === FLESH.skin ? SHADED.skin : SHADED.within,
      shade = flesh ? clamp(1 - SHADED.share * (SHADED.open - open), darkest, 1) : open;
    for (let k = 0; k < 3; k++) [_p[k], _n[k]] = [point[k], normal[k]];
    for (const [share, angle, about] of [
      [lid, this.shut, this.eye],
      [jaw, this.gape, JAW_HINGE],
    ]) {
      if (!(share * angle)) continue;
      nodded(_p, angle, about, share);
      nodded(_n, angle, [0, 0], share);
    }
    this.placed.push(..._p);
    into.M = this.frame;
    const [[bone, most], [other] = [bone]] = list;
    into.raw(..._p, ..._n, ...colour.map(c => clamp(c * shade, 0, 1)), bone, other, most);
    into.M = null;
    if (into.sk && list.length > 2) into.third(...list[2], ...(list[3] ?? []));
    return this.count++;
  }

  /**
   * Joins three points, counter-clockwise as they are seen from outside.
   *
   * @param {number} a A point's number; `b` and `c` likewise.
   * @param {number} b
   * @param {number} c
   */
  triangle(a, b, c) {
    this.corners.push(a, b, c);
  }

  /**
   * Joins four points, in order round their square.
   *
   * @param {number} a A point's number; the others likewise.
   * @param {number} b
   * @param {number} c
   * @param {number} d
   */
  quad(a, b, c, d) {
    this.corners.push(a, b, c, a, c, d);
  }

  /** Hands the triangles to the builder: once, when all is added. */
  done() {
    this.into.triangles(this.first, Uint32Array.from(this.corners));
  }
}

export { PaintedHead, frameAt, nodded };
