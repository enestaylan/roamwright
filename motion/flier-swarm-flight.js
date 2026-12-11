import { lerp, sstep, TAU } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { placeBankedAt, placement } from '../geometry/placement.js';

const DEFAULT_HASH = createHash(0);

// ════════════════════════════════════════════════════════════════════════
//  The flight of a swarm of small fliers about one or more points (anchors): moths wandering in loops about a lamp, a drifting
//  cloud of moths or flies, small hunters darting after them in wide quick swoops. Each flier's path is a few slow and quick
//  waves of its own in each direction about its anchor, so that no two fly alike and none ever leaves; it faces the way it flies,
//  banks into its turns and pitches with its climb. In the manner 'hop' a flier instead flaps from perch to perch, folding its
//  wings while it sits. Arithmetic only: it writes instance matrices and wing beats into arrays (`createSwarm` draws them).
// ════════════════════════════════════════════════════════════════════════
const WAVES = 3, // waves in each direction of a flier's path
  PARAMS = WAVES * 3 * 3, // [amplitude, rate, phase] of each wave of each direction
  LOOK_BACK = 0.06, // seconds back along its path a flier's heading is taken from
  MAX_BANK = 0.8, // radians
  GRAVITY = 9.8, // metres a second a second: how far a flier banks for its turn
  SIT = { pitch: 1.2, lift: 0.14 }, // a sitting hopper's body raised upright (radians) on its haunches, and how far that lifts it (metres)
  HOP = { flight: [2.2, 3.4], rest: [4, 14], rise: 0.3, bow: 0.3 }; // seconds aloft, seconds sat between hops, the arc's height and bow against its length

/**
 * How each manner of flight moves: the reach of its slow waves and of its quick ones (metres, across and up; scaled by a swarm's
 * spread except in 'hover'), their rates (radians a second, [least, most]), and the share of the reach that is up and down.
 * 'hop' (perch to perch) takes its path from the perches instead.
 */
export const SWARM_MANNERS = {
  // a few fliers wandering in loops about a lamp
  hover: {
    reach: [0.55, 0.18],
    rate: [
      [0.9, 1.8],
      [3.5, 7],
    ],
    up: 0.6,
  },
  // a drifting cloud
  cloud: {
    reach: [1, 0.15],
    rate: [
      [0.25, 0.6],
      [2.5, 5],
    ],
    up: 0.35,
  },
  // small flies, quick and close
  jitter: {
    reach: [1, 0.08],
    rate: [
      [0.6, 1.4],
      [9, 16],
    ],
    up: 0.5,
  },
  // small hunters, wide and fast
  dart: {
    reach: [1, 0.25],
    rate: [
      [0.5, 1.1],
      [1.6, 3],
    ],
    up: 0.3,
  },
};

/**
 * The flight of `count` fliers. Flier i keeps to anchor i % (anchors.length / 3).
 *
 * @param {object} options
 * @param {number} options.count
 * @param {string} options.manner A key of `SWARM_MANNERS` (an unknown one flies as 'cloud'), or 'hop': each anchor is then a perch
 *   and each flier hops between them.
 * @param {Float32Array | number[]} options.anchors x, y, z of each anchor, in metres.
 * @param {number} [options.spread=1] Scales the waves' reach (not in 'hover').
 * @param {() => number} options.random The swarm's seeded random stream, read only here, as the flight is made.
 * @param {[number, number] | null} [options.bow=null] For 'hop': a unit heading [x, z] a hop's arc bows out along (away from the
 *   cliff it perches on).
 * @returns {{ flap: Float32Array, place: (t: number, matrices: Float32Array, settled?: number) => void }} `flap` holds each flier's [phase, beat]:
 *   beat 1 beating hard, a share of it gliding, below 0 sat with its wings folded. `place(t)` writes every flier's matrix (16
 *   numbers each) for the time t in seconds into `matrices`, and its beat into `flap`. For the forage manner, settled (0–1) draws individuals down onto the local y=0 plane.
 */
