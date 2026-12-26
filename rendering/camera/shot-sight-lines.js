/**
 * What stands between a camera and those a shot is about, at one moment: `blockersOf` asks it for each of them, by the measures
 * tools/lens-clear.cjs judges a finished film by, so a shot is changed only where that tool would find a fault.
 *
 * What may stand in the way (an obstacle) is one of
 *   `{ kind: 'body', id, actorId, parts: [{ part, a, b, radius }], box }`, a person or a beast as capsules,
 *   `{ kind: 'mesh', id, bvh, invMatrix, side, box, wall }`, a piece of the set (math/light/sight-bvh.js) or
 *   `{ kind: 'ground', id, sample(x, z) }`; `box` is its world bounds, `[x0, y0, z0, x1, y1, z1]`, or null when unknown.
 * Lengths are metres, times seconds. Pure: no Three.js objects.
 *
 * @level world
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { querySightBvh } from '../../math/light/sight-bvh.js';
import { createSightRay, rayAabb, rayCapsule, raySegmentClosest } from '../../math/light/sight-rays.js';

/** The measures: shares are of the picture's width, or of a face. */
export const SIGHT_LIMITS = Object.freeze({
  thin: 0.01, // a rope narrower than this share of the picture is thin, and may cross for a moment
  thinSeconds: 0.5,
  faceSeconds: 0.12, // how long a face may be covered, and the shot's aim
  aimSeconds: 0.3,
  faceRadius: 0.1, // metres
  nearest: 0.1, // how far before the lens the picture begins
  short: 0.22, // a line of sight ends this far short of a face, so its own surface does not count
  groundStep: 0.35,
  groundSlack: 0.06,
});

const FACE = [
  [0, 0],
  [0.75, 0],
  [-0.75, 0],
  [0, 0.75],
  [0, -0.75],
  [0.53, 0.53],
  [-0.53, 0.53],
  [0.53, -0.53],
  [-0.53, -0.53],
];
const ABOUT_AIM = [
  [0, 0],
  [0.03, 0],
  [-0.03, 0],
  [0, 0.03],
  [0, -0.03],
];
const ACROSS = [
  [1, 0],
  [0, 1],
  [Math.SQRT1_2, Math.SQRT1_2],
  [Math.SQRT1_2, -Math.SQRT1_2],
];
const FEELERS = [0.004, 0.008, 0.015, 0.03, 0.06, 0.12, 0.25, 0.5, 1, 2, 4]; // metres to either side of a hit
const GRID = [-0.7, -0.35, 0, 0.35, 0.7];
const ROUND = 14, // lines felt for about an aim, and those at the rim of what is felt for
  RIM = 8,
  THREAD = 0.012; // metres: what slips between them is taken to be so thick
const POST = 0.72, // metres: thicker than this, a long thing is no post or mast
  LONG = 2.2; // a long thing is this many times as long as it is wide

const BESIDE = 0.3, // metres: a wall is met there as well
  ABOUT_STEP = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

const _beside = [0, 0, 0];
const _ray = createSightRay(),
  _local = createSightRay();
const _size = { share: 0, thickness: 0, long: false };

/**
 * A camera's own directions, and how much of the view its picture takes in.
 * @param {ArrayLike<number>} eye - Its place, `[x, y, z]`.
 * @param {ArrayLike<number>} aim - What it looks at.
 * @param {number} fov - Its upright field of view, degrees.
 * @param {number} aspect - The picture's width over its height.
 * @param {object} [out] - Written into and returned; made anew when left out.
 * @returns {{ forward: number[], right: number[], up: number[], halfX: number, halfY: number }} Unit directions, and half the
 *   picture's width and height one metre ahead.
 */
export function lookFrom(eye, aim, fov, aspect, out = { forward: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0], halfX: 1, halfY: 1 }) {
  let fx = aim[0] - eye[0],
    fy = aim[1] - eye[1],
    fz = aim[2] - eye[2];
  const long = Math.hypot(fx, fy, fz) || 1;
  fx /= long;
  fy /= long;
  fz /= long;
  const flat = Math.hypot(fx, fz),
    rx = flat > 1e-5 ? -fz / flat : 1,
    rz = flat > 1e-5 ? fx / flat : 0;
  out.forward[0] = fx;
  out.forward[1] = fy;
  out.forward[2] = fz;
  out.right[0] = rx;
  out.right[1] = 0;
  out.right[2] = rz;
  out.up[0] = -rz * fy;
  out.up[1] = rz * fx - rx * fz;
  out.up[2] = rx * fy;
  out.halfY = Math.tan((fov * Math.PI) / 360);
  out.halfX = out.halfY * aspect;
  return out;
}

