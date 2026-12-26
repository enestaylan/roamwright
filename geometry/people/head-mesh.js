/**
 * The mesh laid once over the sculpted head (head-form.js): points in rings along the lids, the fold over them, the edge of the
 * lips, the line where they meet and the rims of the nostrils, and between the rings as many as the form needs, joined into one
 * surface from the crown to the root of the neck. It is open at the eyes, the mouth and the nostrils, whose edges turn inward.
 * @module
 */
import { delaunay } from '../../math/plane/delaunay.js';
import { bell, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { madeAhead } from './garment-data.js';
import { headAsText, headFromText } from './head-mesh-text.js';
import { turnEdges } from '../meshes/mesh-even.js';
import { BROW, EYE, LOWER_LIP, NOSTRIL, SEAM, UPPER_LIP, WING, headForm } from './head-form.js';
import { outward, spreadHollow, stretch } from './head-mesh-ease.js';

const MIDDLE = [0, -20, 0], // every point of the head and neck is seen from here, so a direction from it names a point
  NECK_FOOT = -186, // where the mesh ends below
  NECK_AXIS = -22;

/** Which ring a point lies on, if any. */
const RING = { none: 0, upperLid: 1, lowerLid: 2, upperSeam: 3, lowerSeam: 4, nostril: 5, foot: 6, inner: 7 };

/**
 * A smooth line through points, at a share of its length by the first number.
 *
 * @param {number} x The first number.
 * @returns {number} The second there.
 */
function along(points, x) {
  let i = 1;
  while (i < points.length - 1 && x > points[i][0]) i++;
  const [a, b] = [points[i - 1], points[i]],
    before = points[i - 2] ?? a,
    after = points[i + 1] ?? b,
    span = b[0] - a[0],
    t = clamp((x - a[0]) / span, 0, 1),
    ma = i > 1 ? (b[1] - before[1]) / (b[0] - before[0]) : (b[1] - a[1]) / span,
    mb = i < points.length - 1 ? (after[1] - a[1]) / (after[0] - a[0]) : (b[1] - a[1]) / span,
    t2 = t * t,
    t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * span * ma + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * span * mb;
}

const _g = [0, 0, 0];
/**
 * Moves a point onto the head's surface by the shortest way.
 *
 * @param {number[]} p The point, millimetres; changed.
 * @returns {number[]} `p`.
 */
function settle(p) {
  for (let i = 0; i < 10; i++) {
    const d = headForm.distance(p[0], p[1], p[2]);
    if (Math.abs(d) < 0.004) break;
    headForm.gradient(p[0], p[1], p[2], _g, 0.25);
    p[0] -= _g[0] * d * 0.92;
    p[1] -= _g[1] * d * 0.92;
    p[2] -= _g[2] * d * 0.92;
  }
  return p;
}
// The outermost point of the head on a line from (x, y, z) outward along a direction of unit length.
function outermost(x, y, z, dx, dy, dz, from = 190) {
  let t = from;
  for (let i = 0; i < 60 && t > 0; i++) {
    const d = headForm.distance(x + dx * t, y + dy * t, z + dz * t);
    if (d < 0.01) break;
    t -= d * 0.85;
  }
  return [x + dx * t, y + dy * t, z + dz * t];
}
const inFront = (x, y) => outermost(x, y, 40, 0, 0, 1, 90);

/**
 * The edge of a lid at a share t from the inner corner to the outer: `up` 1 the upper, -1 the lower; `r` from the ball's middle.
 *
 * @param {number} [open=1] How far the eye is open.
 * @returns {number[]} The point, millimetres.
 */
function lidEdge(t, up, r = EYE.lid, open = 1) {
  const [cx, cy, cz] = EYE.at,
    x = lerp(EYE.inner[0], EYE.outer[0], t),
    skew = up > 0 ? Math.pow(t, 0.86) : Math.pow(t, 1.22), // the upper lid is highest toward the nose, the lower lowest away from it
    arch = Math.pow(4 * skew * (1 - skew), up > 0 ? 0.9 : 0.98),
    base = lerp(EYE.inner[1], EYE.outer[1], t),
    peak = up > 0 ? EYE.up - base : -EYE.low - base,
    y = base + peak * arch * open,
    over = r * r - (x - cx) ** 2 - (y - cy) ** 2,
    corner = lerp(EYE.inner[2], EYE.outer[2], t) - cz + (r - EYE.lid),
    ball = over > 0 ? Math.sqrt(over) : 0,
    k = 3,
    h = clamp(0.5 + (ball - corner) / (2 * k), 0, 1);
  return [x, y, cz + lerp(corner, ball, h) + k * h * (1 - h)];
}

// How far a place across and up lies from a line of such places.
function fromLine(line, x, y) {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = [line[i][0] - ax, line[i][1] - ay],
      t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - bx * t, y - ay - by * t));
  }
  return least;
}

