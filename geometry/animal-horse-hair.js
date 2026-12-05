import { hashNumber } from '../math/random.js';
import { TAU, sstep } from '../math/scalar.js';
import { ribbon, tube } from './animal-skin.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's hair (animal-horse-body.js builds the horse): the mane or a mule's brush, the forelock, and the tail's dock and fall, each
//  lock following the bones it grows on.
// ════════════════════════════════════════════════════════════════════════
// The mane along the crest of the neck, falling to one side; the forelock between the ears; the tail's dock and its fall of hair.
function hair(b, A, p, coat, q) {
  const zF = A.fetlock[1], // where the fore hooves stand along the body (animal-horse-body.js)
    lock = coat.hair,
    side = coat.seed % 2 ? 1 : -1,
    strand = (col, x, y, z) => {
      const v = 0.8 + 0.4 * (Math.sin(x * 211 + y * 157 + z * 97) * 0.5 + 0.5);
      col[0] = lock[0] * v;
      col[1] = lock[1] * v;
      col[2] = lock[2] * v;
      col[3] = 0.35;
    },
    mid = [(A.neck[0] + A.poll[0]) / 2, (A.neck[1] + A.poll[1]) / 2],
    nt = p.neck[1];
  // the mane: a thin ridge of skin along the crest, from which the hair falls
  tube(
    b,
    [
      [0.94, zF + 0.02, 0, 0, 0, 0],
      [0.96, zF + 0.055, 0.009, 0.012, 0.014, 0],
      [A.neck[0] + 0.135 * nt + 0.008, Math.max(zF + 0.095, A.neck[1] - 0.055 * nt), 0.014, 0.018, 0.026, 1],
      [mid[0] + 0.1 * nt, mid[1] - 0.088 * nt, 0.015, 0.02, 0.028, 2],
      [A.poll[0] + 0.042, A.poll[1] - 0.055, 0.013, 0.016, 0.026, 2.8],
      [A.poll[0] + 0.042, A.poll[1] - 0.01, 0, 0, 0, 3],
    ],
    {
      chain: [BONE.chest, BONE.neck, BONE.neck2, BONE.head],
      around: [4, 5, 6][q],
      sub: [2, 3, 4][q],
      coat: strand,
      fur: (out, x, y, z, nx, ny, nz, a) => {
        if (q > 0) return false; // nearer, the mane is its locks (mane())
        if (p.upright) {
          out[0] = 0.05 * p.mane;
          out[1] = 0.9;
          out[2] = 0.024;
          out[3] = 2;
          out[4] = 0.8;
          return true;
        }
        const over = Math.cos(a) * side;
        if (Math.abs(over) < 0.2) return false;
        out[0] = (over > 0 ? 0.15 : 0.06) * p.mane * (0.8 + 0.4 * Math.sin(z * 37) ** 2);
        out[1] = 0.12;
        out[2] = 0.024;
        out[3] = [2, 3, 5][q];
        out[4] = 0.8;
        return true;
      },
      lay: -1,
      droop: 1.6,
    },
  );
  if (q > 0) (p.upright ? brush : mane)(b, A, p, lock, side, q);
  // the tail: the dock, then the long hair
  const D = A.dock,
    len = 0.62 * p.tail,
    thin = p.tuft ? 0.55 : 1; // a mule's tail: a thin dock with short hair, its long hair only below
  tube(
    b,
    [
      [D[0] + 0.01, D[1] + 0.05, 0, 0, 0, 0],
      [D[0], D[1], 0.03, 0.03, 0.03, 0.6],
      [D[0] - 0.06, D[1] - 0.055, 0.034 * thin, 0.03 * thin, 0.032 * thin, 1],
      [D[0] - 0.2, D[1] - 0.09, 0.045 * thin * thin, 0.03 * thin, 0.036 * thin, 1.6],
      [D[0] - len * 0.6, D[1] - 0.1, 0.05 * thin * thin, 0.026 * thin, 0.034 * thin, 2.6],
      [D[0] - len * 0.9, D[1] - 0.085, 0.036 * thin, 0.016 * thin, 0.02 * thin, 3],
      [D[0] - len, D[1] - 0.08, 0, 0, 0, 3],
    ],
    {
      chain: [BONE.hips, BONE.tail, BONE.tail + 1, BONE.tail + 2],
      around: [5, 6, 8][q],
      sub: [1, 2, 3][q],
      coat: strand,
      lay: 1,
    },
  );
  if (q > 0) tailHair(b, D, len, p, lock, q);
}

