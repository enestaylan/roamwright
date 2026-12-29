/**
 * The mesh a bird is drawn into: shared points that follow one or two bones, coloured and tagged for a figure's material, as plain arrays that a worker can
 * hand over; and the one feather every row of plumage is made of.
 *
 * @level matter
 * @module
 */

import { cross, unit } from '../../math/numbers/vectors.js';
import { coatTag } from './coat-tags.js';

/** How a figure material reads what a point is: smooth horn and skin, a coat that lies back along the body, a wet eye. */
export const BIRD_TAG = Object.freeze({ horn: 1, feather: 7, eye: 2 });

const BARBS = 0.004; // metres: the barbs of a feather are fine as the shortest hair

/** The tag of plumage that lies along `way`: the barbs of a feather are drawn as the hairs of a sleek coat are (geometry/animals/coat-tags.js). */
export const plumeTag = way => coatTag(Math.max(0, Math.atan2(-way[1], -way[2])), BARBS);

const BYTE = 255;

/** Points and triangles as they are drawn. */
export class BirdMesh {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.tag = [];
    this.thin = [];
    this.bones = [];
    this.share = [];
    this.index = [];
    this.flip = false; // whether what is drawn next is seen in a mirror: +x to -x
    this.boneOf = null; // and which bone takes the place of each there
  }
  /**
   * How many triangles it holds so far.
   *
   * @returns {number} The count.
   */
  get triangles() {
    return this.index.length / 3;
  }
  /**
   * @param {ArrayLike<number>} p
   * @param {ArrayLike<number>} n A unit vector.
   * @param {ArrayLike<number>} colour Linear.
   * @param {number} tag
   * @param {number} bone The bone it follows most, and `other` what follows the rest of `share`.
   * @param {number} [thin] How much light comes through from behind, 0 to 1.
   * @returns {number} The point's number, for {@link BirdMesh.triangle}.
   */
  point(p, n, colour, tag, bone, other = bone, share = 1, thin = 0) {
    const s = this.flip ? -1 : 1;
    this.position.push(p[0] * s, p[1], p[2]);
    this.normal.push(n[0] * s, n[1], n[2]);
    this.color.push(colour[0], colour[1], colour[2]);
    this.tag.push(tag);
    this.thin.push(thin);
    this.bones.push(this.boneOf ? this.boneOf(bone) : bone, this.boneOf ? this.boneOf(other) : other);
    this.share.push(share);
    return this.tag.length - 1;
  }
  /**
   * Joins three points, counter-clockwise as they are seen from outside.
   *
   * @param {number} a A point's number; `b` and `c` likewise.
   * @param {number} b
   * @param {number} c
   */
  triangle(a, b, c) {
    if (this.flip) this.index.push(a, c, b);
    else this.index.push(a, b, c);
  }
  // a square of the points a, b beside one another and c, d after them
  square(a, b, c, d) {
    this.triangle(a, b, d);
    this.triangle(a, d, c);
  }
  /**
   * What is drawn within goes to both sides: `draw(side)`, given for the side +x.
   *
   * @param {(bone: number) => number} boneOf The bone of the other side that answers to one.
   */
  bothSides(draw, boneOf) {
    draw(0);
    this.flip = true;
    this.boneOf = boneOf;
    draw(1);
    this.flip = false;
    this.boneOf = null;
  }
  /**
   * The arrays of it, for a geometry with an index.
   *
   * @returns {object} The arrays by name.
   */
  arrays() {
    const n = this.tag.length,
      out = {
        position: Float32Array.from(this.position),
        normal: Int8Array.from(this.normal, v => Math.round(Math.max(-1, Math.min(1, v)) * 127)),
        color: Uint8Array.from(this.color, v => Math.round(Math.max(0, Math.min(1, v)) * BYTE)),
        aTag: Float32Array.from(this.tag),
        aThin: Uint8Array.from(this.thin, v => Math.round(v * BYTE)),
        skinIndex: new Uint8Array(n * 4),
        skinWeight: new Uint8Array(n * 4),
        index: n > 65535 ? Uint32Array.from(this.index) : Uint16Array.from(this.index),
      };
    for (let i = 0; i < n; i++) {
      const w = Math.round(this.share[i] * BYTE);
      out.skinIndex[i * 4] = this.bones[i * 2];
      out.skinIndex[i * 4 + 1] = this.bones[i * 2 + 1];
      out.skinWeight[i * 4] = w;
      out.skinWeight[i * 4 + 1] = BYTE - w;
    }
    return out;
  }
}

