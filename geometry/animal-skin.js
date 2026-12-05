import { createCentripetalProfile } from '../math/curve.js';
import { hashNumber } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { TRS } from './primitives.js';
import { SHAPES } from './animal-shapes.js';

// ════════════════════════════════════════════════════════════════════════
//  The skin of a beast (a dog, a horse): tubes lofted along a path in the body's upright plane, each ring with its own
//  width, rise and fall, so a ribcage, a tucked belly, a thigh or a muzzle is a list of stations; and the locks of a coat.
//  Everything goes into a GB as weighted vertices (GB.raw): x is the beast's side, y up, z its nose.
// ════════════════════════════════════════════════════════════════════════
const _p = [], // ring points of the tube being built
  _n = [], // and their normals
  _c = [], // the centre and tangent of each ring: y, z, ty, tz, radius
  _x = [], // and each ring's place to the side
  _col = [0, 0, 0, 0], // a vertex's colour and tag, as a coat function fills it
  _fur = [0, 0, 0, 1, 0, -1], // a lock as a fur function fills it: length, lift, width, how many at the point, the tips' shade, the tips' bone
  _bw = [0, 0, 1], // a vertex's two bones and the first one's weight, as a bind function fills it
  EYE_TAG = 2, // the tag of an eye's surface: wet and glossy, so it catches the light (as a figure material reads its tags)
  DARK_EYE = [0.02, 0.016, 0.014];

// A lock of the coat: two crossed blades rooted at p, lying along d (a unit vector), shaded as the skin they grow from.
// The roots follow the skin's bones; the tips may follow another (tip: a bone), which is how hackles and a mane rise.
function lock(gb, p, d, n, len, wide, root, end, b1, b2, w, tip = -1) {
  const ax = d[1] * n[2] - d[2] * n[1],
    ay = d[2] * n[0] - d[0] * n[2],
    az = d[0] * n[1] - d[1] * n[0],
    al = Math.hypot(ax, ay, az) || 1,
    h = wide / 2,
    tx = p[0] + d[0] * len,
    ty = p[1] + d[1] * len,
    tz = p[2] + d[2] * len,
    tb = tip < 0 ? b1 : tip,
    tb2 = tip < 0 ? b2 : tip,
    tw = tip < 0 ? w : 1;
  // one blade lying in the coat, one standing on it
  for (const [sx, sy, sz] of [
    [(ax / al) * h, (ay / al) * h, (az / al) * h],
    [n[0] * h, n[1] * h, n[2] * h],
  ]) {
    gb.raw(p[0] - sx, p[1] - sy, p[2] - sz, n[0], n[1], n[2], root[0], root[1], root[2], b1, b2, w);
    gb.raw(p[0] + sx, p[1] + sy, p[2] + sz, n[0], n[1], n[2], root[0], root[1], root[2], b1, b2, w);
    gb.raw(tx, ty, tz, n[0], n[1], n[2], end[0], end[1], end[2], tb, tb2, tw);
  }
}

