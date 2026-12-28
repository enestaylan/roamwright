/**
 * The arrays a builder's numbers are handed over in: right-sized copies, the triangles that share corners, and the bones, seams and paint
 * of the vertices that have them.
 *
 * @level matter
 * @module
 */
import { padded } from '../meshes/part-ops.js';
import { noteLooseStones, noteStones } from '../stones/stone-family.js';

const OPAQUE = 255; // a padded colour's fourth byte: an alpha of one

/**
 * The triangles of a range of shared vertices whose three corners all lie in a part of it.
 *
 * @param {{ first: number, corners: ArrayLike<number> }} part The range: its first vertex, and its triangles counted from there.
 * @param {number} begins The first vertex that is taken.
 * @param {number} ends One past the last.
 * @returns {number[]} Their corners, counted from `begins`.
 */
export function cornersWithin(part, begins, ends) {
  const corners = [],
    skip = begins - part.first,
    limit = ends - begins;
  for (let i = 0; i < part.corners.length; i += 3) {
    const firstCorner = part.corners[i] - skip,
      secondCorner = part.corners[i + 1] - skip,
      thirdCorner = part.corners[i + 2] - skip;
    if (firstCorner >= 0 && firstCorner < limit && secondCorner >= 0 && secondCorner < limit && thirdCorner >= 0 && thirdCorner < limit)
      corners.push(firstCorner, secondCorner, thirdCorner);
  }
  return corners;
}

// Fills the element buffer, once the final number of vertices (and hence the index width) is known.
function elementArray(builder) {
  const vertices = builder.count / 3,
    count = builder.drawn;
  // WebGL 2 reserves the largest unsigned index for primitive restart.
  const index = vertices <= 65535 ? new Uint16Array(count) : new Uint32Array(count);
  let v = 0,
    at = 0;
  for (const { first, end, corners } of builder.indexed) {
    while (v < first) index[at++] = v++;
    for (let i = 0; i < corners.length; i++) index[at++] = first + corners[i];
    v = end;
  }
  while (v < vertices) index[at++] = v++;
  return index;
}

// Each vertex's bones and their shares, four bytes of each: one bone, or two, or up to four for the few that have them (third).
function putBones(builder, parts) {
  const vertexCount = builder.sk.length,
    skinIndices = (parts.skinIndex = new Uint8Array(vertexCount * 4)),
    skinWeights = (parts.skinWeight = new Uint8Array(vertexCount * 4));
  for (let i = 0; i < vertexCount; i++) {
    const w = builder.sk2 ? Math.round(builder.skw[i] * 255) : 255;
    skinIndices[i * 4] = builder.sk[i];
    skinWeights[i * 4] = w;
    if (builder.sk2) {
      skinIndices[i * 4 + 1] = builder.sk2[i];
      skinWeights[i * 4 + 1] = 255 - w;
    }
  }
  if (builder.sk3)
    for (const [i, third] of builder.sk3) {
      skinIndices[i * 4 + 2] = third[0];
      skinWeights[i * 4 + 2] = Math.min(255 - skinWeights[i * 4], Math.round(third[1] * 255));
      skinIndices[i * 4 + 3] = third[2];
      skinWeights[i * 4 + 3] = Math.min(255 - skinWeights[i * 4] - skinWeights[i * 4 + 2], Math.round(third[3] * 255));
      skinWeights[i * 4 + 1] = 255 - skinWeights[i * 4] - skinWeights[i * 4 + 2] - skinWeights[i * 4 + 3];
    }
}

/**
 * Copies what a builder has been filled with into right-sized typed arrays for `geometryOf`; the builder keeps its own.
 *
 * @param {GeometryBuilder} builder
 * @param {boolean} [compact] Normals and colours as normalized bytes.
 * @param {boolean} [pad=false] Those bytes four to a vertex, aligned for the graphics card.
 * @returns {object} The arrays by name (`position`, `normal`, `color` and those that were asked for).
 */
export function partsOf(builder, compact, pad = false) {
  const filled = array => array.slice(0, builder.count),
    bytes = (array, fourth) => (pad ? padded(array, builder.count, fourth) : filled(array)),
    parts = {
      position: filled(builder.positions),
      normal: compact ? bytes(builder.normalBytes, 0) : filled(builder.normals),
      color: compact ? bytes(builder.colourBytes, OPAQUE) : filled(builder.colours),
    };
  if (builder.indexed) parts.index = elementArray(builder);
  if (builder.stones && !builder.settled) noteStones(parts.position, builder.stones);
  if (builder.loose) noteLooseStones(parts.position, builder.loose);
  if (builder.tg) parts.aTag = new Float32Array(builder.tg);
  if (builder.sewn) {
    parts.aSewn = new Int16Array((builder.count / 3) * 4);
    parts.aCut = new Uint8Array(parts.aSewn.length);
    for (const { first, lines, cut } of builder.sewn) {
      parts.aSewn.set(lines, first * 4);
      parts.aCut.set(cut, first * 4);
    }
  }
  if (builder.paintOn) {
    parts.aPaint = new Uint8Array(builder.count / 3);
    for (const [vertex, share] of builder.paintOn) parts.aPaint[vertex] = Math.round(share * 255);
  }
  if (builder.sk) putBones(builder, parts);
  return parts;
}
