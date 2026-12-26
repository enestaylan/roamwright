/**
 * Where the joints, the poll and the tail of a build of cattle are, and the frame its head hangs in (geometry/animals/cattle-breeds.js, cattle-kinds.js).
 * In withers heights, hooves at y = 0, nose to +z.
 *
 * @level part
 * @module
 */

import { createCentripetalProfile } from '../../math/plane/curve.js';
import { KINDS } from './cattle-kinds.js';

// The kind's table with the beast longer in the leg by `leg` and shallower in the body for it, its back at the same height.
function onLegs(kind, leg) {
  const elbow = kind.fore.elbow[0],
    high = y => (y < elbow ? y * leg : y < 1 ? 1 - ((1 - y) * (1 - elbow * leg)) / (1 - elbow) : y),
    point = ([y, ...rest]) => [high(y), ...rest],
    joints = limb => Object.fromEntries(Object.entries(limb).map(([name, at]) => [name, Array.isArray(at) ? point(at) : at]));
  return {
    ...kind,
    trunk: kind.trunk.map(([z, top, under, wide, middle, ...round]) => [z, high(top), high(under), wide, high(middle), ...round]),
    fore: joints(kind.fore),
    hind: joints(kind.hind),
    neck: { ...kind.neck, line: kind.neck.line.map(point) },
    dock: point(kind.dock),
    tail: kind.tail.map(point),
  };
}

/**
 * @param {object} build The build.
 * @returns {object} `kind`, its kind's own table; the joints of its legs as [height, place along the body]; `sx` and `hx`, how far out its fore and
 *   hind legs stand; `neckAt(u, over)`, a point u along the neck's line from its root (0) to the poll (1), `over` it by that much.
 */
function cattleLandmarks(build) {
  const kind = build.leg === 1 ? KINDS[build.kind] : onLegs(KINDS[build.kind], build.leg),
    { fore, hind } = kind,
    line = build.neckLine ?? kind.neck.line,
    curve = createCentripetalProfile(line, 2),
    last = line.length - 1,
    // evenly along its length, not from point to point
    lengths = [0];
  for (let i = 1; i <= last * 16; i++) {
    const [y0, z0] = onLine((i - 1) / 16),
      [y1, z1] = onLine(i / 16);
    lengths.push(lengths[i - 1] + Math.hypot(y1 - y0, z1 - z0));
  }
  function onLine(s) {
    const i = Math.min(last - 1, Math.max(0, Math.floor(s)));
    return [curve(i, 0, s - i), curve(i, 1, s - i)];
  }
  const whole = lengths[lengths.length - 1],
    placeOf = u => {
      const at = Math.max(0, Math.min(1, u)) * whole;
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < at) i++;
      return (i - 1 + (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)) / 16;
    },
    neckAt = (u, over = 0) => {
      const s = placeOf(u),
        [y, z] = onLine(s),
        a = onLine(Math.max(0, s - 0.05)),
        b = onLine(Math.min(last, s + 0.05)),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        dy = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        beyond = (u - Math.max(0, Math.min(1, u))) * whole; // straight on past either end
      return [y + dy * beyond + dz * over, z + dz * beyond - dy * over];
    };
  return {
    kind,
    sx: fore.x * build.girth ** 0.7,
    hx: hind.x * build.girth ** 0.6,
    blade: fore.blade,
    shoulder: fore.shoulder,
    elbow: fore.elbow,
    knee: fore.knee,
    fetlock: fore.fetlock,
    hoof: [0, fore.hoof],
    hip: hind.hip,
    stifle: hind.stifle,
    hock: hind.hock,
    hindFetlock: hind.fetlock,
    hindHoof: [0, hind.hoof],
    neck: line[0],
    poll: line[last],
    neckAt,
    neckLong: whole,
    dock: kind.dock,
    tail: kind.tail,
    slope: build.slope ?? kind.slope,
    head: kind.head * build.head,
  };
}

/**
 * The frame of a head hung from the poll, in its own lengths: (across, out from the face, down along it) to a point of the body.
 *
 * @param {object} A The body's landmarks.
 * @returns {(x: number, up: number, along: number) => number[]} The frame.
 */
function cattleHeadFrame(A) {
  const k = A.head,
    c = Math.cos(A.slope),
    s = Math.sin(A.slope);
  return (x, up, along) => [x * k, A.poll[0] + (up * c - along * s) * k, A.poll[1] + (up * s + along * c) * k];
}

/**
 * Where a point of the body is on that head: writes [across, out from the face, along it] into `out`, in its lengths.
 *
 * @param {object} A The body's landmarks.
 * @returns {(x: number, y: number, z: number, out: number[]) => number[]} The other way round.
 */
function cattleHeadPlace(A) {
  const c = Math.cos(A.slope),
    s = Math.sin(A.slope),
    k = A.head;
  return (x, y, z, out) => {
    const dy = (y - A.poll[0]) / k,
      dz = (z - A.poll[1]) / k;
    out[0] = x / k;
    out[1] = dy * c + dz * s;
    out[2] = dz * c - dy * s;
    return out;
  };
}

/**
 * The line of the tail from the croup to its end: [height, place along the body, radius] at each point.
 *
 * @param {object} A The body's landmarks.
 * @param {object} p The animal's build.
 * @returns {number[][]} The points.
 */
const tailLine = (A, p) => {
  const [y, z] = A.dock,
    first = A.tail[0];
  return [[y - 0.012, z + 0.04, first[2] * 1.15], ...A.tail.map(([a, b, r]) => [first[0] + (a - first[0]) * p.tail, b, r])];
};

export { cattleHeadFrame, cattleHeadPlace, cattleLandmarks, tailLine };
