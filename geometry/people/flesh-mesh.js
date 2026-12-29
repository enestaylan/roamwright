/**
 * The arrays of a living thing's near surface (a head's skin, its eyes, the strands of its hair) as they are filled: each point
 * with a normal fine enough for skin's smooth shine, its colour, the bones it follows, and four numbers its material reads
 * (rendering/materials/person-skin.js, rendering/materials/person-strands.js). Plain numbers, so that a worker can fill them.
 *
 * ```js
 * const mesh = new FleshMesh(200);
 * ```
 *
 * @level matter
 * @need a mesh of skin or hair to fill point by point
 * @module
 */
/** What a point of the flesh is to its material, by the whole part of its tag; the skin's fraction is how deep its lines lie. */
const FLESH = { skin: 0, wet: 1, eye: 2, tooth: 3 };
const GROWTH = 2,
  ROOM = 1024; // points

/** What an attribute of it holds: the array's kind, the numbers to a point, and whether they are read as shares of one. */
const LAYOUT = {
  position: [Float32Array, 3, false],
  normal: [Int16Array, 4, true],
  color: [Uint8Array, 4, true],
  aFace: [Int16Array, 4, false],
  aTag: [Float32Array, 1, false],
  aRun: [Int8Array, 4, false],
  skinIndex: [Uint8Array, 4, false],
  skinWeight: [Uint8Array, 4, true],
};
/**
 * The arrays the mesh of a person's hair has (`STRANDS`; the skin's own is the default), and `COLOUR_KEPT`, the shader text that gives
 * a colour back: it is stored as its square root, or dark skin would be patched in the few steps a byte has there.
 */
const SKIN = ['position', 'normal', 'color', 'aFace', 'aTag', 'skinIndex', 'skinWeight'],
  STRANDS = ['position', 'normal', 'color', 'aFace', 'aRun', 'skinIndex', 'skinWeight'], // hair: the way it runs, and its kind in place of a tag
  // A colour is kept as its root, which the material squares again (`COLOUR_KEPT`): of black skin's few steps out of 255 a face would be
  // patched in hues
  COLOUR_KEPT = 'vColor.rgb *= vColor.rgb;',
  UNIT = 32767,
  SHARE = 127, // of a way's three small numbers
  BYTE = 255;

/**
 * A mesh of skin or hair that grows as it is drawn, in the compact arrays the graphics card takes. It is made with `room`, how many
 * points it has space for at first (it grows by itself), and `names`, the arrays it is to have (the skin's own, or `STRANDS`).
 */
class FleshMesh {
  constructor(room = ROOM, names = SKIN) {
    this.count = 0;
    this.names = names;
    this.room = room;
    for (const name of names) this[name] = new LAYOUT[name][0](room * LAYOUT[name][1]);
    this.corners = [];
    this.locks = []; // of hair: the corner each lock begins at
  }
  /**
   * Adds a point and gives its number.
   * @param {ArrayLike<number>} point - Where it is.
   * @param {ArrayLike<number>} normal - The way out, of unit length.
   * @param {ArrayLike<number>} colour - 0 to 1 each.
   * @param {number} u - Four whole numbers its material reads.
   * @param {number} v
   * @param {number} boneA
   * @param {number} boneB
   * @param {number|{ run: number[], kind: number }} tag - Its tag; of a strand, the way it runs (unit length) and its kind.
   * @param {ArrayLike<number>} bones - Up to four bones and their shares, bone then share.
   * @returns {number}
   */
  add(point, normal, colour, u, v, boneA, boneB, tag, bones) {
    if (this.count === this.room) {
      this.room *= GROWTH;
      for (const name of this.names) {
        const larger = new LAYOUT[name][0](this.room * LAYOUT[name][1]);
        larger.set(this[name]);
        this[name] = larger;
      }
    }
    const i = this.count++,
      third = i * 3,
      fourth = i * 4;
    this.position[third] = point[0];
    this.position[third + 1] = point[1];
    this.position[third + 2] = point[2];
    for (let k = 0; k < 3; k++) {
      this.normal[fourth + k] = Math.round(normal[k] * UNIT);
      this.color[fourth + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, colour[k]))) * BYTE);
    }
    this.color[fourth + 3] = BYTE;
    this.aFace[fourth] = Math.round(u);
    this.aFace[fourth + 1] = Math.round(v);
    this.aFace[fourth + 2] = Math.round(boneA);
    this.aFace[fourth + 3] = Math.round(boneB);
    if (this.aTag) this.aTag[i] = tag;
    else {
      for (let k = 0; k < 3; k++) this.aRun[fourth + k] = Math.round(tag.run[k] * SHARE);
      this.aRun[fourth + 3] = tag.kind;
    }
    let left = BYTE;
    for (let k = 0; k * 2 < bones.length && k < 4; k++) {
      const share = k * 2 + 2 >= bones.length || k === 3 ? left : Math.min(left, Math.round(bones[k * 2 + 1] * BYTE));
      this.skinIndex[fourth + k] = bones[k * 2];
      this.skinWeight[fourth + k] = share;
      left -= share;
    }
    return i;
  }
  /**
   * Joins three points, counter-clockwise as they are seen from outside.
   *
   * @param {number} a A point's number ({@link FleshMesh.add}); `b` and `c` likewise.
   * @param {number} b
   * @param {number} c
   */
  triangle(a, b, c) {
    this.corners.push(a, b, c);
  }
  /**
   * Joins four points, in order round their square, as two triangles.
   *
   * @param {number} a A point's number; the others likewise.
   * @param {number} b
   * @param {number} c
   * @param {number} d
   */
  quad(a, b, c, d) {
    this.corners.push(a, b, c, a, c, d);
  }
  /**
   * The filled arrays, for a geometry (geometry-view.js, geometryOf).
   *
   * @returns {object} The arrays by name.
   */
  parts() {
    const parts = {};
    for (const name of this.names) parts[name] = this[name].slice(0, this.count * LAYOUT[name][1]);
    parts.index = this.count > 65535 ? Uint32Array.from(this.corners) : Uint16Array.from(this.corners);
    return parts;
  }
}

export { COLOUR_KEPT, FLESH, FleshMesh, STRANDS };
