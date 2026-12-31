/**
 * Tells a builder's shapes where their edges are, for the light to wear them round (`rendering/materials/worn-edges.js`): a corner says it by the
 * length of its normal, which every light brings back to one. No byte is added, and a material that knows nothing of it draws the shape as before.
 *
 * ```js
 * const geometry = geometryOf(wornParts(kit.wood.parts(true, true)));
 * ```
 *
 * @need edge marks packed into the normals of a builder’s mesh
 * @level matter
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { letGo } from '../../math/numbers/array-room.js';
import { quadParts, quadPartsWork } from './quad-parts.js';
import { UPRIGHT_SIDE, wornSidesWork } from './worn-sides.js';

/** By how much a corner's normal falls short of one for each number of {@link geometry/meshes/worn-sides!wornSides | wornSides}: far more than what rounding to a byte takes. */
export const SHORT = 0.08;

const FEW = 65535, // corners a short index can tell apart
  TRIES = 21, // lengths tried for one normal
  SURE = 127 * SHORT * 0.43; // how far a length may lie from what it says and still be read right

// Bytes that say a mark by their length and, taken back to a length of one and rounded, are still the normal they were (`exactNormal`): tiles are
// laid along it from hundreds of metres off, and a hundredth of a degree would smear them. The same few normals come again and again.
const known = new Map(),
  LIMIT = 8192, // a worker sees new slopes on every crossing
  offset = [0, 1, -1];
function saying(x, y, z, mark) {
  const key = (((x + 128) << 16) | ((y + 128) << 8) | (z + 128)) * 4 + mark;
  if (known.has(key)) return known.get(key);
  const long = 127 * (1 - SHORT * mark),
    length = Math.hypot(x, y, z);
  let found = null;
  for (let step = 0; step < TRIES && !found; step++) {
    // a little longer and a little shorter by turns
    const share = (long + (step & 1 ? 1 : -1) * (step >> 1) * 0.5) / length,
      a = Math.round(x * share),
      b = Math.round(y * share),
      c = Math.round(z * share);
    for (let near = 0; near < 27 && !found; near++) {
      const nx = a + offset[near % 3],
        ny = b + offset[Math.floor(near / 3) % 3],
        nz = c + offset[Math.floor(near / 9)],
        own = Math.hypot(nx, ny, nz);
      if (
        Math.abs(own - long) < SURE &&
        Math.abs((nx * 127) / own - x) < 0.48 &&
        Math.abs((ny * 127) / own - y) < 0.48 &&
        Math.abs((nz * 127) / own - z) < 0.48
      )
        found = [nx, ny, nz];
    }
  }
  // a few have no such bytes: an upright face has no tiles that would tell, and one on a slope stays as sharp as it was
  if (!found && !y) found = [x, y, z].map(value => Math.round(value * (1 - SHORT * mark)));
  if (known.size >= LIMIT) known.clear();
  known.set(key, found);
  return found;
}

// Shortens the normals of four-cornered faces by what each corner says.
function* shorten(normal, marks) {
  const size = normal.length / marks.length;
  for (let corner = 0; corner < marks.length; corner++) {
    if (corner && corner % 1024 === 0) yield;
    if (!marks[corner]) continue;
    const at = corner * size,
      told = saying(normal[at], normal[at + 1], normal[at + 2], marks[corner]);
    if (told) normal.set(told, at);
  }
}

// A lone triangle's fourth corner lies on its second (`quadParts`).
function isLone(position, face) {
  for (let k = 0; k < 3; k++) if (position[(face + 1) * 3 + k] !== position[(face + 3) * 3 + k]) return false;
  return true;
}

// What the corners say; a lone triangle's head runs aslant to its foot, and is not worn.
function* wear(parts) {
  const marks = yield* wornSidesWork(parts.position, undefined, { normal: parts.normal });
  for (let face = 0; face < marks.length; face += 4) if (isLone(parts.position, face)) marks[face + 2] &= UPRIGHT_SIDE;
  yield* shorten(parts.normal, marks);
  return marks;
}

/**
 * A triangle list packed into four-cornered faces (`quadParts`) that say where they are worn.
 *
 * @param {object} parts Typed arrays by attribute, without an index, their normals in bytes.
 * @returns {object} New arrays, four corners a face, to be drawn with `quadIndices`.
 */
