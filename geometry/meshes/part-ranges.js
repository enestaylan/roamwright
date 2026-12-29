/**
 * Joins the arrays of several shapes into one, or puts one between two others.
 *
 * ```js
 * const wall = { position: new Float32Array(27), normal: new Float32Array(27) }, // three triangles
 *   roof = { position: new Float32Array(18), normal: new Float32Array(18) };
 * const { position } = joinParts([[wall, 0, 9], [roof, 0, 6]]); // from which corner to which
 * ```
 *
 * @level matter
 * @need several built shapes drawn as one
 * @module
 */

/**
 * Concatenate matching attribute records in order. Each [parts, from, to] range uses offsets in the three-component position array.
 * Other attribute strides are inferred.
 *
 * @param {Array<[object, number, number]>} pieces The ranges, in order.
 * @returns {object} The joined arrays.
 */
export function joinParts(pieces) {
  if (!pieces.length) return {};
  const vertices = pieces.reduce((sum, [, from, to]) => sum + (to - from) / 3, 0),
    [sample] = pieces.find(([parts]) => parts.position.length) ?? pieces[0],
    joined = {};
  for (const name in sample) {
    const size = vertices && sample[name].length / (sample.position.length / 3),
      array = (joined[name] = new sample[name].constructor(vertices * size));
    let writeOffset = 0;
    for (const [parts, from, to] of pieces) {
      array.set(parts[name].subarray((from / 3) * size, (to / 3) * size), writeOffset);
      writeOffset += ((to - from) / 3) * size;
    }
  }
  return joined;
}

/**
 * Insert separately built pieces into parallel geometry batches (for example, one per material).
 * Each row of insertAt gives the offsets in the base batches where one piece belongs. The
 * corresponding row of ends gives its exclusive ends in the added batches. Offsets count
 * position components, as in joinParts. Rows are in insertion order and may repeat.
 * A missing insertion row means the start of every batch. A null base batch is skipped.
 * Use vertex attributes with matching names, types and strides on both sides. Either side may share vertices (`index`), if no triangle
 * joins two pieces and each batch draws its vertices piece after piece, as a builder does.
 * Inputs retain ownership of their arrays. A batch with data on only one side reuses that side.
 * @param {Array} base - Attribute records or null for excluded batches.
 * @param {Array} added - Attribute records in the same batch order and layout.
 * @param {Array} insertAt - One row per insertion.
 * @param {Array} ends - Cumulative end offsets for the added pieces.
 * @returns {Array} Attribute records in the original batch order.
 */
export function insertPartGroups(base, added, insertAt, ends) {
  return base.map((parts, group) => {
    if (!parts || !added[group].position.length) return parts;
    if (!parts.position.length) return added[group];
    const pieces = [];
    let baseStart = 0,
      addedStart = 0;
    for (let i = 0; i < ends.length; i++) {
      const at = insertAt[i]?.[group] ?? 0;
      const end = ends[i][group];
      if (at > baseStart) pieces.push([parts, baseStart, at]);
      if (end > addedStart) pieces.push([added[group], addedStart, end]);
      baseStart = at;
      addedStart = end;
    }
    if (baseStart < parts.position.length) pieces.push([parts, baseStart, parts.position.length]);
    return parts.index || added[group].index ? joinIndexed(pieces) : joinParts(pieces);
  });
}

// The same as joinParts where either side shares vertices: a side that does not draws each of its own once, in order.
function joinIndexed(pieces) {
  const joined = joinParts(pieces.map(([{ index, ...attributes }, from, to]) => [attributes, from, to])),
    vertices = joined.position.length / 3,
    drawn = new Map(), // how much of each side's index is taken
    elements = [];
  let begin = 0;
  for (const [parts, from, to] of pieces) {
    const first = from / 3,
      end = to / 3,
      { index } = parts;
    if (index) {
      let at = drawn.get(parts) ?? 0;
      while (at < index.length && index[at] < end) elements.push(index[at++] - first + begin);
      drawn.set(parts, at);
    } else for (let vertex = first; vertex < end; vertex++) elements.push(vertex - first + begin);
    begin += end - first;
  }
  joined.index = vertices <= 65535 ? new Uint16Array(elements) : new Uint32Array(elements); // as elementArray of geometry/builder/filled-parts.js chooses
  return joined;
}