const MANE_LOCKS = [0, 60, 120], // locks of the mane at each detail, of the forelock and of the tail's fall
  FORELOCK = [0, 5, 9],
  TAIL_LOCKS = [0, 26, 48],
  MANE_ROUND = 1.45, // radians round the neck's section that a mane lies to before it hangs
  LOCK_TAPER = 0.88, // how much narrower a lock of the mane or forelock is at its tip than at its root: nearly to a point, so
  // the ends read as wisps of hair and not as cut tabs
  LOCK_ROUND = 0.2, // how far a lock's edges turn away: little, so the locks of a mane lie together as one fall of hair
  _lockPts = [],
  _lockOuts = [];

// A point along a path of [y, z, bone] points, u from 0 at its first to 1 at its last, straight between them.
function along(path, u) {
  const f = Math.min(path.length - 1.001, u * (path.length - 1)),
    i = Math.floor(f),
    t = f - i;
  return path[i].map((v, k) => v + (path[i + 1][k] - v) * t);
}

// The mane's locks: rooted along the crest from the withers to the poll, each lying over the side it falls to and down the neck,
// across it (in its section), combed a little back, standing a finger off the hide at the roots and lying closer lower down;
// a few at the withers fall to the other side. Each follows the bones of the neck where it grows.
function mane(b, A, p, lock, side, q) {
  const zF = A.fetlock[1],
    nt = p.neck[1],
    mid = [(A.neck[0] + A.poll[0]) / 2, (A.neck[1] + A.poll[1]) / 2],
    // the crest: [y, z, bone along the chest, neck, neck2, head], with the neck's half-width and its half-depth below the crest there
    crest = [
      [0.985, zF + 0.045, 0, 0.105 * p.girth, 0.19],
      [A.neck[0] + 0.135 * nt + 0.012, Math.max(zF + 0.095, A.neck[1] - 0.055 * nt), 1, 0.1 * nt, 0.17 * nt],
      [mid[0] + 0.1 * nt, mid[1] - 0.088 * nt, 2, 0.074 * nt, 0.13 * nt],
      [A.poll[0] + 0.045, A.poll[1] - 0.055, 2.8, 0.052 * nt, 0.09 * nt],
    ],
    n = MANE_LOCKS[q],
    segs = q > 1 ? 9 : 5,
    chain = [BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    root = lock.map(v => v * 0.7),
    tip = lock.map(v => v * 1.15);
  b.tv = 0.35;
  for (let i = 0; i < n; i++) {
    const u = (i + hashNumber(i * 3.1)) / n,
      [y, z, bone, w, h] = along(crest, u),
      [y2, z2] = along(crest, Math.min(1, u + 0.02)),
      [y1, z1] = along(crest, Math.max(0, u - 0.02)),
      tl = Math.hypot(y2 - y1, z2 - z1) || 1,
      upY = (z2 - z1) / tl, // from the neck's middle out to the crest, across the neck (the crest runs up and forward)
      upZ = -(y2 - y1) / tl,
      k = Math.min(chain.length - 2, Math.floor(bone)),
      bw = [chain[k], chain[k + 1], 1 - (bone - k)],
      s = u < 0.12 && hashNumber(i * 7.7) < 0.3 ? -side : side, // at the withers a few fall the other way
      len = (0.15 + 0.05 * hashNumber(i * 5.3)) * p.mane * (1 - 0.4 * sstep(0.75, 1, u)),
      quarter = 0.785 * (w + h), // about the length of a quarter of the neck's section, from the crest to its widest
      reach = Math.min(len, quarter), // how far round the neck's side the lock lies; the rest hangs down the side
      half = (0.018 + 0.008 * hashNumber(i * 1.9)) * (q > 1 ? 1 : 1.4), // broad enough that each lies over the next
      back = 0.02 + 0.03 * hashNumber(i * 9.1); // how far it is combed back towards the withers by its tip
    for (let j = 0; j <= segs; j++) {
      const t = j / segs,
        arc = Math.min(len * t, reach),
        a = (arc / quarter) * MANE_ROUND, // the angle round the section from the crest
        off = 0.006 + 0.008 * (1 - t), // off the hide: fuller at the roots
        ex = s * Math.sin(a) * (w + off),
        ey = Math.cos(a) * (h + off) - h,
        // what is left hangs down the side of the neck: straight down would take it into a neck that leans forward
        hang = len * t - arc;
      _lockPts[j] = [ex, y + upY * (ey - hang), z + upZ * (ey - hang) - back * t * t];
      const ox = s * Math.sin(a) * h,
        oy = Math.cos(a) * w,
        ol = Math.hypot(ox, oy) || 1;
      _lockOuts[j] = [ox / ol, (oy / ol) * upY, (oy / ol) * upZ];
    }
    _lockPts.length = _lockOuts.length = segs + 1;
    const tone = 0.88 + 0.22 * hashNumber(i * 2.3); // strands of a lighter and a darker cast, close enough to read as one mane
    ribbon(
      b,
      _lockPts,
      _lockOuts,
      half,
      root.map(v => v * tone),
      tip.map(v => v * tone),
      () => bw,
      LOCK_TAPER,
      LOCK_ROUND,
    );
  }
}

// The forelock: locks rooted on the poll between the ears, falling forwards over the browband onto the forehead, fanning a little
// to either side of the middle, on the skin of the head (skin: headSkin, k its size) and on its bone.
function forelock(b, skin, k, p, lock, q) {
  const n = FORELOCK[q],
    segs = q > 1 ? 6 : 3,
    root = lock.map(v => v * 0.7),
    tip = lock.map(v => v * 1.12),
    bw = [BONE.head, BONE.head, 1];
  b.tv = 0.35;
  for (let i = 0; i < n; i++) {
    const fan = (i / Math.max(1, n - 1) - 0.5) * 0.55 + (hashNumber(i * 3.7) - 0.5) * 0.12, // its angle off the middle of the poll
      from = -0.008 + 0.01 * hashNumber(i * 2.2),
      len = (0.066 + 0.055 * hashNumber(i * 5.1)) * (1 - 0.38 * Math.abs(fan)) * p.mane, // in head lengths, forwards down the face
      tone = 0.88 + 0.22 * hashNumber(i * 6.7);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs,
        z = from + len * t,
        // off the skin: full at the root, then lying on the forehead, lifted over the browband where it crosses it
        out = 0.002 + 0.004 * (1 - t) + 0.0045 * sstep(0.025, 0.012, Math.abs(z - 0.055)),
        P = skin.at(z * k, Math.PI / 2 + fan * (1 + 0.7 * t) + 0.17 * t * t, out * k);
      _lockPts[j] = [P[0], P[1], P[2]];
      _lockOuts[j] = [P[3], P[4], P[5]];
    }
    _lockPts.length = _lockOuts.length = segs + 1;
    ribbon(
      b,
      _lockPts,
      _lockOuts,
      (0.006 + 0.004 * hashNumber(i * 8.9)) * k * (q > 1 ? 1 : 1.4),
      root.map(v => v * tone),
      tip.map(v => v * tone),
      () => bw,
      LOCK_TAPER,
      LOCK_ROUND,
    );
  }
}

