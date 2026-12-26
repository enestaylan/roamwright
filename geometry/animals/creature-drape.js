/**
 * What a creature wears, laid on its skin: straps, cloths and plates whose points stand on the body's own field (creature-field.js) and so fit
 * whatever build it has, and never sink into it.
 *
 * @level matter
 * @module
 */

const STEP = 0.02, // how far a ray goes at a time while it is well inside the body
  HALVINGS = 12;

/**
 * Where a ray from inside a body comes out of its skin.
 * @param {object} field
 * @param {number[]} from
 * @param {number[]} way A unit vector.
 * @param {number} [most=0.6] How far it goes at most.
 * @returns {number} How far along the ray.
 */
function reachSkin(field, from, way, most = 0.6) {
  const at = t => field.at(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t);
  let t = 0,
    d = at(0);
  while (d < 0 && t < most) {
    t += Math.max(STEP / 4, Math.min(STEP * 2, -d * 0.7));
    d = at(t);
  }
  let near = Math.max(0, t - STEP * 2),
    far = t;
  if (at(near) >= 0) near = 0;
  for (let i = 0; i < HALVINGS; i++) {
    const mid = (near + far) / 2;
    if (at(mid) < 0) near = mid;
    else far = mid;
  }
  return far;
}

/**
 * A point `lift` off the skin where a ray comes out of it.
 *
 * @param {number[]} from Where the ray begins, inside the body.
 * @param {number[]} way Its direction, a unit vector.
 * @param {object} field The creature's shape as a field.
 * @returns {number[]} The point.
 */
function onSkin(field, from, way, lift = 0) {
  const t = reachSkin(field, from, way) + lift;
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}

/**
 * A sheet through rows of points: its light runs smoothly over it, and it faces away from `inside`.
 * @param {import('../builder/builder.js').GB} builder
 * @param {number[][][]} rows Rows of as many points each.
 * @param {(col: number[], p: number[], u: number, v: number) => void} coat Writes a point's colour and tag into `col`; u along a row
 *   and v from the first row to the last, 0 to 1.
 * @param {object} options
 * @param {(p: number[]) => number[]} options.bind What a point follows: [bone, bone, share of the first].
 * @param {number[]} options.inside A point the sheet goes round.
 * @param {boolean} [options.ring] Each row's last point runs on to its first.
 */
function sheet(builder, rows, coat, { bind, inside, ring = false }) {
  const n = rows.length,
    around = rows[0].length,
    col = [0, 0, 0, 0],
    at = (i, j) => rows[Math.max(0, Math.min(n - 1, i))][ring ? (j + around) % around : Math.max(0, Math.min(around - 1, j))],
    normals = rows.map((row, i) =>
      row.map((p, j) => {
        const a = at(i, j + 1),
          b = at(i, j - 1),
          c = at(i + 1, j),
          d = at(i - 1, j),
          u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
          v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]],
          k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          l = Math.hypot(...k) || 1;
        return k.map(x => x / l);
      }),
    ),
    i0 = n >> 1,
    j0 = around >> 1,
    centre = rows[i0][j0],
    k = normals[i0][j0],
    out = (centre[0] - inside[0]) * k[0] + (centre[1] - inside[1]) * k[1] + (centre[2] - inside[2]) * k[2] >= 0 ? 1 : -1,
    put = (i, j) => {
      const p = at(i, j),
        q = normals[i][ring ? j % around : j],
        [b1, b2, w] = bind(p);
      coat(col, p, j / (ring ? around : around - 1), i / (n - 1));
      builder.tv = col[3];
      builder.raw(p[0], p[1], p[2], q[0] * out, q[1] * out, q[2] * out, col[0], col[1], col[2], b1, b2, w);
    };
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < (ring ? around : around - 1); j++)
      for (const [rowStep, columnStep] of out > 0
        ? [
            [0, 0],
            [0, 1],
            [1, 1],
            [0, 0],
            [1, 1],
            [1, 0],
          ]
        : [
            [0, 0],
            [1, 1],
            [0, 1],
            [0, 0],
            [1, 0],
            [1, 1],
          ])
        put(i + rowStep, j + columnStep);
}