function folds(x, y, z) {
  // under the ear's bowl the head gives way to it (ear-form.js)
  if (x > 50 && z < 20) return -17 * bell(Math.hypot((y + 14) / 14, (z + 9) / 9.5), 1);
  if (z < 55) return 0;
  let out = 0;
  const t = (x - EYE.inner[0]) / (EYE.outer[0] - EYE.inner[0]);
  if (t > -0.25 && t < 1.35 && y < 24 && y > -20) {
    const q = clamp(t, 0.001, 0.999),
      ends = sstep(-0.12, 0.2, t) * sstep(1.3, 0.9, t),
      up = y - lidEdge(q, 1)[1] + 9 * Math.max(0, t - 1),
      low = lidEdge(q, -1)[1] - y,
      fold = EYE.crease * (0.72 + 0.28 * Math.sin(Math.PI * q));
    out += ends * (-0.7 * bell(up - fold, 0.7) + 0.5 * bell(up - fold - 1.9, 1.4));
    out -= 0.12 * ends * bell(low - 5.6, 1.2) * sstep(1.1, 0.6, t);
  }
  if (z > 80 && x > 11 && x < 26 && y < -27 && y > -52)
    out -= 1.3 * bell(fromLine(WING, x, y), 1.5) * sstep(-52, -45, y) * sstep(-28, -35, y);
  // the lips roll in to where they meet
  const mouth = SEAM[SEAM.length - 1][0];
  if (z > 78 && x < mouth + 3 && y < -56 && y > -84) {
    const d = y - along(SEAM, Math.min(x, mouth)),
      wide = d > 0 ? 1.7 : 2.1;
    out -= 2.6 * bell(d, wide) * sstep(mouth + 3, mouth - 7, x);
  }
  return out;
}

// Presses the folds into the points of a mesh that lies on the form.
function press(at, ring) {
  for (let i = 0; i < ring.length; i++) {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
      out = ring[i] && ring[i] !== RING.upperSeam && ring[i] !== RING.lowerSeam ? 0 : folds(x, y, z);
    if (!out) continue;
    headForm.gradient(x, y, z, _g, 0.6);
    for (let k = 0; k < 3; k++) at[i * 3 + k] += _g[k] * out;
  }
}

// How far apart points stand on the plain parts of the head (millimetres).
function spacing(x, y, z) {
  const front = sstep(20, 62, z) * sstep(-135, -112, y) * sstep(58, 38, y),
    nose = Math.exp(-(((x - 8) / 15) ** 2) - ((y + 38) / 13) ** 2) * sstep(78, 88, z),
    eye = Math.exp(-(((x - 31) / 21) ** 2) - ((y - 2) / 15) ** 2) * sstep(50, 65, z),
    mouth = Math.exp(-(((x - 10) / 24) ** 2) - ((y + 69) / 15) ** 2) * sstep(55, 70, z);
  // closer at the foot of the neck, which passes into the body's skin
  return lerp(lerp(lerp(8.5, 5, sstep(-112, -132, y)), 4.3, front), 1.9, Math.min(1, Math.max(nose, eye * 0.85, mouth * 0.9)));
}

