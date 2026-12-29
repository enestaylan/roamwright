/**
 * The mesh a detailed one casts its shade with: a coarser run of corners over the same points. A shadow map's texel is centimetres
 * broad, so a face's folds and lashes cost it a great deal and show nowhere.
 *
 * ```js
 * const ball = new THREE.SphereGeometry(1, 48, 32);
 * const coarse = shadeIndex({ position: ball.attributes.position.array, index: ball.index.array }, 0.25);
 * ```
 *
 * @level matter
 * @need a detailed body that casts its shadow cheaply
 * @module
 */

// Which piece of the mesh each point belongs to: points joined by triangles, whatever lies close beside them.
function pieces(count, index) {
  const of = Uint32Array.from({ length: count }, (_, i) => i),
    root = i => {
      while (of[i] !== i) i = of[i] = of[of[i]];
      return i;
    };
  for (let i = 0; i < index.length; i += 3) {
    of[root(index[i + 1])] = root(index[i]);
    of[root(index[i + 2])] = root(index[i]);
  }
  return of.map((_, i) => root(i));
}

// The points on an open edge of the mesh, where another begins: they stay, so that no gap opens.
function edges(count, index) {
  const sides = new Map(),
    open = new Uint8Array(count);
  for (let i = 0; i < index.length; i++) {
    const [a, b] = [index[i], index[i % 3 === 2 ? i - 2 : i + 1]],
      key = Math.min(a, b) * count + Math.max(a, b);
    sides.set(key, (sides.get(key) ?? 0) + 1);
  }
  for (const [key, times] of sides) if (times === 1) open[Math.floor(key / count)] = open[key % count] = 1;
  return open;
}

const LEAST = 3; // cubes a piece must be long to cast a shade
// The pieces no longer than so much in any of the three directions.
function piecesUnder(position, piece, long) {
  const bounds = new Map();
  for (let i = 0; i < piece.length; i++) {
    let of = bounds.get(piece[i]);
    if (!of) bounds.set(piece[i], (of = { low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] }));
    for (let k = 0; k < 3; k++) {
      of.low[k] = Math.min(of.low[k], position[i * 3 + k]);
      of.high[k] = Math.max(of.high[k], position[i * 3 + k]);
    }
  }
  return new Set([...bounds].filter(([, { low, high }]) => high.every((v, k) => v - low[k] < long)).map(([key]) => key));
}

/**
 * The corners of a mesh with the points of each small cube of space drawn together into one of them, without the pieces that are
 * smaller than three cubes.
 * @param {{ position: ArrayLike<number>, index: ArrayLike<number> }} mesh
 * @param {number} size - The side of a cube, in the mesh's own units.
 * @param {(point: number) => number} [sizeAt] - The side of the cubes about a point, by its number, where some of the mesh is to be kept finer.
 * @returns {number[]} Three to a triangle, wound as they were.
 */
function shadeIndex({ position, index }, size, sizeAt = () => size) {
  const count = position.length / 3,
    piece = pieces(count, index),
    kept = edges(count, index),
    small = piecesUnder(position, piece, size * LEAST),
    cubes = new Map(),
    into = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    if (kept[i]) continue;
    const side = sizeAt(i),
      at = [0, 1, 2].map(k => Math.floor(position[i * 3 + k] / side)),
      key = `${at} ${piece[i]}`,
      off = at.reduce((sum, cell, k) => sum + (position[i * 3 + k] / side - cell - 0.5) ** 2, 0),
      cube = cubes.get(key);
    if (!cube) cubes.set(key, { points: [i], best: i, off });
    else {
      cube.points.push(i);
      if (off < cube.off) Object.assign(cube, { best: i, off });
    }
  }
  for (const { points, best } of cubes.values()) for (const i of points) into[i] = best;
  const out = [];
  for (let i = 0; i < index.length; i += 3) {
    if (small.has(piece[index[i]])) continue;
    const [a, b, c] = [into[index[i]], into[index[i + 1]], into[index[i + 2]]];
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  return out;
}

export { shadeIndex };