/**
 * Two lists of three numbers mixed.
 *
 * @param {number[]} a One.
 * @param {number[]} b The other.
 * @param {number} t 0 all of `a`, 1 all of `b`.
 * @returns {number[]} A new list.
 */
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// How wide a feather is along it, a share of its broadest: narrow at the quill, full from a quarter of the way, rounded or drawn out at the tip.
function vane(t, tip) {
  const root = Math.min(1, 0.42 + t * 2.6),
    end = t < tip ? 1 : Math.sqrt(Math.max(0, 1 - ((t - tip) / (1 - tip)) ** 2));
  return root * end;
}

// Where the pieces of a feather end that is seen near: half of them on its tip, closer and closer, so that the tip is round and not cut.
function rounded(share, tip) {
  if (share <= 0.5) return share * 2 * tip;
  return tip + (1 - tip) * Math.sin((share * 2 - 1) * Math.PI * 0.5);
}

/**
 * One feather, lying along a path over what is beneath it.
 * @param {BirdMesh} mesh
 * @param {object} o
 * @param {(t: number) => { p: number[], n: number[] }} o.path A place of its shaft, 0 at the quill to 1 at the tip, and the way its upper face looks there.
 * @param {number} o.half Half its width where it is broadest, metres.
 * @param {number} o.rows Pieces along it.
 * @param {(t: number, k: number) => number[]} o.colour Its colour t along it, k from -1 its near edge to 1 its far one.
 * @param {{ bone: number, other?: number, share?: number } | ((t: number) => object)} o.bind What it follows, or what it follows t along it.
 * @param {boolean} [o.shaft] Whether it is raised along a shaft, with a vane to each side, or one flat strip.
 * @param {number} [o.tip] Where along it the tip begins to round.
 * @param {number} [o.notch] How much narrower it is from half way out, as the fingers of a broad wing are.
 * @param {number} [o.uneven] How much narrower its far vane is than its near one: a flight feather's leading edge.
 * @param {number} [o.tilt] How far its near edge lies under its far one, radians: feathers in a row lie over one another so.
 * @param {number} [o.thin]
 */
export function feather(mesh, { path, half, rows, colour, bind, shaft = true, tip = 0.72, notch = 0, uneven = 0, tilt = 0, thin = 0 }) {
  const across = shaft ? [-1, 0, 1] : [-1, 1];
  const bindAt = typeof bind === 'function' ? bind : () => bind;
  let before = null,
    last = path(0);
  for (let i = 0; i <= rows; i++) {
    const t = rows > 5 ? rounded(i / rows, tip) : i === rows ? 1 : (i / rows) ** 0.92,
      here = path(t),
      ahead = i === rows ? null : path(Math.min(1, t + 0.04)),
      way = unit(ahead ? ahead.p.map((v, k) => v - here.p[k]) : here.p.map((v, k) => v - last.p[k])),
      side = unit(cross(here.n, way)),
      up = unit(cross(way, side)),
      wide = half * vane(Math.min(t, rows > 5 ? 0.997 : 0.985), tip) * (1 - notch * Math.min(1, Math.max(0, (t - 0.42) * 7))),
      row = [],
      held = bindAt(t),
      tag = plumeTag(way);
    last = here;
    for (const k of across) {
      const w = wide * (k > 0 ? 1 - uneven : 1) * k,
        rise = (k === 0 ? half * 0.05 : 0) + w * tilt,
        lean = shaft ? k * 0.16 - tilt : -tilt;
      row.push(
        mesh.point(
          here.p.map((v, c) => v + side[c] * w + up[c] * rise),
          unit(up.map((v, c) => v + side[c] * lean)),
          colour(t, k),
          tag,
          held.bone,
          held.other,
          held.share,
          thin,
        ),
      );
    }
    if (before) for (let k = 0; k < row.length - 1; k++) mesh.square(row[k], row[k + 1], before[k], before[k + 1]);
    before = row;
  }
}

/**
 * A straight path from `a` along `way` (a unit vector) for `length`, sagging by `sag` of it and facing `n`.
 *
 * @returns {(t: number) => object} The path: a point and its frame at a share of its length.
 */
export function straight(a, way, n, length, sag = 0) {
  return t => {
    const l = length * t,
      drop = sag * length * t * t;
    return {
      p: [a[0] + way[0] * l - n[0] * drop, a[1] + way[1] * l - n[1] * drop, a[2] + way[2] * l - n[2] * drop],
      n: unit(n.map((v, k) => v + way[k] * 2 * sag * t)),
    };
  };
}
export { mix };
