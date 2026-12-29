/**
 * Small creatures in number: birds and bats that flap from perch to perch, and small animals that run about on the ground. It works
 * out where each is; `rendering/animals/flier-swarm.js` draws them.
 *
 * ```js
 * const flight = createSwarmFlight({ count: 20, anchors: [0, 4, 0, 8, 5, 2, 3, 6, 9], random: mulberry32(3) });
 * const matrices = new Float32Array(20 * 16);
 * flight.place(seconds, matrices);
 * ```
 *
 * @level place
 * @need bats, small birds or mice in number, each on a way of its own
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';
import { placeBankedAt, placement } from '../../geometry/builder/placement.js';

const DEFAULT_HASH = createHash(0),
  AT_ORIGIN = { x: 0, y: 0, z: 0 };

// ════════════════════════════════════════════════════════════════════════
//  Small fliers that flap from perch to perch (`createSwarmFlight`), folding their wings while they sit, and small animals that run in
//  loops about a patch of ground (`createCrawlFlight`). Arithmetic only: it writes instance matrices and wing beats into arrays
//  (`createSwarm` draws them). Insects and bats on the wing fly by insect-flight.js.
// ════════════════════════════════════════════════════════════════════════
const LOOK_BACK = 0.06, // seconds back along its path a flier's heading is taken from
  MAX_BANK = 0.8, // radians
  GRAVITY = 9.8, // metres a second a second: how far a flier banks for its turn
  SIT = { pitch: 1.2, lift: 0.14 }, // a sitting hopper's body raised upright (radians) on its haunches, and how far that lifts it (metres)
  HOP = { flight: [2.2, 3.4], rest: [4, 14], rise: 0.3, bow: 0.3 }; // seconds aloft, seconds sat between hops, the arc's height and bow against its length
const DRAW = { turn: 953, size: 956 }; // which of a creature's draws gives the pace it turns at, and its size

/**
 * The flight of `count` fliers between perches.
 *
 * @param {object} options
 * @param {number} options.count
 * @param {Float32Array | number[]} options.anchors x, y, z of each perch, in metres.
 * @param {() => number} options.random The swarm's seeded random stream, read only here, as the flight is made.
 * @param {[number, number] | null} [options.bow=null] A unit heading [x, z] a hop's arc bows out along (away from the cliff it perches on).
 * @returns {{ flap: Float32Array, place: (t: number, matrices: Float32Array, base?: { x: number, y: number, z: number }) => void }} `flap` holds each flier's [phase, beat]:
 *   beat 1 beating hard, a share of it gliding, below 0 sat with its wings folded. `place(t)` writes every flier's matrix (16
 *   numbers each) for the time t in seconds into `matrices`, counted from `base` (where their mesh stands), and its beat into `flap`.
 */