/**
 * Where a point falls in the picture.
 * @param {ArrayLike<number>} eye - The camera's place.
 * @param {object} look - Its `lookFrom`.
 * @param {ArrayLike<number>} point
 * @param {number[]} out - Written into.
 * @returns {number[]} `out` as `[x, y, metres ahead]`: x and y are within -1..1 inside the picture.
 */
export function inPicture(eye, look, point, out) {
  const dx = point[0] - eye[0],
    dy = point[1] - eye[1],
    dz = point[2] - eye[2],
    { forward, right, up } = look,
    ahead = dx * forward[0] + dy * forward[1] + dz * forward[2],
    deep = Math.max(ahead, 0.1);
  out[0] = (dx * right[0] + dy * right[1] + dz * right[2]) / (deep * look.halfX);
  out[1] = (dx * up[0] + dy * up[1] + dz * up[2]) / (deep * look.halfY);
  out[2] = ahead;
  return out;
}

// A line of sight from the camera, in one record that the next call writes over.
function sightLine(eye, dx, dy, dz, from, to, spread = 0) {
  _ray.x = eye[0];
  _ray.y = eye[1];
  _ray.z = eye[2];
  _ray.dx = dx;
  _ray.dy = dy;
  _ray.dz = dz;
  _ray.from = from;
  _ray.to = to;
  _ray.spread = spread;
  return _ray;
}

// The same line in a mesh's own frame, in `_local`: how much longer it is there.
function intoLocal(matrix, { x, y, z, dx, dy, dz, from, to, spread }) {
  const localX = matrix[0] * dx + matrix[4] * dy + matrix[8] * dz,
    localY = matrix[1] * dx + matrix[5] * dy + matrix[9] * dz,
    localZ = matrix[2] * dx + matrix[6] * dy + matrix[10] * dz,
    scale = Math.hypot(localX, localY, localZ) || 1;
  _local.x = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
  _local.y = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
  _local.z = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
  _local.dx = localX / scale;
  _local.dy = localY / scale;
  _local.dz = localZ / scale;
  _local.from = from * scale;
  _local.to = to * scale;
  _local.spread = spread;
  return scale;
}

function rayGround(ground, { x, y, z, dx, dy, dz, from, to }) {
  const { groundStep, groundSlack } = SIGHT_LIMITS;
  if (y < ground.sample(x, z) - groundSlack) return 0;
  for (let t = from + groundStep; t < to + groundStep; t += groundStep) {
    const s = Math.min(t, to);
    if (y + dy * s < ground.sample(x + dx * s, z + dz * s) - groundSlack) return s;
  }
  return -1;
}

/**
 * How far along a line of sight an obstacle is met.
 * @param {object} obstacle - See this module's head.
 * @param {import('../../math/light/sight-rays.js').SightRay} ray - With a `spread` a narrow cone is asked instead of a line; left as it is.
 * @param {boolean} [any=false] - Whether it is enough to know that it is met: the distance need not be the nearest.
 * @returns {number} Metres, or -1.
 */
export function meets(obstacle, ray, any = false) {
  const { to, spread } = ray;
  if (obstacle.box && rayAabb(ray, obstacle.box, 0, to * spread) < 0) return -1;
  if (obstacle.kind === 'mesh') {
    if (!obstacle.invMatrix) return querySightBvh(obstacle.bvh, ray, obstacle.side, any);
    const scale = intoLocal(obstacle.invMatrix, ray),
      reached = querySightBvh(obstacle.bvh, _local, obstacle.side, any);
    return reached < 0 ? -1 : reached / scale;
  }
  if (obstacle.kind === 'ground') return rayGround(obstacle, ray);
  let best = Infinity;
  for (let i = 0; i < obstacle.parts.length; i++) {
    const { a, b, radius } = obstacle.parts[i];
    if (spread > 0) {
      const near = raySegmentClosest(ray, a, b);
      if (near.dist <= radius + near.t * spread && near.t < best) best = near.t;
    } else {
      const reached = rayCapsule(ray, a, b, radius);
      if (reached >= 0 && reached < best) best = reached;
    }
    if (any && best < Infinity) return best;
  }
  return best <= to ? best : -1;
}

