/**
 * A light version of a geometry, with an index or without, for a beast seen from far off: each point moved to the middle of the points in its
 * cell of a grid, and the triangles that close up on that dropped. The plan (which cell each point falls in, which triangles are kept)
 * is made once from one shape and laid over any pose of the same skin, so that every pose of a light beast keeps the same triangles,
 * and with them one set of colours. Arithmetic only, so a pool's workers can use it.
 *
 * ```js
 * const far = gathered(new THREE.SphereGeometry(1, 48, 32), 0.3); // no detail smaller than 30 cm
 * ```
 *
 * @level matter
 * @need a light copy of a heavy model, for when it is far away
 * @module
 */

import * as THREE from 'three';

/**
 * The plan of geometry geo gathered on a grid `cell` wide: each point's cell, how many cells, and the points of the kept triangles.
 *
 * @returns {{ cellOf: ArrayLike<number>, count: number, kept: ArrayLike<number> }} The plan.
 */
function gatherPlan(geo, cell) {
  const P = geo.attributes.position,
    n = P.count,
    cellOf = new Int32Array(n),
    cells = new Map();
  for (let i = 0; i < n; i++) {
    const key = `${Math.floor(P.getX(i) / cell)},${Math.floor(P.getY(i) / cell)},${Math.floor(P.getZ(i) / cell)}`;
    let c = cells.get(key);
    if (c === undefined) {
      c = cells.size;
      cells.set(key, c);
    }
    cellOf[i] = c;
  }
  const kept = [],
    index = geo.index?.array,
    corners = index ? index.length : n;
  for (let i = 0; i < corners; i += 3) {
    const [p, q, r] = index ? [index[i], index[i + 1], index[i + 2]] : [i, i + 1, i + 2],
      a = cellOf[p],
      b = cellOf[q],
      c = cellOf[r];
    if (a !== b && b !== c && a !== c) kept.push(p, q, r);
  }
  return { cellOf, count: cells.size, kept };
}

/**
 * Geometry geo (a pose of the skin the plan was made from) gathered by the plan: its kept triangles, each point at the middle of its
 * cell as geo has them. Every other attribute stays as the point had it.
 *
 * @returns {THREE.BufferGeometry} The lighter one.
 */
function gatherWith(plan, geo) {
  const P = geo.attributes.position,
    { cellOf, count, kept } = plan,
    sums = new Float64Array(count * 4);
  for (let i = 0; i < P.count; i++) {
    const c = cellOf[i] * 4;
    sums[c] += P.getX(i);
    sums[c + 1] += P.getY(i);
    sums[c + 2] += P.getZ(i);
    sums[c + 3]++;
  }
  const light = new THREE.BufferGeometry(),
    pos = new Float32Array(kept.length * 3);
  kept.forEach((i, k) => {
    const c = cellOf[i] * 4;
    pos.set([sums[c] / sums[c + 3], sums[c + 1] / sums[c + 3], sums[c + 2] / sums[c + 3]], k * 3);
  });
  light.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  for (const name of Object.keys(geo.attributes)) {
    if (name === 'position') continue;
    const A = geo.attributes[name],
      s = A.itemSize,
      out = new A.array.constructor(kept.length * s);
    kept.forEach((i, k) => out.set(A.array.subarray(i * s, i * s + s), k * s));
    light.setAttribute(name, new THREE.BufferAttribute(out, s, A.normalized));
  }
  return light;
}

/** Geometry geo gathered on a grid `cell` wide, by a plan of its own. */
const gathered = (geo, cell) => gatherWith(gatherPlan(geo, cell), geo);

export { gatherPlan, gatherWith, gathered };
