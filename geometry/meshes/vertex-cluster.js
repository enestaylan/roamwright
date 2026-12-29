/**
 * Makes a shape coarser for the distance by drawing its points together, no farther than would be seen.
 *
 * ```js
 * const ball = new THREE.SphereGeometry(4, 40, 30);
 * const { parts, triangles } = clusterTriangleMesh({ position: ball.attributes.position.array, index: ball.index.array }, { errorAt: 0.3 }); // no point moves further
 * ```
 *
 * @level matter
 * @need a far version of a building that loses only what nobody would see
 * @module
 */

// Error-bounded spatial clustering for a disposable screen-detail geometry trial. Pure typed-array work, with no renderer or DOM
// dependency, so the same arithmetic can run in a worker. Every non-position attribute takes part in a cluster's seam identity.
const SQRT3 = Math.sqrt(3),
  conversion = new Float64Array(1),
  words = new Uint32Array(conversion.buffer);

function mix(hash, value) {
  return Math.imul(hash ^ value, 16777619) >>> 0;
}

function attributeLayout(parts, vertices) {
  const layout = [];
  for (const name in parts) {
    if (name === 'index') continue;
    const array = parts[name],
      stride = array.length / vertices;
    if (!ArrayBuffer.isView(array) || !Number.isInteger(stride) || stride <= 0)
      throw new TypeError(`${name} must be a tightly packed typed vertex attribute`);
    layout.push({ name, array, stride });
  }
  return layout;
}

function hashAttribute(hash, value) {
  conversion[0] = value;
  hash = mix(hash, words[0]);
  return mix(hash, words[1]);
}

function sameRecord(group, vertex, layout) {
  for (const { array, stride } of layout) {
    const first = group.source * stride,
      second = vertex * stride;
    for (let component = 0; component < stride; component++) if (array[first + component] !== array[second + component]) return false;
  }
  return true;
}

function samePosition(first, second) {
  return first.x === second.x && first.y === second.y && first.z === second.z;
}

/**
 * Clusters vertices into nested world-space grids whose cell diagonals fit a caller's per-vertex error budget. The budget can
 * vary with camera depth. Cell sizes are rounded down to powers of two, so moving a source vertex to its cell centre cannot
 * exceed `errorAt(x, y, z)` (apart from output floating-point rounding). Clusters with different normal, colour, UV, tag or
 * other attribute records stay separate, preserving attribute seams. A representative record is retained verbatim; only
 * positions move to cell centres. Degenerate triangles are dropped without reordering the survivors.
 *
 * This is deterministic spatial simplification, not a quadric optimiser. It is useful for measuring whether geometry below a
 * screen-error budget costs a frame before investing in a production LOD. Inputs remain owned by the caller; every non-empty
 * output array is new. The result is always indexed.
 *
 * @param {Record<string, ArrayBufferView>} parts Tightly packed vertex attributes and an optional `index`, with three position
 *   values per vertex. Attribute arrays must all have one record per vertex.
 * @param {object} options
 * @param {number | ((x: number, y: number, z: number) => number)} options.errorAt Maximum permitted position error in the
 *   position array's units, either constant or evaluated at every source vertex.
 * @returns {{ parts: Record<string, ArrayBufferView>, sourceTriangles: number, triangles: number, sourceVertices: number,
 *   vertices: number }} Simplified arrays and their counts.
 */