// A mule's mane: a short brush of hair standing up off the crest from the withers to the poll, each lock rising across the neck
// and combed a little back, shortest at the withers, its tips darker; it moves with the bones of the neck where it grows.
function brush(b, A, p, lock, side, q) {
  const zF = A.fetlock[1],
    nt = p.neck[1],
    mid = [(A.neck[0] + A.poll[0]) / 2, (A.neck[1] + A.poll[1]) / 2],
    crest = [
      [0.99, zF + 0.04, 0],
      [A.neck[0] + 0.135 * nt + 0.008, A.neck[1] - 0.075 * nt, 1],
      [mid[0] + 0.1 * nt - 0.004, mid[1] - 0.088 * nt, 2],
      [A.poll[0] + 0.04, A.poll[1] - 0.055, 2.8],
    ],
    n = MANE_LOCKS[q],
    segs = q > 1 ? 4 : 2,
    chain = [BONE.chest, BONE.neck, BONE.neck2, BONE.head],
    root = lock.map(v => v * 0.8),
    tip = lock.map(v => v * 0.55),
    out = [1, 0, 0];
  b.tv = 0.35;
  for (let i = 0; i < n; i++) {
    const u = (i + hashNumber(i * 3.1)) / n,
      [y, z, bone] = along(crest, u),
      [y2, z2] = along(crest, Math.min(1, u + 0.02)),
      [y1, z1] = along(crest, Math.max(0, u - 0.02)),
      tl = Math.hypot(y2 - y1, z2 - z1) || 1,
      upY = (z2 - z1) / tl,
      upZ = -(y2 - y1) / tl,
      k = Math.min(chain.length - 2, Math.floor(bone)),
      bw = [chain[k], chain[k + 1], 1 - (bone - k)],
      len = (0.045 + 0.02 * hashNumber(i * 5.3)) * p.mane * sstep(-0.1, 0.25, u),
      x = (hashNumber(i * 7.7) - 0.5) * 0.012,
      back = 0.012 + 0.012 * hashNumber(i * 9.1), // combed back towards the withers by its tip
      lean = (hashNumber(i * 1.3) - 0.5) * 0.02; // and a little to one side or the other
    for (let j = 0; j <= segs; j++) {
      const t = j / segs;
      _lockPts[j] = [x + lean * t * t, y + upY * len * t + back * t * t * upZ, z + upZ * len * t - back * t * t * upY];
      _lockOuts[j] = out;
    }
    _lockPts.length = _lockOuts.length = segs + 1;
    const tone = 0.8 + 0.35 * hashNumber(i * 2.3);
    ribbon(
      b,
      _lockPts,
      _lockOuts,
      0.007 * (q > 1 ? 1 : 1.5),
      root.map(v => v * tone),
      tip.map(v => v * tone),
      () => bw,
    );
  }
}