function build(coarse) {
  const at = [], // x, y, z of every point
    plane = [], // where it lies in the plane the mesh is joined in: the crown at the middle, the front to one side
    ring = [],
    share = [], // how far along its ring (0 to 1), and how far out from it a point of the lids lies (millimetres)
    cells = new Map(),
    CELL = 9;
  const key = (x, y, z) => ((Math.floor(x / CELL) + 64) << 14) | ((Math.floor(y / CELL) + 64) << 7) | (Math.floor(z / CELL) + 64);
  const add = (point, kind = RING.none, t = 0, spread = 0) => {
    const i = at.length / 3,
      dx = point[0] - MIDDLE[0],
      dy = point[1] - MIDDLE[1],
      dz = point[2] - MIDDLE[2],
      fall = Math.atan2(Math.hypot(dx, dz), dy), // from straight up
      rho = Math.tan(fall / 2),
      round = Math.atan2(dx, dz);
    at.push(point[0], point[1], point[2]);
    let u = rho * Math.cos(round),
      v = rho * Math.sin(round);
    if (spread) u += spread;
    if (Math.abs(dx) < 1e-9) v = -1e-5 * (100 - u * u); // the middle line bows out a hair, so that no three points of it lie in one line
    plane.push(u, v);
    ring.push(kind);
    share.push(t);
    const c = key(...point);
    if (cells.has(c)) cells.get(c).push(i);
    else cells.set(c, [i]);
    return i;
  };
  const room = (x, y, z, r) => {
    const n = Math.ceil(r / CELL),
      [a, b, c] = [x, y, z].map(v => Math.floor(v / CELL));
    for (let i = a - n; i <= a + n; i++)
      for (let j = b - n; j <= b + n; j++)
        for (let k = c - n; k <= c + n; k++) {
          const held = cells.get(((i + 64) << 14) | ((j + 64) << 7) | (k + 64));
          if (held)
            for (const p of held) if ((at[p * 3] - x) ** 2 + (at[p * 3 + 1] - y) ** 2 + (at[p * 3 + 2] - z) ** 2 < r * r) return false;
        }
    return true;
  };
  const loops = { upperLid: [], lowerLid: [], upperSeam: [], lowerSeam: [], nostril: [], foot: [] };
  // the lids: their edges, then rows over them
  const LID_POINTS = Math.max(7, Math.round(27 / coarse));
  for (let i = 0; i <= LID_POINTS; i++) {
    const t = i / LID_POINTS,
      s = 0.5 - 0.5 * Math.cos(Math.PI * lerp(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0)), // closer together toward the corners
      q = lerp(t, s, 0.55);
    loops.upperLid.push(add(lidEdge(q, 1), RING.upperLid, q));
    if (i && i < LID_POINTS) loops.lowerLid.push(add(lidEdge(q, -1), RING.lowerLid, q));
  }
  const rows = coarse > 1.6 ? [2.5, 5.2] : [0.7, 1.5, 2.4, 3.3, 4.1, 4.7, 5.2, 5.7, 6.3, 7.1, 8.2];
  for (const height of rows)
    for (let i = 0; i <= LID_POINTS; i++) {
      const t = i / LID_POINTS,
        wide = height * 0.7,
        x = lerp(EYE.inner[0] - wide * 0.7, EYE.outer[0] + wide, t),
        q = clamp((x - EYE.inner[0]) / (EYE.outer[0] - EYE.inner[0]), 0.001, 0.999),
        up = lidEdge(q, 1),
        low = lidEdge(q, -1),
        ends = Math.sqrt(clamp(4 * t * (1 - t) * 1.6, 0, 1)),
        a = [x, up[1] + height * ends, up[2]],
        b = [x, low[1] - height * 0.86 * ends, low[2]];
      for (const p of i && i < LID_POINTS ? [a, b] : [a]) {
        const q3 = inFront(p[0], p[1]);
        if (room(...q3, Math.min(0.62, height * 0.7) * coarse)) add(q3);
      }
    }
  // the lips: the line where they meet, the red's edge, and rows between and beyond
  const LIP_POINTS = Math.max(5, Math.round(20 / coarse)),
    MOUTH = SEAM[SEAM.length - 1][0];
  for (let i = 0; i <= LIP_POINTS; i++) {
    const t = i / LIP_POINTS,
      x = MOUTH * Math.pow(t, 0.92),
      y = along(SEAM, x),
      p = inFront(x, y);
    // two points at one place, set apart in the plane so that the mouth is a slit in the mesh
    const apart = 0.0025 * Math.min(1, (along(UPPER_LIP, x) - y) / 3);
    loops.upperSeam.push(add(p, RING.upperSeam, t, i < LIP_POINTS ? -apart : 0));
    if (i < LIP_POINTS) loops.lowerSeam.push(add(p, RING.lowerSeam, t, apart));
  }
  for (const f of coarse > 1.6 ? [1] : [0.14, 0.32, 0.52, 0.72, 0.88, 1, 1.14, 1.34])
    for (let i = 0; i <= LIP_POINTS; i++) {
      const x = MOUTH * Math.pow(i / LIP_POINTS, 0.92) * (f > 1 ? 1 + (f - 1) * 0.35 : 1),
        y = along(SEAM, Math.min(x, MOUTH));
      for (const edge of [UPPER_LIP, LOWER_LIP]) {
        const p = inFront(x, y + (along(edge, Math.min(x, MOUTH)) - y) * f + (f > 1 ? (edge === UPPER_LIP ? 1 : -1) * (f - 1) * 3 : 0));
        if (!i) p[0] = 0;
        if (room(...p, (i ? 0.75 : 0.5) * coarse)) add(p);
      }
    }
  // a coarse net has points along the brow, so that a line of hair drawn on it does not break up into blots
  if (coarse > 1.6 && coarse < 3)
    for (const off of [6.5, 1.8, -3])
      for (let i = 0; i <= 6; i++) {
        const x = lerp(7, 56, i / 6),
          p = inFront(x, along(BROW, clamp(x, BROW[0][0], BROW[BROW.length - 1][0])) + off);
        if (room(...p, 1.4 * coarse)) add(p);
      }
  // the nostrils' rims
  const RIM = Math.max(6, Math.round(16 / coarse));
  for (const [f, kind] of [
    [1, RING.nostril],
    [1.28, RING.none],
  ])
    for (let i = 0; i < RIM; i++) {
      const a = (i / RIM) * Math.PI * 2,
        l = Math.cos(a) * NOSTRIL.long * f,
        w = Math.sin(a) * NOSTRIL.wide * f,
        [s, c] = [Math.sin(NOSTRIL.turn), Math.cos(NOSTRIL.turn)],
        p = settle([NOSTRIL.at[0] + w * c - l * s, NOSTRIL.at[1] - 0.24 * l, NOSTRIL.at[2] + l * c + w * s]);
      p[0] = Math.max(p[0], 1.2);
      if (kind) loops.nostril.push(add(p, kind, i / RIM));
      else if (room(...p, 0.6 * coarse)) add(p);
    }
  // the foot of the neck
  const FOOT = Math.max(6, Math.round(32 / coarse));
  for (let i = 0; i <= FOOT; i++) {
    const a = (i / FOOT) * Math.PI,
      p = outermost(0, NECK_FOOT, NECK_AXIS, Math.sin(a), 0, Math.cos(a), 130);
    if (!i || i === FOOT) p[0] = 0;
    loops.foot.push(add(p, RING.foot, i / FOOT));
  }
  // down the middle, before and behind, from the crown to the foot
  const crown = outermost(...MIDDLE, 0, 1, 0);
  add(crown);
  for (const way of [1, -1]) {
    for (let fall = 0.02; fall < 3.02; fall += 0.004) {
      const p = outermost(...MIDDLE, 0, Math.cos(fall), way * Math.sin(fall));
      p[0] = 0;
      if (p[1] < NECK_FOOT + 3) break;
      const r = spacing(...p) * coarse;
      if (room(...p, r * 0.9)) add(p);
    }
  }
  // everywhere else, wherever there is room: directions taken evenly over the half sphere, tried against a coarse map first
  const ROUND = 72,
    FALL = 110,
    map = new Float64Array((ROUND + 1) * (FALL + 1) * 3),
    fallOf = j => 0.03 + (2.98 - 0.03) * (j / FALL);
  for (let j = 0; j <= FALL; j++)
    for (let i = 0; i <= ROUND; i++) {
      const f = fallOf(j),
        a = (i / ROUND) * Math.PI;
      map.set(outermost(...MIDDLE, Math.sin(f) * Math.sin(a), Math.cos(f), Math.sin(f) * Math.cos(a)), (j * (ROUND + 1) + i) * 3);
    }
  const guess = (i, j, k) => {
    const i0 = Math.min(ROUND - 1, Math.floor(i)),
      j0 = Math.min(FALL - 1, Math.floor(j)),
      [u, v] = [i - i0, j - j0],
      o = (j0 * (ROUND + 1) + i0) * 3 + k,
      w = (ROUND + 1) * 3;
    return lerp(lerp(map[o], map[o + 3], u), lerp(map[o + w], map[o + w + 3], u), v);
  };
  const insideLid = (x, y, z) => {
    if (z < 60) return false;
    const t = (x - EYE.inner[0]) / (EYE.outer[0] - EYE.inner[0]);
    return t > 0 && t < 1 && y < lidEdge(t, 1)[1] + 0.3 && y > lidEdge(t, -1)[1] - 0.3;
  };
  const TRIES = Math.round(52000 / (coarse * coarse));
  for (let n = 1; n <= TRIES; n++) {
    // two unrelated steps of the golden kind cover the square evenly
    const i = ((n * 0.7548776662466927) % 1) * ROUND,
      j = ((n * 0.5698402909980532) % 1) * FALL,
      [x, y, z] = [guess(i, j, 0), guess(i, j, 1), guess(i, j, 2)];
    if (y < NECK_FOOT + 4) continue;
    const r = spacing(x, y, z) * coarse;
    if (x < r * 0.6 || !room(x, y, z, r)) continue;
    const p = settle([x, y, z]);
    if (p[0] < r * 0.55 || p[1] < NECK_FOOT + 4 || insideLid(...p) || !room(...p, r * 0.93)) continue;
    add(p);
  }
  return { at, plane, ring, share, loops };
}