/**
 * Whether a camera cannot step from one place to another past an obstacle: a wall stands between them, or it would stand in it. A
 * rope or a post it may step past.
 * @param {object} obstacle - Of the set, or the ground.
 * @param {number[]} from - Where it stands.
 * @param {number[]} to - Where it would stand.
 * @param {number} room - What the lens needs about it there, metres.
 * @returns {boolean}
 */
export function stopsCamera(obstacle, from, to, room) {
  const x = to[0] - from[0],
    y = to[1] - from[1],
    z = to[2] - from[2],
    long = Math.hypot(x, y, z);
  if (long < 0.03) return false;
  const dx = x / long,
    dy = y / long,
    dz = z / long;
  const met = meets(obstacle, sightLine(from, dx, dy, dz, 0.02, long + room));
  if (met < 0.02) return false;
  if (obstacle.kind === 'ground' || met > long - room) return true;
  // the same step a little to either side, and higher and lower
  const flat = Math.hypot(dx, dz),
    sideX = flat > 1e-5 ? -dz / flat : 1,
    sideZ = flat > 1e-5 ? dx / flat : 0;
  let aside = false,
    over = false;
  for (const [across, up] of ABOUT_STEP) {
    _beside[0] = from[0] + (sideX * across - sideZ * dy * up) * BESIDE;
    _beside[1] = from[1] + (sideZ * dx - sideX * dz) * up * BESIDE;
    _beside[2] = from[2] + (sideZ * across + sideX * dy * up) * BESIDE;
    if (meets(obstacle, sightLine(_beside, dx, dy, dz, 0.02, long + room), true) < 0) continue;
    if (across) aside = true;
    else over = true;
  }
  return aside && over; // a rope or a rail is met one way only
}

// How wide what a line of sight meets at `t` looks: felt for to both sides along four lines across the view, each no further than it
// takes to tell that it covers the share `enough` of the picture. Whether it is long is told only with `shape`.
function sizeAt(obstacle, eye, dx, dy, dz, look, t, enough, shape = false) {
  const width = Math.max(0.05, 2 * Math.max(t, 0.08) * look.halfX);
  if (obstacle.kind === 'ground') {
    _size.share = 1;
    _size.thickness = width;
    _size.long = false;
    return _size;
  }
  if (obstacle.kind === 'body') {
    _size.share = clamp(0.24 / width, 0, 1);
    _size.thickness = 0.24;
    _size.long = false;
    return _size;
  }
  const slack = Math.max(0.35, t * 0.14),
    most = Math.min(width * 0.5, 6),
    told = Math.max(enough * width, shape ? POST * LONG : 0), // metres
    { right, up } = look;
  const there = (ax, ay, az) => {
    const x = dx * t + ax,
      y = dy * t + ay,
      z = dz * t + az,
      long = Math.hypot(x, y, z) || 1;
    return meets(obstacle, sightLine(eye, x / long, y / long, z / long, Math.max(0, t - slack), t + slack), true) >= 0;
  };
  let least = Infinity,
    longest = 0;
  for (const [cx, cy] of ACROSS) {
    const ax = right[0] * cx + up[0] * cy,
      ay = right[1] * cx + up[1] * cy,
      az = right[2] * cx + up[2] * cy;
    let span = 0;
    for (let sign = -1; sign <= 1; sign += 2) {
      let reached = 0;
      for (const off of FEELERS) {
        if (span + reached > told || off > most || !there(ax * sign * off, ay * sign * off, az * sign * off)) break;
        reached = off;
      }
      span += reached;
    }
    span = Math.max(span, 0.006);
    if (span < least) least = span;
    if (span > longest) longest = span;
  }
  _size.share = clamp(least / width, 0, 1);
  _size.thickness = least;
  _size.long = longest / least > LONG && least < POST;
  return _size;
}