// A skin lofted through stations along a path. A station is [y, z, half-width, rise, fall, bone, squareness, lean, level]: the
// section stands across the path, `rise` on the side that is up when the path runs forward (the front, when it runs down a leg) and
// `fall` on the other; `bone` is a place along o.chain (1.5: halfway between its second and third bones); squareness 2 is an
// ellipse, more is boxier; lean moves the station outwards (inwards when negative) from the path's own side. A thigh is better
// described by its edges at each height than by sections across its bone, so a station may lie `level` (0 to 1): level, the
// section lies across the body's upright plane at the station's height, `rise` towards the nose and `fall` towards the tail
// (geometry/animal-haunch.js). The stations are joined by a spline, o.sub rings to a span, o.around points to a ring.
//   o.x, o.side   the path's place to the side, and -1 to mirror the section for a left limb
//   o.coat(col, x, y, z, nx, ny, nz, a, v)   fills col with the colour and the tag (how smooth) at a point
//   o.warp(p, q, a, v)   moves the point p[q..q+2] before the normals are found (a socket, a muscle, a toe)
//   o.bind(bw, x, y, z)   fills bw with a point's own two bones and the first one's weight, instead of the chain's
//   o.fur(out, x, y, z, nx, ny, nz, a, v)   fills out with a lock's length, lift (0 lying to 1 standing) and width, then optionally how
//                 many locks stand at the point, the shade of their tips, and the bone the tips follow; or returns false
//   o.lay   which way the coat lies along the path: -1 back towards the first station, 1 on towards the last
//   o.droop how heavily the locks hang (a mane hangs straight down)
//   o.arc   [from, to]: only that part of each ring, as an open sheet (angles from the side, a quarter turn is the top)
function tube(gb, S, o) {
  const n = S.length,
    sub = o.sub ?? 3,
    seg = o.around ?? 12,
    rings = (n - 1) * sub + 1,
    side = o.side ?? 1,
    x0 = o.x ?? 0,
    chain = o.chain,
    arc = o.arc,
    angle = j => (arc ? arc[0] + ((arc[1] - arc[0]) * j) / (seg - 1) : (j / seg) * TAU),
    P = _p,
    N = _n,
    R = _c,
    X = _x;
  const at = createCentripetalProfile(S);
  for (let r = 0; r < rings; r++) {
    const i = Math.min(n - 2, (r / sub) | 0),
      t = r / sub - i,
      y = at(i, 0, t),
      z = at(i, 1, t),
      w = Math.max(0, at(i, 2, t)),
      u = Math.max(0, at(i, 3, t)),
      d = Math.max(0, at(i, 4, t)),
      level = Math.min(1, Math.max(0, at(i, 8, t))), // how far this ring lies level instead of across the path
      e = 2 / ((S[i][6] ?? 2) + ((S[i + 1][6] ?? 2) - (S[i][6] ?? 2)) * t),
      xc = x0 + side * ((S[i][7] ?? 0) + ((S[i + 1][7] ?? 0) - (S[i][7] ?? 0)) * t);
    let ty = at(i, 0, t + 0.02) - at(i, 0, t - 0.02),
      tz = at(i, 1, t + 0.02) - at(i, 1, t - 0.02);
    const tl = Math.hypot(ty, tz) || 1;
    ty /= tl;
    tz /= tl;
    R[r * 5] = y;
    R[r * 5 + 1] = z;
    R[r * 5 + 2] = ty;
    R[r * 5 + 3] = tz;
    R[r * 5 + 4] = Math.max(w, u, d);
    X[r] = xc;
    for (let j = 0; j < seg; j++) {
      const a = angle(j),
        c = Math.cos(a),
        s = Math.sin(a),
        cx = Math.sign(c) * Math.abs(c) ** e,
        sy = Math.sign(s) * Math.abs(s) ** e * (s > 0 ? u : d),
        q = (r * seg + j) * 3;
      P[q] = xc + side * cx * w;
      P[q + 1] = y + tz * sy * (1 - level);
      P[q + 2] = z + sy * (level - ty * (1 - level));
      if (o.warp) o.warp(P, q, a, r / (rings - 1));
    }
  }
  // normals from the neighbours in the grid, turned outwards; a ring closed to a point looks along the path
  for (let r = 0; r < rings; r++)
    for (let j = 0; j < seg; j++) {
      const q = (r * seg + j) * 3,
        A = (r * seg + (arc ? Math.max(0, j - 1) : (j + seg - 1) % seg)) * 3,
        B = (r * seg + (arc ? Math.min(seg - 1, j + 1) : (j + 1) % seg)) * 3,
        C = (Math.max(0, r - 1) * seg + j) * 3,
        D = (Math.min(rings - 1, r + 1) * seg + j) * 3,
        ax = P[B] - P[A],
        ay = P[B + 1] - P[A + 1],
        az = P[B + 2] - P[A + 2],
        bx = P[D] - P[C],
        by = P[D + 1] - P[C + 1],
        bz = P[D + 2] - P[C + 2];
      let nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9 || R[r * 5 + 4] < 1e-5) {
        const end = r < rings / 2 ? -1 : 1;
        nx = 0;
        ny = R[r * 5 + 2] * end;
        nz = R[r * 5 + 3] * end;
      } else {
        const out = nx * (P[q] - X[r]) + ny * (P[q + 1] - R[r * 5]) + nz * (P[q + 2] - R[r * 5 + 1]) < 0 ? -1 / l : 1 / l;
        nx *= out;
        ny *= out;
        nz *= out;
      }
      N[q] = nx;
      N[q + 1] = ny;
      N[q + 2] = nz;
    }
  const col = _col,
    bones = r => {
      const i = Math.min(n - 2, (r / sub) | 0),
        f = S[i][5] + (S[i + 1][5] - S[i][5]) * (r / sub - i),
        k = Math.min(chain.length - 1, f | 0);
      return [chain[k], chain[Math.min(chain.length - 1, k + 1)], 1 - (f - k)];
    },
    put = (r, j, bw) => {
      const q = (r * seg + (j % seg)) * 3,
        a = angle(j % seg);
      o.coat(col, P[q], P[q + 1], P[q + 2], N[q], N[q + 1], N[q + 2], a, r / (rings - 1));
      gb.tv = col[3];
      if (o.bind) o.bind((bw = _bw), P[q], P[q + 1], P[q + 2]);
      gb.raw(P[q], P[q + 1], P[q + 2], N[q], N[q + 1], N[q + 2], col[0], col[1], col[2], bw[0], bw[1], bw[2]);
    };
  // the grid's triangles wound to face where the normals face (a mirrored side or a path run backwards turns them), so that a
  // single-sided material shows the outside
  const cols = arc ? seg - 1 : seg,
    turn = facing(P, N, rings, seg, cols) < 0 ? 1 : 0;
  for (let r = 0; r < rings - 1; r++) {
    const b0 = bones(r),
      b1 = bones(r + 1),
      shut0 = R[r * 5 + 4] < 1e-5,
      shut1 = R[(r + 1) * 5 + 4] < 1e-5;
    for (let j = 0; j < cols; j++) {
      if (!shut1) {
        put(r, j, b0);
        put(r + 1, j + turn, b1);
        put(r + 1, j + 1 - turn, b1);
      }
      if (!shut0) {
        put(r, j, b0);
        put(r + 1 - turn, j + 1, turn ? b0 : b1);
        put(r + turn, j + 1, turn ? b1 : b0);
      }
    }
  }
  if (!o.fur) return;
  // the coat's locks, rooted at the grid's points and scattered between them, lying along the path and falling a little under their weight
  const lay = o.lay ?? -1,
    droop = o.droop ?? 0.25,
    fur = _fur,
    p = [0, 0, 0],
    d = [0, 0, 0],
    nn = [0, 0, 0],
    end = [0, 0, 0];
  for (let r = 1; r < rings - 1; r++) {
    const bw = bones(r);
    for (let j = 0; j < seg; j++) {
      const q = (r * seg + j) * 3,
        qa = (r * seg + ((j + 1) % seg)) * 3, // the next point round the ring, and the next along the path: locks stand between
        qv = ((r + 1) * seg + j) * 3,
        a = angle(j),
        v = r / (rings - 1);
      fur[3] = 1;
      fur[4] = 0;
      fur[5] = -1;
      if (o.fur(fur, P[q], P[q + 1], P[q + 2], N[q], N[q + 1], N[q + 2], a, v) === false || fur[0] <= 0) continue;
      const lift = fur[1];
      d[0] = N[q] * lift;
      d[1] = R[r * 5 + 2] * lay * (1 - lift) + N[q + 1] * lift - droop * (1 - lift);
      d[2] = R[r * 5 + 3] * lay * (1 - lift) + N[q + 2] * lift;
      const dl = Math.hypot(d[0], d[1], d[2]) || 1;
      d[0] /= dl;
      d[1] /= dl;
      d[2] /= dl;
      nn[0] = N[q];
      nn[1] = N[q + 1];
      nn[2] = N[q + 2];
      for (let k = 0; k < (fur[3] || 1); k++) {
        const ta = hashNumber(q + k),
          tv = hashNumber(q + k + 0.5);
        for (let i = 0; i < 3; i++) p[i] = P[q + i] + (P[qa + i] - P[q + i]) * ta + (P[qv + i] - P[q + i]) * tv;
        o.coat(col, p[0], p[1], p[2], nn[0], nn[1], nn[2], a, v);
        gb.tv = col[3];
        const shade = fur[4] || 1.1; // tips paler than the roots, or darker where the guard hairs are tipped
        end[0] = col[0] * shade;
        end[1] = col[1] * shade;
        end[2] = col[2] * shade;
        lock(gb, p, d, nn, fur[0] * (0.8 + 0.4 * hashNumber(q + k + 0.25)), fur[2], col, end, bw[0], bw[1], bw[2], fur[5]);
      }
    }
  }
}