// Whether a point of the plane lies inside a loop of points.
function within(plane, loop, x, y) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay, bx, by] = [plane[loop[i] * 2], plane[loop[i] * 2 + 1], plane[loop[j] * 2], plane[loop[j] * 2 + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const meshes = new Map(),
  EVENED = 6, // times the edges are looked over
  MENDS = 4;
// Joins the points in their plane, and leaves the eyes, the mouth and the nostrils open.
function join({ plane, ring, loops }) {
  const corners = delaunay(plane),
    lids = [...loops.upperLid, ...loops.lowerLid.slice().reverse()],
    mouth = [...loops.upperSeam, ...loops.lowerSeam.slice().reverse()],
    kept = [];
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]],
      x = (plane[a * 2] + plane[b * 2] + plane[c * 2]) / 3,
      y = (plane[a * 2 + 1] + plane[b * 2 + 1] + plane[c * 2 + 1]) / 3,
      kinds = [ring[a], ring[b], ring[c]];
    if (kinds.every(k => k === RING.foot)) continue;
    if (kinds.every(k => k === RING.upperLid || k === RING.lowerLid) && within(plane, lids, x, y)) continue;
    if (kinds.every(k => k === RING.upperSeam || k === RING.lowerSeam) && within(plane, mouth, x, y)) continue;
    if (kinds.every(k => k === RING.nostril) && within(plane, loops.nostril, x, y)) continue;
    kept.push(a, b, c);
  }
  return Uint32Array.from(kept);
}
// The points, of no ring, at which a triangle faces into the head.
function turnedOver({ at, ring }, corners) {
  const found = new Set();
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t] * 3, corners[t + 1] * 3, corners[t + 2] * 3],
      u = [0, 1, 2].map(k => at[b + k] - at[a + k]),
      v = [0, 1, 2].map(k => at[c + k] - at[a + k]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    headForm.gradient(...[0, 1, 2].map(k => (at[a + k] + at[b + k] + at[c + k]) / 3), _g, 0.6);
    if (n[0] * _g[0] + n[1] * _g[1] + n[2] * _g[2] >= 0) continue;
    for (let k = 0; k < 3; k++)
      if (!ring[corners[t + k]] && at[corners[t + k] * 3] > 0) {
        found.add(corners[t + k]);
        break;
      }
  }
  return found;
}
function leaveOut({ at, plane, ring, share, loops }, gone) {
  const place = [];
  let n = 0;
  for (let i = 0; i < ring.length; i++) {
    if (gone.has(i)) continue;
    place[i] = n;
    for (let k = 0; k < 3; k++) at[n * 3 + k] = at[i * 3 + k];
    plane[n * 2] = plane[i * 2];
    plane[n * 2 + 1] = plane[i * 2 + 1];
    ring[n] = ring[i];
    share[n++] = share[i];
  }
  at.length = n * 3;
  plane.length = n * 2;
  ring.length = share.length = n;
  for (const loop of Object.values(loops)) for (let i = 0; i < loop.length; i++) loop[i] = place[loop[i]];
}