// The share of the picture an obstacle covers nearer than `to`.
function coverOf(obstacle, eye, look, to) {
  const { forward, right, up } = look;
  let covered = 0;
  for (const gx of GRID) {
    for (const gy of GRID) {
      const kx = gx * look.halfX,
        ky = gy * look.halfY,
        x = forward[0] + right[0] * kx + up[0] * ky,
        y = forward[1] + right[1] * kx + up[1] * ky,
        z = forward[2] + right[2] * kx + up[2] * ky,
        long = Math.hypot(x, y, z) || 1;
      if (meets(obstacle, sightLine(eye, x / long, y / long, z / long, 0, to), true) >= 0) covered++;
    }
  }
  return covered / (GRID.length * GRID.length);
}

// Whether an obstacle covers the face at `p`: how near it stands, or -1. `faceRadius` is wider for a camera that has been moved.
function coversFace(obstacle, eye, look, target, { faceRadius, roomy, within }) {
  const p = target.point,
    vx = p[0] - eye[0],
    vy = p[1] - eye[1],
    vz = p[2] - eye[2],
    reach = Math.hypot(vx, vy, vz);
  if (reach < 0.25) return -1;
  const dx = vx / reach,
    dy = vy / reach,
    dz = vz / reach,
    mayBeRoom = !target.primary && obstacle.kind !== 'body',
    ends = Math.max(0.05, reach - Math.min(SIGHT_LIMITS.short, reach * 0.2)),
    to = mayBeRoom ? ends : Math.min(ends, within), // what stands further off than something else that covers it is not asked for
    from = obstacle.kind === 'mesh' ? SIGHT_LIMITS.nearest : 0;
  // whether anything comes near at all, and only of a thread how near
  const mesh = obstacle.kind === 'mesh',
    near = meets(obstacle, sightLine(eye, dx, dy, dz, from, to, faceRadius / reach), mesh);
  if (near < 0) return -1;
  // the lines to nine points of the face: how much of it is covered, and how near
  const flat = Math.hypot(dx, dz),
    sx = flat > 1e-5 ? -dz / flat : 1,
    sz = flat > 1e-5 ? dx / flat : 0,
    ux = -sz * dy,
    uy = dz * sx - dx * sz,
    uz = sx * dy;
  let covered = 0,
    first = Infinity,
    hx = dx,
    hy = dy,
    hz = dz;
  for (const [across, over] of FACE) {
    const x = vx + (sx * across + ux * over) * faceRadius,
      y = vy + uy * over * faceRadius,
      z = vz + (sz * across + uz * over) * faceRadius,
      long = Math.hypot(x, y, z) || 1,
      t = meets(obstacle, sightLine(eye, x / long, y / long, z / long, from, to));
    if (t < 0) continue;
    covered++;
    if (t < first) {
      first = t;
      hx = x / long;
      hy = y / long;
      hz = z / long;
    }
  }
  if (!covered && obstacle.kind === 'body' && roomy) {
    // asked for more room than a face: whoever comes within it takes some of that, between those lines as well
    sizeAt(obstacle, eye, dx, dy, dz, look, near, SIGHT_LIMITS.thin);
    return near;
  }
  if (!covered) {
    if (!mesh) return -1;
    _size.share = 0; // it slips between those lines: a thread
    return meets(obstacle, sightLine(eye, dx, dy, dz, from, to, faceRadius / reach));
  }
  // someone the shot is not about, wholly behind a wall, is in another room and not in the picture at all
  const room = mayBeRoom && covered === FACE.length,
    size = sizeAt(obstacle, eye, hx, hy, hz, look, first, room ? 0.15 : SIGHT_LIMITS.thin, room);
  if (room && size.share >= 0.15 && !size.long) return -1;
  return first;
}