// Which way a tube's grid is wound against its normals: the sum over its quads of the first triangle's turn along the normal at its
// corner (positive: the triangles (r, j), (r + 1, j), (r + 1, j + 1) face outwards).
function facing(P, N, rings, seg, cols) {
  let sum = 0;
  for (let r = 0; r < rings - 1; r++)
    for (let j = 0; j < cols; j++) {
      const q = (r * seg + j) * 3,
        b = ((r + 1) * seg + j) * 3,
        c = ((r + 1) * seg + ((j + 1) % seg)) * 3,
        ux = P[b] - P[q],
        uy = P[b + 1] - P[q + 1],
        uz = P[b + 2] - P[q + 2],
        vx = P[c] - P[q],
        vy = P[c + 1] - P[q + 1],
        vz = P[c + 2] - P[q + 2];
      sum += (uy * vz - uz * vy) * N[q] + (uz * vx - ux * vz) * N[q + 1] + (ux * vy - uy * vx) * N[q + 2];
    }
  return sum;
}

// A leaf of skin standing on a base: an ear. It runs `len` along `up` from `base`, `wide` across `across` at its broadest, cupped
// towards `front`; past `fold` of its length (1: no fold) the rest tips over forwards. All its points follow one bone. point: 0 a
// leaf rounded at its root, 1 a triangle broadest at its root (a cat's ear). both: drawn on both faces, for a material that shows
// only the side a triangle faces (a herd's): its inside facing `front`, the back of it in the outer colour facing away.
function leaf(gb, base, up, across, front, len, wide, cup, fold, col, inner, bone, point = 0, both = false) {
  const ROWS = 6,
    pt = (i, s) => {
      const t = i / ROWS,
        round = Math.sin(Math.PI * (0.22 + 0.78 * t)) ** 0.8 * (1 - t * t * t),
        half = wide * 0.5 * (point ? round + ((1 - t) ** 0.9 - round) * point : round),
        over = Math.max(0, t - fold), // how far past the fold: from there the leaf goes forwards and down
        along = len * Math.min(t, fold),
        fwd = cup * half * (1 - s * s) * 2 - cup * wide * 0.3 + len * over * 0.9,
        drop = len * over * over * 1.6 - len * over * 0.2;
      return [
        base[0] + up[0] * (along - drop) + across[0] * half * s + front[0] * fwd,
        base[1] + up[1] * (along - drop) + across[1] * half * s + front[1] * fwd,
        base[2] + up[2] * (along - drop) + across[2] * half * s + front[2] * fwd,
      ];
    },
    put = (i, s, face = 1) => {
      const q = pt(i, s),
        c = s === 0 && face > 0 ? inner : col;
      gb.raw(
        q[0],
        q[1],
        q[2],
        face * (front[0] * 0.6 + across[0] * s * 0.5),
        face * (front[1] * 0.6 + up[1] * 0.4),
        face * (front[2] * 0.6 + across[2] * s * 0.5),
        c[0],
        c[1],
        c[2],
        bone,
        bone,
        1,
      );
    },
    // the triangles of a row as wound below face `front` (true) or away from it, found on one of them
    [a, b, c] = [pt(2, -1), pt(3, -1), pt(3, 0)],
    u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    forward = (u[1] * v[2] - u[2] * v[1]) * front[0] + (u[2] * v[0] - u[0] * v[2]) * front[1] + (u[0] * v[1] - u[1] * v[0]) * front[2] > 0,
    // the two triangles of a cell of the grid, wound the rows' own way or (reversed) the other
    quad = (i, s, face, reversed) => {
      const k = reversed ? 1 : 0;
      put(i, s, face);
      put(i + 1, s + k, face);
      put(i + 1, s + 1 - k, face);
      put(i, s, face);
      put(i + 1 - k, s + 1, face);
      put(i + k, s + 1, face);
    };
  for (let i = 0; i < ROWS; i++)
    for (const s of [-1, 0])
      if (!both) quad(i, s, 1, false);
      else {
        quad(i, s, 1, !forward);
        quad(i, s, -1, forward);
      }
}