// The left half of the mesh, made.
function halfHead(coarse) {
  const points = build(coarse),
    { at, ring, share, loops } = points;
  // a few points of the lids' deep fold stand in one line from the middle of the head, where the mesh laid over them turns over: they go
  let joined = join(points);
  for (let i = 0; i < MENDS; i++) {
    const turned = turnedOver(points, joined);
    if (!turned.size) break;
    leaveOut(points, turned);
    joined = join(points);
  }
  for (let i = 0; i < EVENED; i++) turnEdges(at, joined);
  stretch(at, joined, ring, spacing);
  press(at, ring);
  return { at, ring, share, open: openness(at, ring), loops, corners: joined };
}

/**
 * The head's mesh, at a fineness: 1 up close, larger is coarser. Built once for each, unless it was made ahead, and kept.
 * @param {number} [coarse=1]
 * @returns {HeadMesh}
 */
function headMesh(coarse = 1) {
  if (!meshes.has(coarse)) {
    const text = madeAhead(headName(coarse));
    meshes.set(coarse, finish(text ? headFromText(text) : halfHead(coarse)));
  }
  return meshes.get(coarse);
}
/**
 * What tells the mesh of one fineness from the others.
 *
 * @param {number} coarse How coarse the mesh is, 1 the finest.
 * @returns {string} The name.
 */