export function createSwarmFlight({ count: n, manner, anchors, spread = 1, random: rng, bow = null }) {
  const hop = manner === 'hop',
    M = manner === 'forage' ? SWARM_MANNERS.jitter : SWARM_MANNERS[manner] || SWARM_MANNERS.cloud,
    waves = new Float32Array(n * PARAMS),
    flap = new Float32Array(n * 2),
    legs = hop ? new Float32Array(n * 4) : null, // a hopper's perch it left, the one it goes to, when it set off, how long aloft
    place = placement(),
    perches = anchors.length / 3,
    now = { x: 0, y: 0, z: 0 }, // a flier now, a moment before, and a moment before that
    before = { x: 0, y: 0, z: 0 },
    earlier = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    for (let axis = 0; axis < 3; axis++)
      for (let w = 0; w < WAVES; w++) {
        const quick = w === WAVES - 1,
          [lo, hi] = M.rate[quick ? 1 : 0],
          reach = (quick ? M.reach[1] : M.reach[0]) * (axis === 1 ? M.up : 1) * (manner === 'hover' ? 1 : spread),
          o = i * PARAMS + (axis * WAVES + w) * 3;
        waves[o] = reach * (0.5 + rng()) * (quick ? 1 : 1 / WAVES);
        waves[o + 1] = (lo + rng() * (hi - lo)) * (rng() < 0.5 ? -1 : 1);
        waves[o + 2] = rng() * TAU;
      }
    flap[i * 2] = rng() * TAU;
    flap[i * 2 + 1] = 1;
    if (hop) {
      legs[i * 4] = (rng() * perches) | 0;
      legs[i * 4 + 1] = legs[i * 4];
      legs[i * 4 + 2] = -rng() * HOP.rest[1]; // all sat at first, each to set off in its own time
      legs[i * 4 + 3] = 0;
    }
  }
  // where flier i is about its anchor at time t
  const pathAt = (i, t, out) => {
    const a = (i % perches) * 3;
    out.x = anchors[a];
    out.y = anchors[a + 1];
    out.z = anchors[a + 2];
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (let w = 0; w < WAVES; w++) {
        const o = i * PARAMS + (axis * WAVES + w) * 3;
        sum += waves[o] * Math.sin(waves[o + 1] * t + waves[o + 2]);
      }
      if (axis === 0) out.x += sum;
      else if (axis === 1) out.y += sum;
      else out.z += sum;
    }
    return out;
  };
  // where a hopper is at time t on its leg from one perch to the next, and how far through it (above 1: sat at the next)
  const hopAt = (i, t, out) => {
    const o = i * 4,
      from = legs[o] * 3,
      to = legs[o + 1] * 3,
      k = legs[o + 3] > 0 ? (t - legs[o + 2]) / legs[o + 3] : 2,
      u = Math.min(1, Math.max(0, k)),
      e = u * u * (3 - 2 * u),
      len = Math.hypot(anchors[to] - anchors[from], anchors[to + 2] - anchors[from + 2]);
    const away = bow ? Math.sin(Math.PI * u) * len * HOP.bow : 0;
    out.x = anchors[from] + (anchors[to] - anchors[from]) * e + (bow ? bow[0] * away : 0);
    out.z = anchors[from + 2] + (anchors[to + 2] - anchors[from + 2]) * e + (bow ? bow[1] * away : 0);
    out.y = anchors[from + 1] + (anchors[to + 1] - anchors[from + 1]) * e + Math.sin(Math.PI * u) * len * HOP.rise;
    return k;
  };
  // Each forager returns to its own spot on the feeding surface under its anchor.
  const landing = manner === 'forage' ? new Float32Array(n * 2) : null;
  if (landing) for (let i = 0; i < landing.length; i++) landing[i] = (rng() - 0.5) * spread;
  const placeAll = (t, m, settled = 0) => {
    for (let i = 0; i < n; i++) {
      let k = 0;
      if (hop) {
        const o = i * 4;
        k = hopAt(i, t, now);
        if (k >= 1 && t - legs[o + 2] - legs[o + 3] > HOP.rest[0] + ((i * 7.31) % 1) * (HOP.rest[1] - HOP.rest[0])) {
          // sat long enough: off to another perch
          legs[o] = legs[o + 1];
          legs[o + 1] = (legs[o] + 1 + ((t * 13.7 + i * 3.1) % (perches - 1 || 1))) % perches | 0;
          legs[o + 2] = t;
          legs[o + 3] = HOP.flight[0] + ((i * 5.17 + t) % 1) * (HOP.flight[1] - HOP.flight[0]);
          k = 0;
        }
        hopAt(i, t - LOOK_BACK, before);
        hopAt(i, t - 2 * LOOK_BACK, earlier);
      } else {
        pathAt(i, t, now);
        pathAt(i, t - LOOK_BACK, before);
        pathAt(i, t - 2 * LOOK_BACK, earlier);
      }
      const dx = now.x - before.x,
        dy = now.y - before.y,
        dz = now.z - before.z,
        flat = Math.hypot(dx, dz),
        sat = hop && k >= 1;
      place.x = now.x;
      place.y = now.y;
      place.z = now.z;
      if (!sat && flat > 1e-5) {
        // banked by how fast it turns against how fast it flies, as a bird is
        const yaw = Math.atan2(dx, dz),
          turn = ((yaw - Math.atan2(before.x - earlier.x, before.z - earlier.z) + Math.PI * 3) % TAU) - Math.PI,
          speed = flat / LOOK_BACK;
        place.ry = yaw;
        place.rx = -Math.atan2(dy, flat);
        place.rz = -Math.max(-MAX_BANK, Math.min(MAX_BANK, Math.atan(((turn / LOOK_BACK) * speed) / GRAVITY)));
      } else {
        // a hopper sits up on its haunches, facing the way it flew in
        const from = legs ? legs[i * 4] * 3 : 0,
          to = legs ? legs[i * 4 + 1] * 3 : 0;
        if (to !== from) place.ry = Math.atan2(anchors[to] - anchors[from], anchors[to + 2] - anchors[from + 2]);
        place.rx = sat ? -SIT.pitch : 0;
        place.rz = 0;
        if (sat) place.y += SIT.lift;
      }
      let perched = false;
      if (landing && settled > 0) {
        const at = (i % perches) * 3,
          share = sstep(0, 1, settled * 1.3 - (i % 7) * 0.05);
        place.x += (anchors[at] + landing[i * 2] - place.x) * share;
        place.z += (anchors[at + 2] + landing[i * 2 + 1] - place.z) * share;
        place.y *= 1 - share;
        place.rx *= 1 - share;
        place.rz *= 1 - share;
        const facing = flap[i * 2];
        place.ry += Math.atan2(Math.sin(facing - place.ry), Math.cos(facing - place.ry)) * share;
        perched = share > 0.98;
      }
      place.s = 1;
      placeBankedAt(m, i * 16, place);
      // a hopper beats hard as it sets off and climbs, and glides in; one that sits folds its wings
      flap[i * 2 + 1] = sat || perched ? -1 : hop ? (k < 0.55 ? 1 : 0.35) : dy < -0.04 * flat - 0.002 ? 0.45 : 1;
    }
  };
  return { flap, place: placeAll };
}