// Whether an obstacle stands before what the camera is aimed at; what is near the aim itself is what the shot shows.
function coversAim(obstacle, eye, look, target) {
  const p = target.point,
    vx = p[0] - eye[0],
    vy = p[1] - eye[1],
    vz = p[2] - eye[2],
    reach = Math.hypot(vx, vy, vz),
    to = Math.min(reach * 0.74, reach - 1.2);
  if (to <= 0.05) return -1;
  const dx = vx / reach,
    dy = vy / reach,
    dz = vz / reach,
    from = obstacle.kind === 'mesh' ? SIGHT_LIMITS.nearest : 0,
    { right, up } = look;
  let first = Infinity,
    hx = dx,
    hy = dy,
    hz = dz;
  for (const [across, over] of ABOUT_AIM) {
    const kx = across * look.halfX,
      ky = over * look.halfY,
      x = dx + right[0] * kx + up[0] * ky,
      y = dy + right[1] * kx + up[1] * ky,
      z = dz + right[2] * kx + up[2] * ky,
      long = Math.hypot(x, y, z) || 1,
      t = meets(obstacle, sightLine(eye, x / long, y / long, z / long, from, to));
    if (t < 0 || t >= first) continue;
    first = t;
    hx = x / long;
    hy = y / long;
    hz = z / long;
  }
  if (first === Infinity && obstacle.kind === 'mesh') {
    // it may slip between those lines: felt for round about the aim, to tell how wide it is
    const spread = look.halfX * 0.035,
      t = meets(obstacle, sightLine(eye, dx, dy, dz, from, to, spread));
    if (t < 0) return -1;
    for (let k = 0; k < ROUND + RIM && first === Infinity; k++) {
      const turn = k < ROUND ? k * 2.4 : (k * 2 * Math.PI) / RIM, // radians: each a little further out than the last, and never beside it; then round the rim, where the edge of a pillar shows first
        out = spread * (k < ROUND ? Math.sqrt((k + 0.5) / ROUND) : 0.995),
        kx = Math.cos(turn) * out,
        ky = Math.sin(turn) * out,
        x = dx + right[0] * kx + up[0] * ky,
        y = dy + right[1] * kx + up[1] * ky,
        z = dz + right[2] * kx + up[2] * ky,
        long = Math.hypot(x, y, z) || 1;
      const at = meets(obstacle, sightLine(eye, x / long, y / long, z / long, from, to));
      if (at < 0) continue;
      first = at;
      hx = x / long;
      hy = y / long;
      hz = z / long;
    }
    if (first === Infinity) {
      _size.share = THREAD / Math.max(0.05, 2 * t * look.halfX);
      return _size.share < 0.008 ? -1 : t;
    }
  }
  if (first === Infinity) return -1;
  const size = sizeAt(obstacle, eye, hx, hy, hz, look, first, 0.04);
  if (size.share < 0.04) sizeAt(obstacle, eye, hx, hy, hz, look, first, 0.04, true);
  if (size.share < (size.long ? 0.008 : 0.04) && coverOf(obstacle, eye, look, to) < 0.08) return -1;
  return first;
}

/**
 * What a camera has in its way: for each target the nearest obstacle that covers it.
 * @param {{ targets: Array<{ kind: 'head' | 'aim', id: string, point: number[], actorId?: string, primary?: boolean,
 *   ignore?: string[] }>, obstaclesOf: (target: object) => Array<object>, only?: number }} picture - Those the shot is about (`only`: which of them alone is asked for), and what may stand in
 *   the way of each (see this module's head).
 * @param {number[]} eye - The camera's place.
 * @param {object} look - Its `lookFrom`.
 * @param {number} faceRadius - How much of a face of full size must be free, metres; of a larger one (`large` of a target) as much more as it is larger.
 * @param {(target: object, obstacle: object, thin: boolean) => void} found - Told each target that is covered, and by what.
 */
export function blockersOf({ targets, obstaclesOf, only = -1 }, eye, look, faceRadius, found) {
  const roomy = faceRadius > SIGHT_LIMITS.faceRadius; // more is asked for than the face itself
  for (let i = Math.max(only, 0); i < (only < 0 ? targets.length : only + 1); i++) {
    const target = targets[i],
      head = target.kind === 'head',
      wide = faceRadius + SIGHT_LIMITS.faceRadius * ((target.large ?? 1) - 1),
      obstacles = obstaclesOf(target);
    let nearest = Infinity,
      by = null,
      thin = false;
    for (let k = 0; k < obstacles.length; k++) {
      const obstacle = obstacles[k],
        { actorId } = obstacle;
      if (obstacle.kind === 'body') {
        if (head ? actorId === target.actorId || target.ignore?.includes(actorId) : targets.some(other => other.actorId === actorId))
          continue;
      }
      const reached = head
        ? coversFace(obstacle, eye, look, target, { faceRadius: wide, roomy, within: nearest })
        : coversAim(obstacle, eye, look, target);
      if (reached < 0 || reached >= nearest) continue;
      nearest = reached;
      by = obstacle;
      thin = _size.share < SIGHT_LIMITS.thin;
    }
    if (by) found(target, by, thin);
  }
}
