/**
 * Cloth hung on a body until it lies still: a mesh of threads as long as the cloth was cut, larger than the body under it, let fall
 * against the body in many small steps, so that it hangs from the shoulders, gathers over a belt, stacks on a cuff and falls in
 * folds of its own where there is more of it than room. It is run once, when a person is made: what is drawn is where it came to
 * rest. The same cloth on the same body comes to rest in the same place.
 *
 * @level matter
 * @module
 */
const FALL = 0.00016, // metres a step's weight moves it: how it folds hangs on how long its threads are, not on how fast it falls
  KEPT = 0.985, // of its speed from step to step
  ROUNDS = 2, // times a step its threads are drawn to their length
  FASTEST = 0.012, // metres to a step
  RUB = 0.7, // how hard cloth grips what it lies on: the slope it stays on, as a height over a breadth
  WALK_EVERY = 4, // steps between two looks for the nearest point of the body
  DEEPEST = 0.09; // metres inside a body from which cloth is still brought out

/**
 * Each point's neighbours, as one list and where each point's begin.
 *
 * @param {ArrayLike<number>} index The triangles.
 * @param {number} count How many points.
 * @returns {{ begin: Uint32Array, next: Uint32Array }} The list, and where each begins in it.
 */
function neighboursOf(index, count) {
  const sets = Array.from({ length: count }, () => new Set());
  for (let c = 0; c < index.length; c++) {
    const a = index[c],
      b = index[c % 3 === 2 ? c - 2 : c + 1];
    sets[a].add(b);
    sets[b].add(a);
  }
  const begin = new Uint32Array(count + 1);
  for (let i = 0; i < count; i++) begin[i + 1] = begin[i] + sets[i].size;
  const next = new Uint32Array(begin[count]);
  for (let i = 0; i < count; i++) next.set([...sets[i]], begin[i]);
  return { begin, next };
}

/** The point of a body nearest to a place, walking over its skin from one of its points, on the limb `own` (0 any). */
function nearestFrom({ at, begin, next, limb }, from, x, y, z, own = 0) {
  let best = from,
    d = (at[from * 3] - x) ** 2 + (at[from * 3 + 1] - y) ** 2 + (at[from * 3 + 2] - z) ** 2;
  for (;;) {
    let step = -1;
    for (let n = begin[best]; n < begin[best + 1]; n++) {
      const q = next[n] * 3,
        e = (at[q] - x) ** 2 + (at[q + 1] - y) ** 2 + (at[q + 2] - z) ** 2;
      if (e < d && !(own && limb[next[n]] && limb[next[n]] !== own)) {
        d = e;
        step = next[n];
      }
    }
    if (step < 0) return best;
    best = step;
  }
}

/**
 * For each place, the nearest point of a body, looked for everywhere, on the limb it is of (`limbs`, 0 any).
 *
 * @param {ArrayLike<number>} at The places, three numbers each.
 * @returns {Int32Array | Uint32Array} The number of a point for each.
 */
function nearestOf({ at: body, limb }, at, limbs = null) {
  const cell = 0.05,
    grid = new Map(),
    key = (i, j, k) => ((i + 512) * 1024 + j + 512) * 1024 + k + 512;
  for (let q = 0; q < body.length; q += 3) {
    const id = key(Math.floor(body[q] / cell), Math.floor(body[q + 1] / cell), Math.floor(body[q + 2] / cell)),
      list = grid.get(id);
    if (list) list.push(q);
    else grid.set(id, [q]);
  }
  const out = new Uint32Array(at.length / 3);
  for (let start = 0; start < at.length; start += 3) {
    const [x, y, z] = [at[start], at[start + 1], at[start + 2]],
      [ci, cj, ck] = [Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell)];
    const own = limbs ? limbs[start / 3] : 0;
    let best = Infinity;
    for (let r = 0; r < 24 && best > ((r - 1) * cell) ** 2; r++)
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++)
          // only the shell of the cube: what is within it was looked through before
          for (let k = -r; k <= r; k += Math.abs(i) === r || Math.abs(j) === r ? 1 : 2 * r) {
            const list = grid.get(key(ci + i, cj + j, ck + k));
            if (list)
              for (const q of list) {
                const d = (body[q] - x) ** 2 + (body[q + 1] - y) ** 2 + (body[q + 2] - z) ** 2;
                if (d < best && !(own && limb[q / 3] && limb[q / 3] !== own)) {
                  best = d;
                  out[start / 3] = q / 3;
                }
              }
          }
  }
  return out;
}

// Brings point q of the cloth out to the skin it is d from, k of the way, along N from h; it slides over it only as far as its weight on
// the skin does not hold it, or what binds it there.
function rubbed(points, before, start, normals, hit, depth, k, bound) {
  points[start] -= normals[hit] * depth * k;
  points[start + 1] -= normals[hit + 1] * depth * k;
  points[start + 2] -= normals[hit + 2] * depth * k;
  const sx = points[start] - before[start],
    sy = points[start + 1] - before[start + 1],
    sz = points[start + 2] - before[start + 2],
    out = sx * normals[hit] + sy * normals[hit + 1] + sz * normals[hit + 2],
    tx = sx - out * normals[hit],
    ty = sy - out * normals[hit + 1],
    tz = sz - out * normals[hit + 2],
    slide = Math.sqrt(tx * tx + ty * ty + tz * tz);
  if (!(slide > 0)) return;
  const stay = Math.min(1, Math.max((RUB * Math.abs(depth)) / slide, bound));
  points[start] -= tx * stay;
  points[start + 1] -= ty * stay;
  points[start + 2] -= tz * stay;
}