/**
 * Ground-crawling swarm motion: every creature runs its own deterministic wavy loop about `(cx, cz)` within `radius`, standing
 * on `ground(x, z)`, facing along its loop with a small scurry weave. Worker-safe arithmetic only and zero per-frame allocations.
 *
 * @param {object} options
 * @param {number} options.count Number of crawling creatures.
 * @param {number} [options.size=1] Base uniform scale of each creature (jittered 0.8x to 1.2x per creature).
 * @param {number} [options.pace=1] Ground speed in metres per second.
 * @param {number} [options.seed=1] Deterministic seed passed to `hash`.
 * @param {(a: number, b: number, salt: number) => number} options.hash Deterministic `[0, 1)` 2D hash function.
 * @returns {{ place: Function }} `place(time, cx, cz, radius, ground, matrices, target?)` fills the existing matrices.
 * Optional `target` has a foot position `x,y,z`, `height`, `radius` and a blend `share` from 0 to 1.
 */
export function createCrawlFlight({ count, size = 1, pace = 1, seed = 1, hash = DEFAULT_HASH }) {
  const climb = placement();
  function place(time, cx, cz, radius, ground, m, target = null) {
    for (let i = 0; i < count; i++) {
      const lane = Math.sqrt(hash(i, seed, 951)),
        turn = (hash(i, seed, 952) < 0.5 ? -1 : 1) * (0.5 + hash(i, seed, 953)),
        r = radius * lane * (0.82 + 0.18 * Math.sin(time * (0.7 + hash(i, seed, 954)) + i)),
        a = hash(i, seed, 955) * TAU + (time * pace * turn) / Math.max(0.3, radius * lane),
        x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r,
        k = size * (0.8 + 0.4 * hash(i, seed, 956)),
        yaw = (turn > 0 ? -a : Math.PI - a) + 0.25 * Math.sin(time * 9 + i),
        half = yaw * 0.5,
        qy = Math.sin(half),
        qw = Math.cos(half),
        y2 = qy + qy,
        yy = qy * y2,
        wy = qw * y2,
        // preserve signed zero of Three.js Matrix4.compose(p, q, s) for pure Y rotations so Float32 bytes stay identical
        yz = qy * 0 - qw * 0,
        o = i * 16;
      m[o] = (1 - yy) * k;
      m[o + 1] = 0;
      m[o + 2] = (0 - wy) * k;
      m[o + 3] = 0;
      m[o + 4] = yz * k;
      m[o + 5] = k;
      m[o + 6] = 0;
      m[o + 7] = 0;
      m[o + 8] = wy * k;
      m[o + 9] = yz * k;
      m[o + 10] = (1 - yy) * k;
      m[o + 11] = 0;
      m[o + 12] = x;
      m[o + 13] = ground(x, z);
      m[o + 14] = z;
      m[o + 15] = 1;
      if (target?.share > 0 && lane < 0.52) {
        // The innermost animals climb while the rest keep streaming round the feet.
        const lift = sstep(0, 0.4, target.share),
          crawl = (time * (0.66 + lane * 0.5) + hash(i, seed, 957)) % 1,
          up = Math.sin(Math.PI * crawl),
          heading = a * 0.3 + i * 2.4,
          girth = target.radius * (0.7 + 0.3 * Math.sin(Math.PI * up));
        climb.x = lerp(x, target.x + Math.cos(heading) * girth, lift);
        climb.z = lerp(z, target.z + Math.sin(heading) * girth, lift);
        climb.y = lerp(m[o + 13], target.y + up * target.height, lift);
        climb.ry = Math.PI * 0.5 - heading;
        climb.rx = (crawl < 0.5 ? -1.1 : 1.1) * lift;
        climb.rz = 0;
        climb.s = k;
        placeBankedAt(m, o, climb);
      }
    }
  }
  return { place };
}