/**
 * A strap through points on the skin, `half` wide to either side, its face `thick` off the skin and its edges turned down to it.
 * @param {import('../builder/builder.js').GB} gb
 * @param {number[][]} line Its middle line, each point [x, y, z, nx, ny, nz] with the way out of the skin there.
 * @param {object} o
 * @param {number} o.half
 * @param {number} o.thick
 * @param {number[]} o.colour
 * @param {boolean} o.edges Whether its edges are drawn.
 * @param {(p: number[]) => number[]} o.bind See `sheet`.
 * @param {boolean} [o.ring] Its last point runs on to its first.
 */
/**
 * Draws a line of points on a skin tight, as a strap is when it is buckled: it spans the hollows it would otherwise sink into.
 *
 * @param {number[][]} line Points as `strap` takes them, changed in place.
 * @param {number[]} middle A point inside the body the strap goes round.
 * @param {boolean} [ring] The line closes on itself.
 * @returns {number[][]} `line`.
 */
function taut(line, middle, ring = false) {
  const n = line.length,
    far = p => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]);
  for (let pass = 0; pass < 12; pass++)
    for (let i = ring ? 0 : 1; i < (ring ? n : n - 1); i++) {
      const p = line[i],
        a = line[(i + n - 1) % n],
        b = line[(i + 1) % n],
        mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        out = far(mid) / far(p);
      if (out > 1) for (let c = 0; c < 3; c++) p[c] = middle[c] + (p[c] - middle[c]) * out;
    }
  return line;
}

/**
 * A strap laid along a line on a body: a girth, a rein, a harness.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {number[][]} line Its points: x, y, z and the way out there.
 * @param {object} o
 * @param {number} o.half Half its breadth.
 * @param {number} o.thick How thick it is.
 * @param {number[]} o.colour Linear colour.
 * @param {number[]} [o.edges] Its edges' colour.
 * @param {Function} o.bind The bones a point of it follows.
 * @param {boolean} [o.ring=false] Whether it closes on itself.
 * @param {boolean} [o.back=false] Whether its inner face is drawn too, for one that hangs free of the body.
 */
function strap(builder, line, { half, thick, colour, edges, bind, ring = false, back = false }) {
  const n = line.length,
    rows = line.map((p, i) => {
      const a = line[ring ? (i + n - 1) % n : Math.max(0, i - 1)],
        b = line[ring ? (i + 1) % n : Math.min(n - 1, i + 1)],
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        nn = [p[3], p[4], p[5]],
        s = [t[1] * nn[2] - t[2] * nn[1], t[2] * nn[0] - t[0] * nn[2], t[0] * nn[1] - t[1] * nn[0]],
        l = Math.hypot(...s) || 1,
        across = s.map(v => v / l),
        point = (w, h) => [0, 1, 2].map(c => p[c] + across[c] * w + nn[c] * h),
        bones = bind(p);
      return { nn, across, bones, faces: [point(-half, 0), point(-half * 0.8, thick), point(half * 0.8, thick), point(half, 0)] };
    }),
    put = (r, k, normal, tone) => {
      const p = r.faces[k];
      builder.raw(p[0], p[1], p[2], normal[0], normal[1], normal[2], colour[0] * tone, colour[1] * tone, colour[2] * tone, ...r.bones);
    },
    // Moving from k to k+1 runs across the strap and a to b along it, so this triangle order winds every face outward.
    quad = (a, b, k, next, normalOf, tone) => {
      for (const [r, c] of [
        [a, k],
        [b, next],
        [b, k],
        [a, k],
        [a, next],
        [b, next],
      ])
        put(r, c, normalOf(r), tone);
    };
  for (let i = 0; i < (ring ? n : n - 1); i++) {
    const a = rows[i],
      b = rows[(i + 1) % n];
    quad(a, b, 1, 2, r => r.nn, 1);
    if (back) quad(a, b, 3, 0, r => r.nn.map(v => -v), 0.78);
    if (!edges) continue;
    quad(a, b, 0, 1, r => r.across.map(v => -v), 0.6);
    quad(a, b, 2, 3, r => r.across, 0.6);
  }
}

export { onSkin, reachSkin, sheet, strap, taut };
