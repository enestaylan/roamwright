/**
 * Finds the vertices of a shape that are exactly alike and keeps each once.
 *
 * ```js
 * const builder = new GeometryBuilder();
 * builder.box(0, 0.5, 0, 1, 1, 1, [0.4, 0.4, 0.38]);
 * const { position, index } = indexParts({ position: new Float32Array(builder.p), normal: new Float32Array(builder.n) });
 * ```
 *
 * @level matter
 * @need a mesh made smaller by keeping each point that is used twice only once
 * @module
 */

import { letGo, roomier } from '../../math/numbers/array-room.js';

function buildIndex(parts, count) {
  const attributes = Object.entries(parts).map(([name, data]) => {
    const strideBytes = data.byteLength / count;
    const words = !(strideBytes % 4 || data.byteOffset % 4);
    const View = words ? Uint32Array : Uint8Array;
    return {
      name,
      data,
      stride: strideBytes / View.BYTES_PER_ELEMENT,
      source: new View(data.buffer, data.byteOffset, data.byteLength / View.BYTES_PER_ELEMENT),
    };
  });
  const buckets = new Uint32Array(2 ** Math.ceil(Math.log2(count)));
  const links = new Uint32Array(count);
  const originals = new Uint32Array(count);
  const index = count <= 65535 ? new Uint16Array(count) : new Uint32Array(count);
  let used = 0;
  for (let vertex = 0; vertex < count; vertex++) {
    // Hash the complete record so coincident positions along seams, or a tight cluster
    // of tiny features, do not all form one long chain.
    let hash = 2166136261;
    for (let i = 0; i < attributes.length; i++) {
      const { source, stride } = attributes[i];
      const offset = vertex * stride;
      for (let j = 0; j < stride; j++) hash = Math.imul(hash ^ source[offset + j], 16777619);
    }
    const bucket = (hash ^ (hash >>> 16)) & (buckets.length - 1);
    let link = buckets[bucket];
    while (link && !sameVertex(attributes, originals[link - 1], vertex)) link = links[link - 1];
    if (!link) {
      originals[used] = vertex;
      links[used] = buckets[bucket];
      link = buckets[bucket] = ++used;
    }
    index[vertex] = link - 1;
  }
  letGo(buckets, links);
  return { attributes, originals, index, used };
}

/**
 * Returns the first source vertex of each exact match and an index mapping all source vertices to it.
 * The source must be unindexed. All attributes take part in the match, including skin weights and tags.
 * @param {Record<string, TypedArray>} parts Tightly packed vertex attributes, with three position values per vertex.
 * @returns {{first: Uint32Array, index: Uint16Array | Uint32Array}}
 */
export function planIndexParts(parts) {
  const count = parts.position.length / 3;
  if (!count) return { first: new Uint32Array(0), index: new Uint16Array(0) };
  const { originals, used, index } = buildIndex(parts, count);
  return { first: roomier(originals, used), index };
}

/**
 * Welds identical vertex records, preserving the original triangle order and every stored attribute byte.
 *
 * @param {Record<string, TypedArray>} parts Tightly packed vertex attributes and optional existing index.
 * @returns {object} The attributes with each vertex once, and `index`.
 */
export function indexParts(parts) {
  const count = parts.position.length / 3;
  if (!count || parts.index) return parts;
  const { attributes, originals, index, used } = buildIndex(parts, count);
  const packed = { index };
  for (const { name, data, stride, source } of attributes) {
    const out = new data.constructor(used * (data.length / count));
    const dest = new source.constructor(out.buffer);
    for (let i = 0; i < used; i++) {
      const from = originals[i] * stride;
      for (let j = 0; j < stride; j++) dest[i * stride + j] = source[from + j];
    }
    packed[name] = out;
  }
  letGo(originals);
  return packed;
}

function sameVertex(attributes, firstVertex, secondVertex) {
  for (let i = 0; i < attributes.length; i++) {
    const { source, stride } = attributes[i];
    for (let j = 0; j < stride; j++) if (source[firstVertex * stride + j] !== source[secondVertex * stride + j]) return false;
  }
  return true;
}