export function clusterTriangleMesh(parts, { errorAt }) {
  const position = parts.position;
  if (!ArrayBuffer.isView(position) || position.length % 3) throw new TypeError('A triangle mesh needs three values per position');
  const sourceVertices = position.length / 3,
    sourceCorners = parts.index?.length ?? sourceVertices;
  if (sourceCorners % 3) throw new TypeError('A triangle mesh needs complete triangles');
  if (!sourceVertices)
    return { parts: { ...parts, index: new Uint16Array(0) }, sourceTriangles: 0, triangles: 0, sourceVertices: 0, vertices: 0 };
  const measure = typeof errorAt === 'function' ? errorAt : () => errorAt,
    errors = new Float64Array(sourceVertices);
  let minimumError = Infinity;
  for (let vertex = 0; vertex < sourceVertices; vertex++) {
    const offset = vertex * 3,
      error = measure(position[offset], position[offset + 1], position[offset + 2]);
    if (!(error > 0) || !Number.isFinite(error)) throw new RangeError(`Invalid position error at vertex ${vertex}`);
    errors[vertex] = error;
    minimumError = Math.min(minimumError, error);
  }
  const layout = attributeLayout(parts, sourceVertices),
    seams = layout.filter(({ name }) => name !== 'position'),
    baseCell = (2 * minimumError) / SQRT3,
    mapping = new Uint32Array(sourceVertices),
    buckets = new Map(),
    groups = [];
  for (let vertex = 0; vertex < sourceVertices; vertex++) {
    const offset = vertex * 3,
      x = position[offset],
      y = position[offset + 1],
      z = position[offset + 2],
      desiredCell = (2 * errors[vertex]) / SQRT3,
      exponent = Math.max(0, Math.floor(Math.log2(desiredCell / baseCell))),
      cell = baseCell * 2 ** exponent,
      cellX = Math.floor(x / cell),
      cellY = Math.floor(y / cell),
      cellZ = Math.floor(z / cell),
      centreX = (cellX + 0.5) * cell,
      centreY = (cellY + 0.5) * cell,
      centreZ = (cellZ + 0.5) * cell;
    let hash = 2166136261;
    hash = mix(hash, exponent);
    hash = mix(hash, cellX);
    hash = mix(hash, cellY);
    hash = mix(hash, cellZ);
    for (const { array, stride } of seams)
      for (let component = 0; component < stride; component++) hash = hashAttribute(hash, array[(offset / 3) * stride + component]);
    const candidates = buckets.get(hash) ?? [];
    let group = null;
    for (const candidate of candidates) {
      if (
        candidate.exponent === exponent &&
        candidate.cellX === cellX &&
        candidate.cellY === cellY &&
        candidate.cellZ === cellZ &&
        sameRecord(candidate, vertex, seams)
      ) {
        group = candidate;
        break;
      }
    }
    if (!group) {
      group = {
        exponent,
        cellX,
        cellY,
        cellZ,
        x: centreX,
        y: centreY,
        z: centreZ,
        source: vertex,
        distance: Infinity,
        id: groups.length,
      };
      candidates.push(group);
      buckets.set(hash, candidates);
      groups.push(group);
    }
    const dx = x - centreX,
      dy = y - centreY,
      dz = z - centreZ,
      distance = dx * dx + dy * dy + dz * dz;
    if (distance < group.distance) {
      group.distance = distance;
      group.source = vertex;
    }
    mapping[vertex] = group.id;
  }

  const kept = new Uint32Array(sourceCorners);
  let keptCount = 0;
  for (let at = 0; at < sourceCorners; at += 3) {
    const triangle = [];
    for (let corner = 0; corner < 3; corner++) {
      const source = parts.index ? parts.index[at + corner] : at + corner;
      if (source >= sourceVertices) throw new RangeError(`Index ${source} is outside the vertex array`);
      triangle.push(groups[mapping[source]]);
    }
    if (samePosition(triangle[0], triangle[1]) || samePosition(triangle[1], triangle[2]) || samePosition(triangle[2], triangle[0]))
      continue;
    for (const group of triangle) kept[keptCount++] = group.id;
  }
  const used = new Uint8Array(groups.length),
    compact = new Uint32Array(groups.length);
  let vertices = 0;
  for (let at = 0; at < keptCount; at++) used[kept[at]] = 1;
  for (let group = 0; group < groups.length; group++)
    if (used[group]) {
      compact[group] = vertices;
      groups[vertices++] = groups[group];
    }
  groups.length = vertices;
  const IndexArray = vertices > 65535 ? Uint32Array : Uint16Array,
    index = new IndexArray(keptCount),
    output = { index };
  for (let at = 0; at < keptCount; at++) index[at] = compact[kept[at]];
  for (const { name, array, stride } of layout) {
    const packed = new array.constructor(vertices * stride);
    for (let group = 0; group < vertices; group++) {
      const record = groups[group],
        source = record.source * stride;
      if (name === 'position') {
        packed[group * stride] = record.x;
        packed[group * stride + 1] = record.y;
        packed[group * stride + 2] = record.z;
      } else for (let component = 0; component < stride; component++) packed[group * stride + component] = array[source + component];
    }
    output[name] = packed;
  }
  return { parts: output, sourceTriangles: sourceCorners / 3, triangles: keptCount / 3, sourceVertices, vertices };
}
