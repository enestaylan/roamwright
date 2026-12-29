/**
 * The skin of a bird from the root of its bill to the coverts of its tail, one piece, and the contour feathers that lie over it like tiles, each following
 * the bones of the place it grows from.
 *
 * @level part
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { BIRD_BONE } from './bird-frame.js';
import { BIRD_TAG, feather } from './bird-mesh.js';
import { ownOf } from './bird-plumage.js';

// The outline along the bird, front to back: [where (0 the bill, 1 the nape, 2 the root of the neck, 3 the rump, 4 the end of the tail's coverts), half its width, how far it
// rises and falls from its middle], the head's in shares of the skull, the trunk's of the body's own half width.
const HEAD = [
    [0.12, 0.56, 0.54, 0.5],
    [0.24, 0.8, 0.8, 0.7],
    [0.42, 0.97, 0.97, 0.86],
    [0.62, 1.02, 1, 0.96],
    [0.84, 0.97, 0.94, 1],
    [1, 0.9, 0.86, 1.02],
  ],
  TRUNK = [
    [2, 0.72, 0.68, 0.74],
    [2.12, 0.88, 0.82, 0.96],
    [2.28, 0.98, 0.92, 1.1],
    [2.45, 1, 0.94, 1.1],
    [2.62, 0.95, 0.88, 0.99],
    [2.78, 0.8, 0.75, 0.8],
    [2.9, 0.6, 0.58, 0.58],
    [3, 0.44, 0.4, 0.42],
  ];

/**
 * The body's outline as a function of where along it (above) and the angle about it (0 the side +x, a quarter turn the back).
 *
 * @param {object} frame Its measures (`birdFrame`).
 * @returns {object} `point`, `normal` and `widthAt` of the outline, and `bind`, the bones a point of it follows.
 */