// A lock of long hair (a mane's, a tail's): a ribbon through pts ([x, y, z] each), its face turned to outs (unit vectors, one a
// point), `half` wide at the root and narrowing to the tip, shaded from col at the root to tip at the end; bind(u) gives the bones
// [b1, b2, weight of b1] of the point u of the way along; taper: how much narrower it is at its tip. Its edges are rounded by
// their normals (round: how far they turn), so a few strands read as a lock.
function ribbon(gb, pts, outs, half, col, tip, bind, taper = 0.8, round = 0.6) {
  const last = pts.length - 1,
    rows = [];
  for (let i = 0; i <= last; i++) {
    const p = pts[i],
      a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(last, i + 1)],
      n = outs[i],
      u = i / last,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    let sx = dy * n[2] - dz * n[1],
      sy = dz * n[0] - dx * n[2],
      sz = dx * n[1] - dy * n[0];
    const sl = Math.hypot(sx, sy, sz) || 1,
      wide = half * (1 - taper * u * u),
      bw = bind(u),
      c = [0, 1, 2].map(k => col[k] + (tip[k] - col[k]) * u);
    sx /= sl;
    sy /= sl;
    sz /= sl;
    rows.push(
      [-1, 1].map(k => [
        p[0] + sx * wide * k,
        p[1] + sy * wide * k,
        p[2] + sz * wide * k,
        n[0] * 0.8 + sx * round * k,
        n[1] * 0.8 + sy * round * k,
        n[2] * 0.8 + sz * round * k,
        k < 0 ? c.map(v => v * (1 - round / 3)) : c, // darker down one edge, as strands lie over one another
        bw,
      ]),
    );
  }
  const put = v => gb.raw(v[0], v[1], v[2], v[3], v[4], v[5], v[6][0], v[6][1], v[6][2], v[7][0], v[7][1], v[7][2]);
  for (let i = 0; i < last; i++) {
    const [a, b] = rows[i],
      [c, d] = rows[i + 1];
    put(a);
    put(b);
    put(d);
    put(a);
    put(d);
    put(c);
  }
}

