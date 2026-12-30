/**
 * The triangles of shapes built of four-cornered faces only.
 *
 * ```js
 * const index = quadIndices(2); // of two faces with four corners each
 * const shared = indexQuadParts({ position: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0) }); // one triangle
 * ```
 *
 * @level matter
 * @need walls and boxes that take a third less of the graphics card's memory
 * @module
 */

import { letGo, roomier } from '../../math/numbers/array-room.js';
import { indexParts } from './index-parts.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

// A pair of triangles with the same attributes along its shared edge only needs
// four vertices. All such pairs can use the same index buffer on the card.
const FACE_INDICES = [0, 1, 2, 1, 3, 2];

/**
 * Indices for independent four-vertex faces, in triangle-list order.
 * @param {number} faces - How many four-vertex faces the pattern addresses.
 * @returns {Uint32Array} Six indices per face, with no vertex shared between faces.
 */
export function quadIndices(faces) {
  if (!Number.isSafeInteger(faces) || faces < 0) throw new RangeError('Expected a non-negative face count');
  return fillQuadIndices(new Uint32Array(faces * 6), 0, faces);
}

/**
 * Write the indices of `count` four-vertex faces, from face `from` on, into `target` (six a face, from its start): a long
 * index pattern can then be built and uploaded a piece at a time.
 * @param {Uint32Array | Uint16Array} target - At least `count * 6` long.
 * @param {number} from - The first face's number.
 * @param {number} count - How many faces.
 * @returns {Uint32Array | Uint16Array} `target`.
 */
export function fillQuadIndices(target, from, count) {
  for (let face = 0; face < count; face++) {
    const base = (from + face) * 4,
      at = face * 6;
    for (let corner = 0; corner < 6; corner++) target[at + corner] = base + FACE_INDICES[corner];
  }
  return target;
}

/**
 * Share equal corners across four-cornered faces, preserving triangle order and winding. An odd triangle padded to a face
 * repeats a corner on the other half: omit that half only when all bytes at the two corners agree.
 * @param {Record<string, TypedArray>} parts Unindexed attributes of complete faces as `quadParts` gives them.
 * @returns {object} The same attributes with shared vertices and a triangle `index` for the card.
 */
export function indexQuadParts(parts) {
  const vertices = parts.position.length / 3;
  if (parts.index || vertices % 4) throw new TypeError('Expected complete unindexed faces');
  if (!vertices) return { ...parts, index: new Uint16Array() };
  const packed = indexParts(parts),
    corners = packed.index,
    index = new (packed.position.length / 3 < 65536 ? Uint16Array : Uint32Array)((vertices / 4) * 6);
  let count = 0;
  for (let base = 0; base < vertices; base += 4)
    for (let k = 0; k < FACE_INDICES.length; k += 3) {
      const a = corners[base + FACE_INDICES[k]],
        b = corners[base + FACE_INDICES[k + 1]],
        c = corners[base + FACE_INDICES[k + 2]];
      if (a === b || b === c || c === a) continue;
      index[count++] = a;
      index[count++] = b;
      index[count++] = c;
    }
  letGo(corners);
  packed.index = count === index.length ? index : roomier(index, count);
  return packed;
}

/**
 * Pack adjacent pairs in a non-indexed, flat triangle list into four vertices
 * drawn with quadIndices. Both windings and every attribute seam are kept. A
 * lone triangle gets a degenerate neighbour. Attributes must be interpolated,
 * independent of vertex ID and provoking vertex.
 * @param {object} parts - Typed attribute arrays, including `position`, with complete vertices.
 * @param {string[]} [apart] - Attributes that may differ where two triangles meet, as a corner's own number: the first triangle's are kept there.
 * @returns {object} New arrays of the same types, four vertices for each pair or lone triangle.
 */
export function quadParts(parts, apart) {
  return atOnce(quadPartsWork(parts, apart));
}

/**
 * Pack the same faces as {@link quadParts}, pausing between runs of faces while looking for pairs and writing attributes.
 * @param {object} parts Complete triangle attributes.
 * @param {string[]} [apart] Names left out of the comparison.
 * @returns {Generator<void, object>} Work returning the packed arrays.
 */
export function* quadPartsWork(parts, apart = []) {
  const vertices = parts.position.length / 3;
  if (parts.index || vertices % 3 !== 0) throw new TypeError('Expected a non-indexed triangle list');
  if (!vertices) return parts;
  const attributes = Object.entries(parts).map(([name, data]) => ({ name, data, size: data.length / vertices }));
  if (attributes.some(({ size }) => !Number.isInteger(size) || size <= 0)) throw new TypeError('Expected complete vertex attributes');
  const alike = attributes.filter(({ name }) => !apart.includes(name)),
    matches = new Uint8Array(vertices / 3);
  function equal(first, second) {
    for (const { data, size } of alike) {
      for (let i = 0; i < size; i++) if (!Object.is(data[first * size + i], data[second * size + i])) return false;
    }
    return true;
  }
  let faceCount = 0;
  for (let source = 0; source < vertices; ) {
    // A first triangle rotated to A,B,C pairs with a second rotated to B,D,C.
    // Zero means unmatched; otherwise store both rotations in one small integer.
    let match = 0;
    if (source + 6 <= vertices) {
      for (let firstRotation = 0; firstRotation < 3 && !match; firstRotation++) {
        for (let secondShared = 0; secondShared < 3; secondShared++) {
          if (
            equal(source + ((firstRotation + 1) % 3), source + 3 + secondShared) &&
            equal(source + ((firstRotation + 2) % 3), source + 3 + ((secondShared + 2) % 3))
          ) {
            match = 1 + firstRotation * 3 + secondShared;
            break;
          }
        }
      }
    }
    matches[faceCount++] = match;
    if (faceCount % 1024 === 0) yield;
    source += match ? 6 : 3;
  }
  const packed = {};
  for (const { name, data, size } of attributes) {
    const result = (packed[name] = new data.constructor(faceCount * 4 * size));
    let source = 0,
      write = 0;
    for (let face = 0; face < faceCount; face++) {
      if (face && face % 4096 === 0) yield;
      const match = matches[face],
        firstRotation = match ? Math.floor((match - 1) / 3) : 0,
        secondShared = match ? (match - 1) % 3 : 0;
      for (let corner = 0; corner < 4; corner++) {
        // D follows B in the second triangle. Repeating B for a lone triangle
        // makes its added neighbour degenerate without inventing an attribute.
        const offset = corner < 3 ? (firstRotation + corner) % 3 : match ? 3 + ((secondShared + 1) % 3) : 1;
        const read = (source + offset) * size;
        for (let i = 0; i < size; i++) result[write++] = data[read + i];
      }
      source += match ? 6 : 3;
    }
  }
  return packed;
}