export function bodyShape(frame) {
  const { kind, r: radius, neck, nape, rear, trunk, front } = frame,
    [long, wide, deep] = kind.head,
    rows = HEAD.map(([at, w, up, down]) => ({
      at,
      z: nape[2] + long * (1 - at),
      y: nape[1] + deep * 0.12 * at,
      w: w * wide,
      up: up * deep,
      down: down * deep,
    })),
    round = radius * kind.neckWide;
  for (const t of [0.3, 0.62]) {
    const e = t * t * (3 - 2 * t);
    rows.push({
      at: 1 + t,
      z: lerp(nape[2], front, t),
      y: lerp(nape[1], radius * 0.2, t),
      w: lerp(wide * 0.86, round, e),
      up: lerp(deep * 0.82, Math.min(round, radius * 0.56), e), // no higher than the back it runs into
      down: lerp(deep * 0.96, round * 1.1, e),
    });
  }
  for (const [at, w, up, down] of TRUNK) {
    const thin = kind.bare ? sstep(2.2, 2, at) * 0.36 : 0; // a bare neck leaves the shoulders at once
    rows.push({
      at,
      z: front - (at - 2) * trunk,
      y: 0,
      w: w * radius * (1 - thin),
      up: up * radius * (1 - thin),
      down: down * radius * (1 - thin),
    });
  }
  // over the roots of the tail's feathers, above and below
  const root = frame.tailRoot[1],
    { bill } = kind;
  // the feathers of the face run out on the bill
  rows.unshift({ at: 0, z: nape[2] + long, y: nape[1] - deep * 0.02, w: bill.width * 0.53, up: bill.depth * 0.56, down: bill.depth * 0.5 });
  rows.push(
    {
      at: 3.4,
      z: rear - kind.tail * 0.17,
      y: root * 0.6,
      w: Math.max(radius * 0.3, kind.tailWide * 0.95),
      up: radius * 0.24,
      down: radius * 0.27,
    },
    { at: 3.8, z: rear - kind.tail * 0.36, y: root * 0.95, w: kind.tailWide * 1.02, up: radius * 0.09, down: radius * 0.12 },
    { at: 4, z: rear - kind.tail * 0.46, y: root, w: kind.tailWide * 0.5, up: radius * 0.015, down: radius * 0.03 },
  );
  const FIELDS = ['z', 'y', 'w', 'up', 'down'];
  function row(at) {
    let i = 0;
    while (i < rows.length - 2 && rows[i + 1].at < at) i++;
    const a = rows[Math.max(0, i - 1)],
      before = rows[i],
      after = rows[i + 1],
      d = rows[Math.min(rows.length - 1, i + 2)],
      span = after.at - before.at,
      t = Math.min(1, Math.max(0, (at - before.at) / span)),
      out = {};
    for (const f of FIELDS) {
      const slope = (p, q) => (q.at === p.at ? 0 : (q[f] - p[f]) / (q.at - p.at)),
        step = (after[f] - before[f]) / span,
        // no fuller between two stations than at either
        mb = a === before ? step : limited(slope(a, before), step),
        mc = after === d ? step : limited(slope(after, d), step),
        t2 = t * t,
        t3 = t2 * t;
      out[f] = (2 * t3 - 3 * t2 + 1) * before[f] + (t3 - 2 * t2 + t) * span * mb + (3 * t2 - 2 * t3) * after[f] + (t3 - t2) * span * mc;
    }
    return out;
  }
  function point(at, angle) {
    const s = row(at),
      c = Math.cos(angle),
      u = Math.sin(angle);
    return [c * s.w, s.y + u * (u > 0 ? s.up : s.down), s.z];
  }
  function normal(at, angle) {
    const e = 0.02,
      a = point(Math.max(0, at - e), angle),
      b = point(Math.min(4, at + e), angle),
      c = point(at, angle - 0.03),
      d = point(at, angle + 0.03);
    return unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]));
  }
  // half the body's width at a place along it and a height: asked thousands of times for a wing that lies on it, so from rows drawn up once
  const BANDS = 160,
    bands = Array.from({ length: BANDS + 1 }, (_, i) => row(1.6 + (2.4 * i) / BANDS));
  function widthAt(z, y) {
    let lo = 0,
      hi = BANDS;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (bands[mid].z > z) lo = mid;
      else hi = mid;
    }
    const a = bands[lo],
      b = bands[hi],
      t = Math.min(1, Math.max(0, (a.z - z) / (a.z - b.z || 1))),
      middle = lerp(a.y, b.y, t),
      v = (y - middle) / (y > middle ? lerp(a.up, b.up, t) : lerp(a.down, b.down, t));
    return lerp(a.w, b.w, t) * Math.sqrt(Math.max(0, 1 - v * v));
  }
  const piece = neck / 3,
    joints = [front, front + piece, front + piece * 2, nape[2]];
  // which two bones a place follows, and the first one's share
  function bind(z) {
    if (z < rear + trunk * 0.3) {
      const share = sstep(rear + trunk * 0.3, rear - trunk * 0.1, z);
      return { bone: BIRD_BONE.trunk, other: BIRD_BONE.rump, share: 1 - share };
    }
    for (let i = 3; i >= 0; i--) {
      const soft = i === 0 ? Math.max(piece * 0.7, trunk * 0.17) : piece * 0.5;
      if (z > joints[i] + soft) return { bone: BIRD_BONE.neck + i, other: BIRD_BONE.neck + i, share: 1 };
      if (z > joints[i] - soft) {
        const before = i === 0 ? BIRD_BONE.trunk : BIRD_BONE.neck + i - 1;
        return { bone: before, other: BIRD_BONE.neck + i, share: 1 - sstep(joints[i] - soft, joints[i] + soft, z) };
      }
    }
    return { bone: BIRD_BONE.trunk, other: BIRD_BONE.trunk, share: 1 };
  }
  return { row, point, normal, widthAt, bind };
}
// a slope that never overshoots its neighbour's step
const limited = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));

/**
 * The skin: `rings` places along it, `around` points to a ring.
 *
 * @param {number[]} rings Where along the body each ring lies.
 * @param {number} around Points to a ring.
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} shape The outline of its body (`bodyShape`).
 * @param {object} plumage Its colours (`plumageOf`).
 * @returns {Generator<void, void>} Drawn in steps (`runtime/frames/in-steps.js`).
 */
export function* drawSkin(mesh, shape, plumage, rings, around) {
  let before = null;
  for (const at of rings) {
    const ring = [],
      binding = shape.bind(shape.row(at).z);
    for (let j = 0; j < around; j++) {
      const angle = (j / around) * TAU,
        n = shape.normal(at, angle);
      ring.push(
        mesh.point(
          shape.point(at, angle),
          n,
          plumage.body(at, n[1], ownOf(Math.round(at * 40), j)),
          BIRD_TAG.feather,
          binding.bone,
          binding.other,
          binding.share,
        ),
      );
    }
    if (before) for (let j = 0; j < around; j++) mesh.square(ring[j], ring[(j + 1) % around], before[j], before[(j + 1) % around]);
    yield;
    before = ring;
  }
}