/**
 * @param {object} cloth
 * @param {Float64Array} cloth.at - Where its points begin; where they come to rest is written over them.
 * @param {ArrayLike<number>} cloth.index
 * @param {function(number, number): number} cloth.rest - How long the thread between two of its points is.
 * @param {object[]} cloth.bodies - What it lies on (clothBody).
 * @param {object} [cloth.hull] - What it is thrown over, as one taut skin (dressed-hull.js).
 * @param {Uint8Array} [cloth.limbs] - Which limb of the bodies each of its points is on (clothBody), 0 for any.
 * @param {Float64Array} [cloth.held] - How firmly a point is held where it begins: 0 not at all, 1 fast.
 * @param {Float64Array} [cloth.girt] - How firmly a point is bound down onto the body: 0 not at all, 1 a belt.
 * @param {number} [cloth.stiff=0.12] - How far it keeps from bending sharply: 0 silk, 0.5 thick hide.
 * @param {number} [cloth.thick=0.003] - How far off what is under it it lies (metres).
 * @param {number} [cloth.steps=220]
 */
function drape({
  at: points,
  index,
  rest,
  bodies,
  hull = null,
  limbs = null,
  held = null,
  girt = null,
  stiff = 0.12,
  thick = 0.003,
  steps = 220,
}) {
  const count = points.length / 3,
    pairs = new Map(),
    ends = [],
    long = [],
    pull = [];
  // the threads, and across each pair of triangles one that keeps the cloth from folding flat
  for (let c = 0; c < index.length; c++) {
    const a = index[c],
      b = index[c % 3 === 2 ? c - 2 : c + 1],
      far = index[c % 3 === 0 ? c + 2 : c - 1],
      key = a < b ? a * count + b : b * count + a,
      other = pairs.get(key);
    if (other === undefined) {
      pairs.set(key, far);
      ends.push(a, b);
      long.push(rest(a, b));
      pull.push(1);
    } else if (stiff > 0 && other !== far) {
      ends.push(other, far);
      long.push(rest(other, far));
      pull.push(stiff);
    }
  }
  const links = long.length,
    endStarts = Uint32Array.from(ends, i => i * 3),
    lengthsSquared = Float64Array.from(long, l => l * l),
    pulls = Float64Array.from(pull),
    before = Float64Array.from(points),
    start = held && Float64Array.from(points),
    way = new Float64Array(3),
    near = bodies.map(b => nearestOf(b, points, limbs));
  for (let step = 0; step < steps; step++) {
    for (let start = 0; start < points.length; start += 3) {
      let dx = (points[start] - before[start]) * KEPT,
        dy = (points[start + 1] - before[start + 1]) * KEPT - FALL,
        dz = (points[start + 2] - before[start + 2]) * KEPT;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l > FASTEST) {
        const k = FASTEST / l;
        dx *= k;
        dy *= k;
        dz *= k;
      }
      before[start] = points[start];
      before[start + 1] = points[start + 1];
      before[start + 2] = points[start + 2];
      points[start] += dx;
      points[start + 1] += dy;
      points[start + 2] += dz;
    }
    for (let n = 0; n < links * ROUNDS; n++) {
      // one way over the cloth, then back, so that it is not drawn to one side
      const i = n < links ? n : 2 * links - 1 - n,
        from = endStarts[i * 2],
        to = endStarts[i * 2 + 1],
        dx = points[to] - points[from],
        dy = points[to + 1] - points[from + 1],
        dz = points[to + 2] - points[from + 2],
        // half of what it is too long by, near enough, with no root to take
        k = (0.5 - lengthsSquared[i] / (dx * dx + dy * dy + dz * dz + lengthsSquared[i])) * pulls[i];
      points[from] += dx * k;
      points[from + 1] += dy * k;
      points[from + 2] += dz * k;
      points[to] -= dx * k;
      points[to + 1] -= dy * k;
      points[to + 2] -= dz * k;
    }
    for (let n = 0; n < bodies.length; n++) {
      const body = bodies[n],
        home = near[n],
        { at: B, normal: bodyNormals, off } = body;
      for (let i = 0; i < count; i++) {
        const start = i * 3;
        if ((step + i) % WALK_EVERY === 0)
          home[i] = nearestFrom(body, home[i], points[start], points[start + 1], points[start + 2], limbs ? limbs[i] : 0);
        const h = home[i] * 3,
          d =
            (points[start] - B[h]) * bodyNormals[h] +
            (points[start + 1] - B[h + 1]) * bodyNormals[h + 1] +
            (points[start + 2] - B[h + 2]) * bodyNormals[h + 2] -
            off[home[i]] -
            thick,
          bound = girt ? girt[i] : 0;
        if (d < 0 ? d > -DEEPEST : bound > 0 && n === 0) {
          rubbed(points, before, start, bodyNormals, h, d, d < 0 ? 1 : bound, bound);
        }
      }
    }
    if (hull)
      for (let q = 0; q < points.length; q += 3) {
        const d = hull.touch(points[q], points[q + 1], points[q + 2], way) - thick;
        if (d < 0) rubbed(points, before, q, way, 0, d, 1, 0);
      }
    if (held)
      for (let i = 0; i < count; i++) {
        const k = held[i];
        if (!k) continue;
        for (let c = i * 3; c < i * 3 + 3; c++) points[c] += (start[c] - points[c]) * k;
      }
  }
}

export { drape, nearestOf, neighboursOf };