// The tail's fall of hair from the dock: locks rooted round the dock's last part, each going back off it and falling, the long
// hair following the tail's lower bones so it swings and streams with them.
function tailHair(b, D, len, p, lock, q) {
  const n = TAIL_LOCKS[q],
    segs = q > 1 ? 8 : 5,
    root = lock.map(v => v * 0.8),
    tip = lock.map(v => v * 1.12);
  b.tv = 0.35;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + hashNumber(i * 4.3), // round the dock
      v = hashNumber(i * 2.9), // along it
      tuft = p.tuft ? 1 : 0, // a mule's hair grows from the lower half of its tail, and is shorter
      ry = D[0] - 0.03 - 0.1 * v - tuft * (0.12 + 0.14 * v),
      rz = D[1] - 0.03 - 0.05 * v - tuft * 0.05,
      r = 0.026 * (1 - 0.3 * v) * (1 - 0.4 * tuft),
      cx = Math.cos(a),
      cy = Math.sin(a),
      long = (len * (0.75 + 0.3 * hashNumber(i * 6.1)) - 0.1 * v) * (1 - 0.45 * tuft),
      half = (0.012 + 0.006 * hashNumber(i * 8.3)) * (q > 1 ? 1 : 1.5);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs,
        spread = r + (0.025 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) + 0.01 * t) * (1 - 0.5 * tuft), // fuller below the dock
        back = 0.07 * Math.sin(Math.min(1, t * 2) * Math.PI * 0.5);
      _lockPts[j] = [cx * spread, ry - long * t + cy * r * (1 - t), rz - back + cy * spread * 0.6];
      _lockOuts[j] = [cx, 0, cy];
    }
    _lockPts.length = _lockOuts.length = segs + 1;
    const tone = 0.75 + 0.45 * hashNumber(i * 2.3);
    ribbon(
      b,
      _lockPts,
      _lockOuts,
      half,
      root.map(v => v * tone),
      tip.map(v => v * tone),
      t => [BONE.tail + 1, BONE.tail + 2, (1 - sstep(0.05, 0.6, t)) * (1 - tuft)],
    );
  }
}

export { forelock, hair };