// A quad of four vertices ([x, y, z, nx, ny, nz, r, g, b] each) in order round it, wound to face the way its first vertex's
// normal points, on bones b1 and b2 (b1's share w).
function facet(gb, A, B, C, D, b1, b2 = b1, w = 1) {
  const ux = B[0] - A[0],
    uy = B[1] - A[1],
    uz = B[2] - A[2],
    vx = C[0] - A[0],
    vy = C[1] - A[1],
    vz = C[2] - A[2],
    facing = (uy * vz - uz * vy) * A[3] + (uz * vx - ux * vz) * A[4] + (ux * vy - uy * vx) * A[5] >= 0,
    order = facing ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
  for (const V of order) gb.raw(V[0], V[1], V[2], V[3], V[4], V[5], V[6], V[7], V[8], b1, b2, w);
}

// An eye: a glossy ball at (x, y, z) with half-sizes (rx, ry, rz), turned `turn` about y. The builder keeps tags (gb.tg = []).
function eye(gb, x, y, z, rx, ry, rz, col = DARK_EYE, turn = 0) {
  const tag = gb.tv;
  gb.tv = EYE_TAG;
  gb.add(SHAPES.sph, col, TRS(x, y, z, rx, ry, rz, turn));
  gb.tv = tag;
}

export { EYE_TAG, eye, facet, leaf, ribbon, tube };