const headName = coarse => `head ${coarse}`;
/**
 * The mesh made now and written down, to be kept by its headName (garment-data.js).
 *
 * @param {number} coarse How coarse the mesh is, 1 the finest.
 */
const headAhead = coarse => headAsText(halfHead(coarse));

/**
 * @typedef {object} HeadMesh
 * @property {Float64Array} at - The points (millimetres), the left half first, then the right half's.
 * @property {Float64Array} normal - The way out at each.
 * @property {Uint8Array} ring - Which ring each lies on (RING).
 * @property {Float64Array} hollow - How much of the open sky each sees (1 all of it).
 * @property {Uint32Array} index - Three points a triangle.
 * @property {object} loops - The rings' points in order, of the left half (x > 0).
 * @property {Int32Array} twin - The same point on the other side of the face.
 */
// How much of the open sky each point of the left half sees.
function openness(at, ring) {
  const g = [0, 0, 0];
  return Float64Array.from(ring, (kind, i) => {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    headForm.gradient(x, y, z, g, kind === RING.upperLid || kind === RING.lowerLid ? 0.6 : 0.35);
    // how much is open above it: the distances to the form a little way out, against those of an open plain
    const own = headForm.distance(x, y, z); // (a point drawn smooth lies a little off the form)
    let shut = 0,
      w = 1;
    for (const h of [1.5, 4, 9, 18, 32]) {
      shut += (w * Math.max(0, h + own - headForm.distance(x + g[0] * h, y + g[1] * h, z + g[2] * h))) / h;
      w *= 0.72;
    }
    return clamp(1 - shut * 0.42, 0, 1);
  });
}
// The left half and its image, the points of the middle shared.
function finish({ at, ring, share, open, loops, corners }) {
  const half = at.length / 3,
    twin = new Int32Array(half);
  let count = half;
  for (let i = 0; i < half; i++) twin[i] = at[i * 3] === 0 ? i : count++;
  const all = new Float64Array(count * 3),
    normal = new Float64Array(count * 3),
    hollow = new Float64Array(count),
    rings = new Uint8Array(count),
    shares = new Float64Array(count),
    other = new Int32Array(count);
  for (let i = 0; i < half; i++) {
    const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]],
      j = twin[i];
    all.set([x, y, z], i * 3);
    if (j !== i) all.set([-x, y, z], j * 3);
    hollow[i] = hollow[j] = open[i];
    rings[i] = rings[j] = ring[i];
    shares[i] = shares[j] = share[i];
    other[i] = j;
    other[j] = i;
  }
  const index = new Uint32Array(corners.length * 2);
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
    index.set([a, b, c], t);
    index.set([twin[a], twin[c], twin[b]], corners.length + t);
  }
  outward(all, index, normal);
  spreadHollow(hollow, index, rings);
  return { at: all, normal, ring: rings, share: shares, hollow, index, loops, twin: other, half };
}

export { RING, along, headAhead, headMesh, headName, lidEdge };