export function wornQuads(parts) {
  const packed = quadParts(parts);
  if (packed.normal instanceof Int8Array && packed !== parts) atOnce(wear(packed));
  return packed;
}

/**
 * The same for a mesh of its own, whose shapes may be round too: the faces with an edge get corners of their own, and the others share theirs as before.
 *
 * @param {object} parts Typed arrays by attribute, with or without an `index`. A supplied bounding `sphere` is left out of the repacked arrays. Normals that are not in bytes are left as they are.
 * @returns {object} New arrays with an index.
 */
export function wornParts(parts) {
  return atOnce(wornPartsWork(parts));
}

/**
 * Build the same mesh as {@link wornParts} in steps, for a prop or a street being raised in sight.
 * @param {object} parts The mesh attributes and optional index.
 * @returns {Generator<void, object>} Work returning the repacked mesh.
 */
export function* wornPartsWork(parts) {
  const { index, sphere: _, ...attributes } = parts,
    vertices = parts.position.length / 3;
  if (!vertices || !(parts.normal instanceof Int8Array)) return parts;
  // every corner of every triangle apart, each knowing the vertex it was
  const apart = index ? { from: Uint32Array.from(index) } : attributes;
  if (index)
    for (const [name, data] of Object.entries(attributes)) {
      const size = data.length / vertices,
        out = (apart[name] = new data.constructor(index.length * size));
      for (let i = 0; i < index.length; i++) {
        if (i && i % 16384 === 0) yield;
        for (let k = 0; k < size; k++) out[i * size + k] = data[index[i] * size + k];
      }
    }
  const { from, ...packed } = yield* quadPartsWork(apart, ['from']);
  if (index) letGo(...Object.values(apart));
  const corners = packed.position.length / 3,
    marks = yield* wear(packed);
  // With no shared vertices the packed attributes are already in draw order. Only the index is missing.
  if (!from) {
    const drawn = corners <= FEW ? new Uint16Array(vertices) : new Uint32Array(vertices);
    let at = 0;
    for (let face = 0; face < corners; face += 4) {
      if (face && face % 16384 === 0) yield;
      drawn[at++] = face;
      drawn[at++] = face + 1;
      drawn[at++] = face + 2;
      if (isLone(packed.position, face)) continue;
      drawn[at++] = face + 1;
      drawn[at++] = face + 3;
      drawn[at++] = face + 2;
    }
    return { index: at === vertices ? drawn : drawn.slice(0, at), ...packed };
  }
  // faces with an edge first, so that their corners' numbers begin at a multiple of four; then each other vertex once
  const kept = [],
    place = new Uint32Array(corners),
    shared = new Map(),
    drawn = [],
    isApart = face => marks[face] || marks[face + 1] || marks[face + 2] || marks[face + 3];
  for (let face = 0; face < corners; face += 4) {
    if (face && face % 16384 === 0) yield;
    if (isApart(face)) for (let k = face; k < face + 4; k++) place[k] = kept.push(k) - 1;
  }
  for (let face = 0; face < corners; face += 4) {
    if (face && face % 4096 === 0) yield;
    for (let k = face; k < face + 4 && !isApart(face); k++) {
      if (!shared.has(from[k])) shared.set(from[k], kept.push(k) - 1);
      place[k] = shared.get(from[k]);
    }
    const a = place[face],
      b = place[face + 1],
      c = place[face + 2],
      d = place[face + 3];
    drawn.push(a, b, c);
    if (!isLone(packed.position, face)) drawn.push(b, d, c);
  }
  while (kept.length % 4) kept.push(kept.at(-1)); // so that another piece laid behind it in one buffer begins at a multiple of four too
  const out = { index: kept.length <= FEW ? Uint16Array.from(drawn) : Uint32Array.from(drawn) };
  for (const [name, data] of Object.entries(packed)) {
    const size = data.length / corners;
    out[name] = new data.constructor(kept.length * size);
    for (let at = 0; at < kept.length; at++) {
      if (at && at % 16384 === 0) yield;
      const corner = kept[at];
      for (let k = 0; k < size; k++) out[name][at * size + k] = data[corner * size + k];
    }
    letGo(data);
  }
  letGo(from, place, marks);
  return out;
}