/**
 * The contour feathers: rows of tiles from the tail's coverts forward to the face, small and fine over the head, broad over back and
 * breast.
 *
 * @param {import('./bird-mesh.js').BirdMesh} mesh The bird's mesh so far; added to.
 * @param {object} options
 * @param {number} options.size The length of a back feather's shown part, metres.
 * @param {number} [options.until=3.86] Where along the body the last row grows: 1 the nape, 2 the root of the neck.
 * @param {object} options.frame Its measures (`birdFrame`).
 * @param {object} options.shape The outline of its body (`bodyShape`).
 * @param {object} options.plumage Its colours (`plumageOf`).
 * @returns {Generator<void, void>} Drawn in steps.
 */
export function* drawContour(mesh, { frame, shape, plumage, size, until = 3.86 }) {
  const { kind } = frame;
  let at = 0.02,
    line = 0;
  while (at < until) {
    const s = shape.row(at),
      grow = at < 1 ? 0.42 + 0.2 * at : at < 2 ? lerp(0.62, 1, at - 1) : 1,
      shown = size * grow,
      bare = kind.bare && at < 1.92,
      ahead = shape.row(at + 0.01),
      per = Math.abs(ahead.z - s.z) / 0.01 || 1, // metres to a step of `at`
      round = Math.PI * (s.w + (s.up + s.down) / 2),
      n = Math.max(6, Math.round(round / (shown * 1.05)));
    line++;
    if (!bare)
      for (let j = 0; j < n; j++) {
        const own = ownOf(line, j),
          angle = ((j + (line % 2) * 0.5 + (own - 0.5) * 0.35) / n) * TAU,
          under = Math.sin(angle) < -0.25,
          hackle = kind.hackles && under && at > 0.75 && at < 2 ? kind.hackles : 0,
          lance = kind.nape && at > 0.8 && at < 2.05 ? kind.nape * sstep(-0.35, 0.2, Math.sin(angle)) : 0,
          long = shown * (2.1 + 0.5 * own + 1.3 * hackle + 0.9 * lance),
          reach = long / per,
          lift = shown * (0.05 + 0.05 * own + 0.12 * hackle + 0.1 * lance + (under && at > 2.4 ? 0.05 : 0)),
          normal = shape.normal(at, angle);
        feather(mesh, {
          path: t => {
            const a = Math.min(3.98, at + reach * t),
              p = shape.point(a, angle),
              nn = shape.normal(a, angle),
              off = lift * (0.25 + Math.sin(t * 2.2));
            return { p: [p[0] + nn[0] * off, p[1] + nn[1] * off, p[2] + nn[2] * off], n: nn };
          },
          half: shown * (hackle ? 0.36 : 0.72 - 0.3 * lance),
          rows: 2,
          shaft: false,
          tip: hackle || lance > 0.5 ? 0.2 : 0.45,
          colour: t => plumage.contour(at + reach * t * 0.5, normal[1], own, t),
          bind: t => shape.bind(shape.row(Math.min(3.98, at + reach * t)).z),
        });
      }
    at += shown / per;
    yield;
  }
  if (plumage.ruff && until > 2) drawRuff(mesh, frame, shape, plumage, size);
}

// The ruff of a bare-necked bird: long loose feathers round the root of the neck.
function drawRuff(mesh, frame, shape, plumage, size) {
  for (let line = 0; line < 3; line++) {
    const at = 1.86 + line * 0.07,
      n = 26;
    for (let j = 0; j < n; j++) {
      const own = ownOf(line + 90, j),
        angle = ((j + line * 0.33 + own * 0.5) / n) * TAU,
        p = shape.point(at, angle),
        out = [Math.cos(angle), Math.sin(angle), 0],
        binding = shape.bind(p[2]),
        long = size * (2 + own);
      feather(mesh, {
        path: t => {
          const stand = size * (0.45 * Math.sin(t * 2.5) + 0.5 * t);
          return { p: [p[0] + out[0] * stand, p[1] + out[1] * stand, p[2] - long * t], n: unit([out[0], out[1], 0.35 * (1 - t)]) };
        },
        half: size * 0.42,
        rows: 3,
        shaft: false,
        tip: 0.3,
        colour: t => plumage.ruff.map(v => v * (0.6 + 0.4 * t) * (0.86 + 0.2 * own)),
        bind: binding,
      });
    }
  }
}
