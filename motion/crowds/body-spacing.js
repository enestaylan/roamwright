/**
 * Bodies in a scene that do not pass through each other: each frame, people on their feet (and riders, with their horses'
 * length) who have come closer than their bodies allow are eased apart, the lighter more than the heavier, so a fighter
 * driven at another, a walker crossing another's line or a horse ridden through a crowd meets them instead of passing inside
 * them. Only those a scene stages are spaced (`inScene`); a body that is carried or carries another, lies on the ground,
 * or holds another in its arms is left out; one that sits, kneels or is bound stays where the scene put it, though one on its
 * feet is still eased away from it.
 * Lengths are metres; a person's radius scales with the figure.
 *
 * ```js
 * const spacing = createBodySpacing();
 * spacing.space([{ x: 0, z: 0, active: true }, { x: 0.2, z: 0, active: true }], dt); // each frame
 * ```
 *
 * @level place
 * @need people in a scene who do not walk through one another
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/** How far a person's body reaches round its middle, in metres at full size (half the shoulders' width), a horse's half
 * length and its barrel's half width, and the share of an overlap undone in a second. */
const BODY_SPACING = Object.freeze({ radius: 0.24, horseHalfLength: 0.8, horseRadius: 0.42, rate: 14 });
// Poses whose bodies are not on their feet or are held against another's on purpose: left out of the spacing altogether.
const UNSPACED_POSES = new Set(['embrace', 'lie', 'dead', 'prone', 'crawl', 'climb', 'swim', 'suspended']);
// Poses that hold a body to its place (a seat, a knee, bonds): it is not pushed, though others are pushed from it.
const HELD_POSES = new Set(['sit', 'sittalk', 'kneel', 'rest', 'bound', 'crucified']);
const LYING = 0.5, // a body further down than this (figure-pose-table.js LIE) lies on the ground
  MOUNT_WEIGHT = 4, // a horse and rider against a person on foot
  MAX_BODIES = 64; // the most bodies one frame spaces

/**
 * The spacing of a scene's bodies.
 * @param {object} [options]
 * @param {number} [options.radius=0.24] - A person's radius at full size, metres.
 * @param {number} [options.horseHalfLength=0.8] - From a horse's middle to its chest or its haunches, metres.
 * @param {number} [options.horseRadius=0.42] - Half a horse's width, metres.
 * @param {number} [options.rate=14] - How fast an overlap is undone: its share a second (so most of it in a few frames).
 * @returns {{space: function(Array<object>, number): number}} space(actors, dt) eases apart the bodies among `actors` that a
 *   scene stages and that overlap, by `dt` seconds' worth; returns how many pairs it eased.
 */
