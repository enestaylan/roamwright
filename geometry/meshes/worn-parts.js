/**
 * Tells a builder's shapes where their edges are, for the light to wear them round (`rendering/materials/worn-edges.js`): a corner says it by the
 * length of its normal, which every light brings back to one. No byte is added, and a material that knows nothing of it draws the shape as before.
 *
 * ```js
 * const geometry = geometryOf(wornParts(kit.wood.parts(true, true)));
 * ```
 *
 * @level matter
 * @module
 */
import { quadParts } from './quad-parts.js';
import { UPRIGHT_SIDE, wornSides } from './worn-sides.js';

/** By how much a corner's normal falls short of one for each number of {@link wornSides}: far more than what rounding to a byte takes. */
export const SHORT = 0.06;

const FEW = 65535; // corners a short index can tell apart

// Shortens the normals of four-cornered faces by what each corner says.
function shorten(normal, marks) {
  const size = normal.length / marks.length,
    isBytes = normal instanceof Int8Array;
  for (let corner = 0; corner < marks.length; corner++) {
    if (!marks[corner]) continue;
    const share = 1 - SHORT * marks[corner];
    for (let k = corner * size; k < corner * size + 3; k++) normal[k] = isBytes ? Math.round(normal[k] * share) : normal[k] * share;
  }
}

// A lone triangle's fourth corner lies on its second (`quadParts`).
function isLone(position, face) {
  for (let k = 0; k < 3; k++) if (position[(face + 1) * 3 + k] !== position[(face + 3) * 3 + k]) return false;
  return true;
}

// What the corners say; a lone triangle's head runs aslant to its foot, and is not worn.
function marksOf(parts) {
  const marks = wornSides(parts.position, undefined, { normal: parts.normal });
  for (let face = 0; face < marks.length; face += 4) if (isLone(parts.position, face)) marks[face + 2] &= UPRIGHT_SIDE;
  return marks;
}

/**
 * A triangle list packed into four-cornered faces (`quadParts`) that say where they are worn.
 *
 * @param {object} parts Typed arrays by attribute, without an index.
 * @returns {object} New arrays, four corners a face, to be drawn with `quadIndices`.
 */
export function wornQuads(parts) {
  const packed = quadParts(parts);
  if (packed.normal && packed !== parts) shorten(packed.normal, marksOf(packed));
  return packed;
}

/**
 * The same for a mesh of its own, whose shapes may be round too: the faces with an edge get corners of their own, and the others share theirs as before.
 *
 * @param {object} parts Typed arrays by attribute, with an `index` or without.
 * @returns {object} New arrays with an index.
 */
export function wornParts(parts) {
  const { index, sphere: _, ...attributes } = parts,
    vertices = parts.position.length / 3;
  if (!vertices || !parts.normal) return parts;
  // every corner of every triangle apart, each knowing the vertex it was
  const apart = index ? { from: Uint32Array.from(index) } : attributes;
  if (index)
    for (const [name, data] of Object.entries(attributes)) {
      const size = data.length / vertices,
        out = (apart[name] = new data.constructor(index.length * size));
      for (let i = 0; i < index.length; i++) for (let k = 0; k < size; k++) out[i * size + k] = data[index[i] * size + k];
    }
  const { from, ...packed } = quadParts(apart, ['from']),
    corners = packed.position.length / 3,
    marks = marksOf(packed);
  shorten(packed.normal, marks);
  // faces with an edge first, so that their corners' numbers begin at a multiple of four; then each other vertex once
  const kept = [],
    place = new Uint32Array(corners),
    shared = new Map(),
    drawn = [],
    isApart = face => !from || marks[face] || marks[face + 1] || marks[face + 2] || marks[face + 3];
  for (let face = 0; face < corners; face += 4) if (isApart(face)) for (let k = face; k < face + 4; k++) place[k] = kept.push(k) - 1;
  for (let face = 0; face < corners; face += 4) {
    for (let k = face; k < face + 4 && !isApart(face); k++) {
      if (!shared.has(from[k])) shared.set(from[k], kept.push(k) - 1);
      place[k] = shared.get(from[k]);
    }
    const [a, b, c, d] = place.subarray(face, face + 4);
    drawn.push(a, b, c);
    if (!isLone(packed.position, face)) drawn.push(b, d, c);
  }
  while (kept.length % 4) kept.push(kept.at(-1)); // so that another piece laid behind it in one buffer begins at a multiple of four too
  const out = { index: kept.length <= FEW ? Uint16Array.from(drawn) : Uint32Array.from(drawn) };
  for (const [name, data] of Object.entries(packed)) {
    const size = data.length / corners;
    out[name] = new data.constructor(kept.length * size);
    kept.forEach((corner, at) => {
      for (let k = 0; k < size; k++) out[name][at * size + k] = data[corner * size + k];
    });
  }
  return out;
}