export function createSwarmFlight({ count: n, anchors, random: rng, bow = null }) {
  const flap = new Float32Array(n * 2),
    legs = new Float32Array(n * 4), // the perch it left, the one it goes to, when it set off, how long aloft
    place = placement(),
    perches = anchors.length / 3,
    now = { x: 0, y: 0, z: 0 }, // a flier now, a moment before, and a moment before that
    before = { x: 0, y: 0, z: 0 },
    earlier = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    flap[i * 2] = rng() * TAU;
    flap[i * 2 + 1] = 1;
    legs[i * 4] = (rng() * perches) | 0;
    legs[i * 4 + 1] = legs[i * 4];
    legs[i * 4 + 2] = -rng() * HOP.rest[1]; // all sat at first, each to set off in its own time
    legs[i * 4 + 3] = 0;
  }
  // where a flier is at time t on its leg from one perch to the next, and how far through it (above 1: sat at the next)
  const hopAt = (i, t, out) => {
    const offset = i * 4,
      from = legs[offset] * 3,
      to = legs[offset + 1] * 3,
      k = legs[offset + 3] > 0 ? (t - legs[offset + 2]) / legs[offset + 3] : 2,
      u = Math.min(1, Math.max(0, k)),
      eased = u * u * (3 - 2 * u),
      len = Math.hypot(anchors[to] - anchors[from], anchors[to + 2] - anchors[from + 2]),
      away = bow ? Math.sin(Math.PI * u) * len * HOP.bow : 0;
    out.x = anchors[from] + (anchors[to] - anchors[from]) * eased + (bow ? bow[0] * away : 0);
    out.z = anchors[from + 2] + (anchors[to + 2] - anchors[from + 2]) * eased + (bow ? bow[1] * away : 0);
    out.y = anchors[from + 1] + (anchors[to + 1] - anchors[from + 1]) * eased + Math.sin(Math.PI * u) * len * HOP.rise;
    return k;
  };
  const placeAll = (t, matrices, base = AT_ORIGIN) => {
    for (let i = 0; i < n; i++) {
      const offset = i * 4;
      let k = hopAt(i, t, now);
      if (k >= 1 && t - legs[offset + 2] - legs[offset + 3] > HOP.rest[0] + ((i * 7.31) % 1) * (HOP.rest[1] - HOP.rest[0])) {
        // sat long enough: off to another perch
        legs[offset] = legs[offset + 1];
        legs[offset + 1] = (legs[offset] + 1 + ((t * 13.7 + i * 3.1) % (perches - 1 || 1))) % perches | 0;
        legs[offset + 2] = t;
        legs[offset + 3] = HOP.flight[0] + ((i * 5.17 + t) % 1) * (HOP.flight[1] - HOP.flight[0]);
        k = 0;
      }
      hopAt(i, t - LOOK_BACK, before);
      hopAt(i, t - 2 * LOOK_BACK, earlier);
      const dx = now.x - before.x,
        dy = now.y - before.y,
        dz = now.z - before.z,
        flat = Math.hypot(dx, dz),
        sat = k >= 1;
      place.x = now.x - base.x;
      place.y = now.y - base.y;
      place.z = now.z - base.z;
      if (!sat && flat > 1e-5) {
        // banked by how fast it turns against how fast it flies, as a bird is
        const yaw = Math.atan2(dx, dz),
          turn = ((yaw - Math.atan2(before.x - earlier.x, before.z - earlier.z) + Math.PI * 3) % TAU) - Math.PI,
          speed = flat / LOOK_BACK;
        place.ry = yaw;
        place.rx = -Math.atan2(dy, flat);
        place.rz = -Math.max(-MAX_BANK, Math.min(MAX_BANK, Math.atan(((turn / LOOK_BACK) * speed) / GRAVITY)));
      } else {
        // it sits up on its haunches, facing the way it flew in
        const from = legs[offset] * 3,
          to = legs[offset + 1] * 3;
        if (to !== from) place.ry = Math.atan2(anchors[to] - anchors[from], anchors[to + 2] - anchors[from + 2]);
        place.rx = sat ? -SIT.pitch : 0;
        place.rz = 0;
        if (sat) place.y += SIT.lift;
      }
      place.s = 1;
      placeBankedAt(matrices, i * 16, place);
      // it beats hard as it sets off and climbs, and glides in; one that sits folds its wings
      flap[i * 2 + 1] = sat ? -1 : k < 0.55 ? 1 : 0.35;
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
 * @returns {{ place: Function, momentOf: Function }} `place(time, cx, cz, radius, ground, matrices, target?, base?)` fills the existing
 * matrices, counted from `base` (where their mesh stands);
 * `momentOf(i, time, stride, moments)` is which of `moments` of its stride creature i is at, `stride` being the ground one covers at size 1.
 * Optional `target` has a foot position `x,y,z`, `height`, `radius` and a blend `share` from 0 to 1.
 */
export function createCrawlFlight({ count, size = 1, pace = 1, seed = 1, hash = DEFAULT_HASH }) {
  const climb = placement();
  function place(time, cx, cz, radius, ground, matrices, target = null, base = AT_ORIGIN) {
    for (let i = 0; i < count; i++) {
      const lane = Math.sqrt(hash(i, seed, 951)),
        turn = (hash(i, seed, 952) < 0.5 ? -1 : 1) * (0.5 + hash(i, seed, DRAW.turn)),
        ring = radius * lane * (0.82 + 0.18 * Math.sin(time * (0.7 + hash(i, seed, 954)) + i)),
        a = hash(i, seed, 955) * TAU + (time * pace * turn) / Math.max(0.3, radius * lane),
        x = cx + Math.cos(a) * ring,
        z = cz + Math.sin(a) * ring,
        y = ground(x, z),
        k = size * (0.8 + 0.4 * hash(i, seed, DRAW.size)),
        yaw = (turn > 0 ? -a : Math.PI - a) + 0.25 * Math.sin(time * 9 + i),
        half = yaw * 0.5,
        qy = Math.sin(half),
        cosHalf = Math.cos(half),
        y2 = qy + qy,
        yy = qy * y2,
        wy = cosHalf * y2,
        // preserve signed zero of Three.js Matrix4.compose(p, q, s) for pure Y rotations so Float32 bytes stay identical
        yz = qy * 0 - cosHalf * 0,
        offset = i * 16;
      matrices[offset] = (1 - yy) * k;
      matrices[offset + 1] = 0;
      matrices[offset + 2] = (0 - wy) * k;
      matrices[offset + 3] = 0;
      matrices[offset + 4] = yz * k;
      matrices[offset + 5] = k;
      matrices[offset + 6] = 0;
      matrices[offset + 7] = 0;
      matrices[offset + 8] = wy * k;
      matrices[offset + 9] = yz * k;
      matrices[offset + 10] = (1 - yy) * k;
      matrices[offset + 11] = 0;
      matrices[offset + 12] = x - base.x;
      matrices[offset + 13] = y - base.y;
      matrices[offset + 14] = z - base.z;
      matrices[offset + 15] = 1;
      if (target?.share > 0 && lane < 0.52) {
        // The innermost animals climb while the rest keep streaming round the feet.
        const lift = sstep(0, 0.4, target.share),
          crawl = (time * (0.66 + lane * 0.5) + hash(i, seed, 957)) % 1,
          up = Math.sin(Math.PI * crawl),
          heading = a * 0.3 + i * 2.4,
          girth = target.radius * (0.7 + 0.3 * Math.sin(Math.PI * up));
        climb.x = lerp(x, target.x + Math.cos(heading) * girth, lift) - base.x;
        climb.z = lerp(z, target.z + Math.sin(heading) * girth, lift) - base.z;
        climb.y = lerp(y, target.y + up * target.height, lift) - base.y;
        climb.ry = Math.PI * 0.5 - heading;
        climb.rx = (crawl < 0.5 ? -1.1 : 1.1) * lift;
        climb.rz = 0;
        climb.s = k;
        placeBankedAt(matrices, offset, climb);
      }
    }
  }
  const momentOf = (i, time, stride, moments) => {
    const k = size * (0.8 + 0.4 * hash(i, seed, DRAW.size)),
      way = time * pace * (0.5 + hash(i, seed, DRAW.turn));
    return Math.floor(((hash(i, seed, 958) + way / (stride * k)) % 1) * moments);
  };
  return { place, momentOf };
}