function createBodySpacing({
  radius = BODY_SPACING.radius,
  horseHalfLength = BODY_SPACING.horseHalfLength,
  horseRadius = BODY_SPACING.horseRadius,
  rate = BODY_SPACING.rate,
} = {}) {
  // Each body this frame: its actor, how easily it is pushed (0 not at all), and its shape: a capsule from (ax, az) to (bx, bz)
  // of radius r (a person's ends meet), kept in flat arrays.
  const who = new Array(MAX_BODIES).fill(null),
    give = new Float64Array(MAX_BODIES),
    shape = new Float64Array(MAX_BODIES * 5),
    near = new Float64Array(4); // the closest points of two capsules' spines this pair: x, z on the first, x, z on the second

  const takesPart = a =>
    a.inScene &&
    a.active &&
    a.built &&
    a.group?.visible &&
    !a.link &&
    !a.hosting &&
    (a.kind === 'human' || a.kind === undefined) &&
    !UNSPACED_POSES.has(a.pose) &&
    !(a.cur && a.cur[5] > LYING);

  function gather(actors) {
    let n = 0;
    for (let i = 0; i < actors.length && n < MAX_BODIES; i++) {
      const a = actors[i];
      if (!takesPart(a)) continue;
      const offset = n * 5;
      who[n] = a;
      give[n] = a.mount ? 1 / MOUNT_WEIGHT : HELD_POSES.has(a.pose) || a.seat ? 0 : 1;
      // a rider's horse lies along the rider's heading, from its haunches to its chest
      const half = a.mount ? horseHalfLength : 0,
        sx = Math.sin(a.yaw) * half,
        sz = Math.cos(a.yaw) * half;
      shape[offset] = a.x - sx;
      shape[offset + 1] = a.z - sz;
      shape[offset + 2] = a.x + sx;
      shape[offset + 3] = a.z + sz;
      shape[offset + 4] = a.mount ? horseRadius : radius * (a.group.scale?.y ?? 1);
      n++;
    }
    return n;
  }

  // The point of segment (ax, az)-(bx, bz) nearest (px, pz), as its share along the segment.
  const along = (ax, az, bx, bz, px, pz) => {
    const dx = bx - ax,
      dz = bz - az,
      len = dx * dx + dz * dz;
    return len > 1e-12 ? clamp(((px - ax) * dx + (pz - az) * dz) / len, 0, 1) : 0;
  };
  // One candidate pair of points (x1, z1) on the first spine and (x2, z2) on the second: kept in `near` if the closest yet.
  function nearer(best, x1, z1, x2, z2) {
    const d = (x2 - x1) * (x2 - x1) + (z2 - z1) * (z2 - z1);
    if (d >= best) return best;
    near[0] = x1;
    near[1] = z1;
    near[2] = x2;
    near[3] = z2;
    return d;
  }
  // The distance between the spines of bodies i and j (flat, on the ground), their closest points left in `near`: each end of
  // one against the other, enough for the short, nearly straight spines here.
  function closest(i, j) {
    const ownAt = i * 5,
      otherAt = j * 5,
      ax = shape[ownAt],
      az = shape[ownAt + 1],
      bx = shape[ownAt + 2],
      bz = shape[ownAt + 3],
      cx = shape[otherAt],
      cz = shape[otherAt + 1],
      dx = shape[otherAt + 2],
      dz = shape[otherAt + 3];
    let best = Infinity,
      t = along(cx, cz, dx, dz, ax, az);
    best = nearer(best, ax, az, cx + (dx - cx) * t, cz + (dz - cz) * t);
    t = along(cx, cz, dx, dz, bx, bz);
    best = nearer(best, bx, bz, cx + (dx - cx) * t, cz + (dz - cz) * t);
    t = along(ax, az, bx, bz, cx, cz);
    best = nearer(best, ax + (bx - ax) * t, az + (bz - az) * t, cx, cz);
    t = along(ax, az, bx, bz, dx, dz);
    best = nearer(best, ax + (bx - ax) * t, az + (bz - az) * t, dx, dz);
    return Math.sqrt(best);
  }

  function space(actors, dt) {
    const n = gather(actors),
      share = clamp(dt * rate, 0, 1);
    let eased = 0;
    if (share <= 0) return 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = who[i],
          other = who[j],
          total = give[i] + give[j];
        if (total <= 0 || a.space !== other.space) continue;
        const distance = closest(i, j),
          depth = shape[i * 5 + 4] + shape[j * 5 + 4] - distance;
        if (depth <= 0) continue;
        // apart along the line between the nearest points; on one line, from middle to middle; on one spot, along the first's heading
        let nx = near[2] - near[0],
          nz = near[3] - near[1],
          len = distance;
        if (len < 1e-6) {
          nx = other.x - a.x;
          nz = other.z - a.z;
          len = Math.sqrt(nx * nx + nz * nz);
        }
        if (len < 1e-6) {
          nx = Math.sin(a.yaw);
          nz = Math.cos(a.yaw);
          len = 1;
        }
        nx /= len;
        nz /= len;
        const push = depth * share,
          ownPush = (push * give[i]) / total,
          otherPush = (push * give[j]) / total;
        a.x -= nx * ownPush;
        a.z -= nz * ownPush;
        other.x += nx * otherPush;
        other.z += nz * otherPush;
        eased++;
      }
    }
    for (let i = 0; i < n; i++) who[i] = null;
    return eased;
  }

  return { space };
}

export { BODY_SPACING, createBodySpacing };
