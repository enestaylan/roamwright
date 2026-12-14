/**
 * A running herd a scene can steer, as plain arithmetic (worker-safe, no Three.js): hundreds or thousands of beasts come in from
 * far off along their own curves, gallop, ease down through the slower paces and halt, nearly all at once, each at its place in a
 * formation (ranks of a ring facing its centre); stallions buck and fling their heads as they run, mares run with their foals at
 * their flanks, and no two beasts share a speed or a stride's phase. A wild herd answering a call, a cavalry's loose horses, a
 * flock of winged steeds come down to a field: what the herd is drawn as is the renderer's (rendering/herd-run.js).
 *
 * The plan is made once (`planHerdRun`); where every beast is at a moment is worked out from the moment alone (`herdRunAt`), so a
 * scene may be scrubbed or replayed and the herd is where it would be.
 * @module
 */

import { mulberry32 } from '../math/random.js';
import { TAU, sstep } from '../math/scalar.js';

/** What a beast of a herd run is: a mare, a stallion, or a foal running at its mother's flank. */
export const HERD_RUN_KIND = Object.freeze({ mare: 0, stallion: 1, foal: 2 });
/** The cue a beast is in at a moment: none, a buck, or a toss of the head (`motion/horse-action.js` names them so). */
export const HERD_RUN_CUE = Object.freeze({ none: 0, buck: 1, toss: 2 });
/** The cue kinds by their number in `HERD_RUN_CUE`, as `poseHorseAction` takes them. */
export const HERD_RUN_CUE_KINDS = Object.freeze(['idle', 'buck', 'toss']);

/** What a herd run is planned with when a caller gives nothing else (metres, seconds, metres a second). */
export const HERD_RUN_DEFAULTS = Object.freeze({
  seed: 1,
  centre: [0, 0],
  ring: Object.freeze({ inner: 60, ranks: 3, rankGap: 4, spacing: 2.2, foalRoom: 1.2, jitter: 0 }),
  from: Object.freeze([Object.freeze({ bearing: 0, pull: 0.5 })]), // where the streams come from, as bearings from the centre
  start: 500, // how far beyond the formation's outer rank each beast is when it sets out
  haltAt: 40, // the moment the herd halts
  haltSpread: 1.2, // seconds over which the halts are spread
  pace: Object.freeze([10, 13]), // the gallop, slowest to fastest
  braking: 4.5, // metres a second lost each second as a beast pulls up
  stallions: 0.12, // the share of the grown beasts that are stallions
  foals: 0.35, // the share of mares that run with a foal
  flank: 1.4, // how far out from its mother's side a foal runs, metres
  wander: 3, // how far a beast drifts to either side of its line on the way
  buck: Object.freeze({ every: 9, seconds: 0.9, chance: 0.6 }), // a stallion's bucks: about how often, how long each, how likely
  toss: Object.freeze({ every: 7, seconds: 0.8, chance: 0.35, halted: 0.12 }), // tosses of the head; `halted`: how likely once still
});

const SAMPLES = 8, // pieces of each beast's curve kept to walk it at an even speed
  WANDER_WAVE = 140, // metres of one drift to the side and back
  WANDER_CALM = 70, // metres before the halt over which the drift dies away
  STRAIGHT_FINISH = 20, // last metres on the curve without sideways drift
  ARRIVE_PULL = 0.42, // how much of its line a beast's last curve takes to come in square to its place
  FOAL_BEHIND = 0.5; // how far behind its mother's shoulder a foal runs, as a share of the flank distance

const hashed = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// The point at u (0 to 1) of the cubic curve through p0 and p3 with handles p1 and p2, its x or z alone.
const bezier = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
};
const bezierSlope = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return 3 * v * v * (p1 - p0) + 6 * v * u * (p2 - p1) + 3 * u * u * (p3 - p2);
};

/**
 * Plans a herd run: who is in the herd, where each grown beast halts, the curve it comes in by, how fast, and when it sets out.
 * Every number has a default (`HERD_RUN_DEFAULTS`).
 * @param {object} [options]
 * @param {number} [options.seed] Seed of the plan.
 * @param {number[]} [options.centre] The formation's centre, [x, z] in metres.
 * @param {{ inner?: number, ranks?: number, rankGap?: number, spacing?: number, foalRoom?: number, jitter?: number }} [options.ring]
 *   The formation: a ring of `ranks` ranks facing its centre, the innermost `inner` metres out, the ranks `rankGap` apart, each
 *   grown beast `spacing` metres from its neighbour along a rank and a mare with a foal `foalRoom` more; each place moved in or
 *   out by up to `jitter` of half the gap between ranks (0 to 1), so the ranks stand ragged rather than ruled.
 * @param {{ bearing: number, pull?: number }[]} [options.from] The streams the herd comes in by: each a bearing from the centre
 *   (radians, 0 toward +z, a quarter turn toward +x) and how far its beasts' first run follows it rather than their own line in
 *   (`pull`, 0 to 1). Each beast takes the stream nearest its place.
 * @param {number} [options.start] Metres beyond the outer rank at which each beast sets out.
 * @param {number} [options.haltAt] The second at which the herd halts.
 * @param {number} [options.haltSpread] Seconds over which the halts are spread.
 * @param {number[]} [options.pace] The gallop's speeds, [slowest, fastest], metres a second.
 * @param {number} [options.braking] Metres a second each beast loses each second as it pulls up.
 * @param {number} [options.stallions] Share of grown beasts that are stallions.
 * @param {number} [options.foals] Share of mares running with a foal.
 * @param {number} [options.flank] Metres out from its mother's side at which a foal runs and stands.
 * @param {number} [options.wander] Metres a beast drifts to either side of its line on the way in.
 * @param {{ every?: number, seconds?: number, chance?: number }} [options.buck] A stallion's bucks while running.
 * @param {{ every?: number, seconds?: number, chance?: number, halted?: number }} [options.toss] Tosses of the head.
 * @returns {object} The plan, typed arrays a beast to an index: `count`, `kind`, `mother` (a foal's mare, else -1), and what
 *   `herdRunAt` reads.
 */
export function planHerdRun(options = {}) {
  const o = { ...HERD_RUN_DEFAULTS, ...options },
    ring = { ...HERD_RUN_DEFAULTS.ring, ...options.ring },
    buck = { ...HERD_RUN_DEFAULTS.buck, ...options.buck },
    toss = { ...HERD_RUN_DEFAULTS.toss, ...options.toss },
    R = mulberry32(o.seed),
    [cx, cz] = o.centre;
  // The places, rank by rank: each grown beast's width along its rank, and a mare's foal beside her.
  const slots = [];
  for (let rank = 0; rank < ring.ranks; rank++) {
    const radius = ring.inner + rank * ring.rankGap,
      round = TAU * radius,
      turn = R() * TAU; // ranks start at different places, so their seams do not line up
    let along = 0;
    while (along < round - ring.spacing) {
      const stallion = R() < o.stallions,
        foal = !stallion && R() < o.foals,
        foalSide = R() < 0.5 ? -1 : 1,
        width = ring.spacing + (foal ? ring.foalRoom : 0) + (R() - 0.5) * 0.3 * ring.spacing,
        // a mare stands off the middle of her place, away from the side her foal stands at
        middle = along + width / 2 + (foal ? (foalSide * ring.foalRoom) / 2 : 0);
      if (along + width > round) break;
      slots.push({
        radius: radius + (R() - 0.5) * ring.rankGap * ring.jitter,
        angle: turn + (middle / round) * TAU,
        stallion,
        foal,
        foalSide,
        rank,
      });
      along += width;
    }
  }
  const adults = slots.length,
    foals = slots.reduce((n, s) => n + (s.foal ? 1 : 0), 0),
    count = adults + foals,
    outer = ring.inner + (ring.ranks - 1) * ring.rankGap,
    run = {
      count,
      adults,
      kind: new Uint8Array(count),
      mother: new Int32Array(count).fill(-1),
      side: new Int8Array(count), // which flank of its mother a foal runs at
      // a grown beast's curve: start, two handles, its place; and its lengths at even steps of the curve's parameter
      curve: new Float32Array(adults * 8),
      lengths: new Float32Array(adults * (SAMPLES + 1)),
      pace: new Float32Array(adults),
      setOut: new Float32Array(adults), // the second it sets out
      halt: new Float32Array(adults), // the second it halts
      wander: new Float32Array(adults * 2), // how far it drifts, and the drift's phase
      phase: new Float32Array(count), // its stride's phase, in metres of travel
      braking: o.braking,
      flank: o.flank,
      buck,
      toss,
    };
  const streams = o.from.map(s => ({ bearing: s.bearing, pull: s.pull ?? 0.5 })),
    // The gallop's speed changes slowly round the ring, so beasts coming in side by side or one behind the other on nearly the
    // same line run at nearly the same speed and never run into each other, while the herd as a whole surges unevenly.
    waves = [R() * TAU, R() * TAU, R() * TAU, R() * TAU],
    paceAt = angle =>
      o.pace[0] + (o.pace[1] - o.pace[0]) * (0.5 + 0.3 * Math.sin(3 * angle + waves[0]) + 0.2 * Math.sin(7 * angle + waves[1]));
  let foal = adults;
  for (let i = 0; i < adults; i++) {
    const s = slots[i],
      dirX = Math.sin(s.angle),
      dirZ = Math.cos(s.angle),
      qx = cx + dirX * s.radius,
      qz = cz + dirZ * s.radius;
    // the stream nearest its place, and where the beast sets out along it
    let stream = streams[0],
      nearest = Infinity;
    for (const candidate of streams) {
      const off = Math.abs(Math.atan2(Math.sin(s.angle - candidate.bearing), Math.cos(s.angle - candidate.bearing)));
      if (off < nearest) {
        nearest = off;
        stream = candidate;
      }
    }
    const reach = outer + o.start + (s.radius - ring.inner),
      // from far out on its own line, swung toward the stream's: each beast keeps its own line, so neighbours stay apart
      leave = s.angle + Math.atan2(Math.sin(stream.bearing - s.angle), Math.cos(stream.bearing - s.angle)) * stream.pull * 0.5,
      sx = cx + Math.sin(leave) * reach,
      sz = cz + Math.cos(leave) * reach,
      far = Math.hypot(qx - sx, qz - sz),
      c = i * 8;
    run.curve[c] = sx;
    run.curve[c + 1] = sz;
    run.curve[c + 2] = sx + (qx - sx) * 0.33;
    run.curve[c + 3] = sz + (qz - sz) * 0.33;
    run.curve[c + 4] = qx + dirX * far * ARRIVE_PULL; // its last stretch comes straight in to its place
    run.curve[c + 5] = qz + dirZ * far * ARRIVE_PULL;
    run.curve[c + 6] = qx;
    run.curve[c + 7] = qz;
    let length = 0,
      px = sx,
      pz = sz;
    run.lengths[i * (SAMPLES + 1)] = 0;
    for (let k = 1; k <= SAMPLES; k++) {
      const u = k / SAMPLES,
        x = bezier(sx, run.curve[c + 2], run.curve[c + 4], qx, u),
        z = bezier(sz, run.curve[c + 3], run.curve[c + 5], qz, u);
      length += Math.hypot(x - px, z - pz);
      run.lengths[i * (SAMPLES + 1) + k] = length;
      px = x;
      pz = z;
    }
    const pace = paceAt(s.angle),
      brake = (pace * pace) / (2 * o.braking),
      // the halts spread round the ring as the lines come in, not beast by beast (a rank behind keeps its distance), the outer
      // ranks a breath after the inner
      halt = o.haltAt + o.haltSpread * (0.5 * Math.sin(2 * s.angle + waves[0]) + (R() - 0.5) * 0.06) + s.rank * 0.12;
    run.kind[i] = s.stallion ? HERD_RUN_KIND.stallion : HERD_RUN_KIND.mare;
    run.pace[i] = pace;
    run.halt[i] = halt;
    run.setOut[i] = halt - pace / o.braking - Math.max(0, length - brake) / pace;
    // the drift too changes slowly round the ring: neighbours sway together, as a herd's lines do, and never cross
    run.wander[i * 2] = o.wander * (0.6 + 0.4 * Math.sin(4 * s.angle + waves[2]));
    run.wander[i * 2 + 1] = 5 * s.angle + waves[3];
    run.phase[i] = R() * 20;
    if (s.foal) {
      run.kind[foal] = HERD_RUN_KIND.foal;
      run.mother[foal] = i;
      run.side[foal] = s.foalSide;
      run.phase[foal] = R() * 20;
      foal++;
    }
  }
  return run;
}

/**
 * Makes the arrays `herdRunAt` fills for a plan, once: where each beast is (`x`, `z`), which way it faces (`yaw`, radians, 0
 * toward +z), its speed (metres a second), how far it has gone (`travel`, metres, for its stride's phase), whether it is out
 * yet (`shown`), the cue it is in (`cue`, as `HERD_RUN_CUE`) and how far into it (`cueTime`, seconds).
 * @param {{ count: number }} run The plan.
 */
export function herdRunState(run) {
  const n = run.count;
  return {
    x: new Float32Array(n),
    z: new Float32Array(n),
    yaw: new Float32Array(n),
    speed: new Float32Array(n),
    travel: new Float32Array(n),
    shown: new Uint8Array(n),
    cue: new Uint8Array(n),
    cueTime: new Float32Array(n),
    // 1 where the place, line and stride last worked out are those of the halt, which stay so: only its cues are worked out again
    halted: new Uint8Array(n),
    moving: 0, // how many beasts are moving at the moment last worked out
  };
}

// How far a grown beast has gone along its curve at second t: nothing before it sets out, then at its gallop, then pulling up.
function travelled(run, i, t) {
  const total = run.lengths[i * (SAMPLES + 1) + SAMPLES],
    pace = run.pace[i],
    braking = run.braking,
    halt = run.halt[i];
  if (t <= run.setOut[i]) return 0;
  if (t >= halt) return total;
  const left = halt - t, // seconds before it stands
    slowing = pace / braking;
  if (left < slowing) {
    const v = braking * left;
    return total - (v * v) / (2 * braking);
  }
  return total - (pace * pace) / (2 * braking) - (left - slowing) * pace;
}

// The curve's parameter at distance d along beast i's curve, from its kept lengths.
function paramAt(run, i, d) {
  const base = i * (SAMPLES + 1);
  let k = 1;
  while (k < SAMPLES && run.lengths[base + k] < d) k++;
  const a = run.lengths[base + k - 1],
    b = run.lengths[base + k],
    f = b > a ? Math.min(1, Math.max(0, (d - a) / (b - a))) : 0;
  return (k - 1 + f) / SAMPLES;
}

function adultAt(run, i, d, out) {
  const curve = run.curve,
    c = i * 8,
    u = paramAt(run, i, d),
    total = run.lengths[i * (SAMPLES + 1) + SAMPLES],
    x0 = curve[c],
    z0 = curve[c + 1],
    x1 = curve[c + 2],
    z1 = curve[c + 3],
    x2 = curve[c + 4],
    z2 = curve[c + 5],
    x3 = curve[c + 6],
    z3 = curve[c + 7],
    tx = bezierSlope(x0, x1, x2, x3, u),
    tz = bezierSlope(z0, z1, z2, z3, u),
    left = total - d;
  let x = bezier(x0, x1, x2, x3, u),
    z = bezier(z0, z1, z2, z3, u),
    facingX = tx,
    facingZ = tz;
  // The approach ends on the curve itself. Once the sideways drift has died out the braking ranks need only its tangent.
  if (left > STRAIGHT_FINISH && d > 0 && run.wander[i * 2]) {
    const norm = Math.hypot(tx, tz) || 1,
      sideX = tz / norm,
      sideZ = -tx / norm,
      phase = (d / WANDER_WAVE) * TAU + run.wander[i * 2 + 1],
      rise = sstep(0, 40, d),
      fall = sstep(0, WANDER_CALM, left - STRAIGHT_FINISH),
      drift = run.wander[i * 2] * Math.sin(phase) * rise * fall,
      lean = (run.wander[i * 2] * Math.cos(phase) * TAU) / WANDER_WAVE,
      calm = rise * fall;
    x += sideX * drift;
    z += sideZ * drift;
    facingX = tx / norm + sideX * lean * calm;
    facingZ = tz / norm + sideZ * lean * calm;
  }
  out.x[i] = x;
  out.z[i] = z;
  out.yaw[i] = Math.atan2(facingX, facingZ);
}

function flankAt(run, f, m, out) {
  const yaw = out.yaw[m],
    side = run.side[f] * run.flank,
    back = run.flank * FOAL_BEHIND;
  out.x[f] = out.x[m] + Math.cos(yaw) * side - Math.sin(yaw) * back;
  out.z[f] = out.z[m] - Math.sin(yaw) * side - Math.cos(yaw) * back;
  out.yaw[f] = yaw;
}

/** Length in metres of one animal's planned approach, measured along the adult's curve for a following foal. */
export function herdRunLength(run, i) {
  const adult = run.mother[i] < 0 ? i : run.mother[i];
  return run.lengths[adult * (SAMPLES + 1) + SAMPLES];
}

/** Writes one animal's x, z and yaw at a distance along its approach, using the same curved path and flank as playback. */
export function herdRunPathAt(run, i, distance, out) {
  const m = run.mother[i];
  if (m < 0) adultAt(run, i, distance, out);
  else {
    adultAt(run, m, distance, out);
    flankAt(run, i, m, out);
  }
}

// The cue beast i is in at second t, written to out: a stallion's bucks and anyone's tosses come in windows of their own seeds.
function cueAt(run, out, i, t, moving, stallion) {
  out.cue[i] = HERD_RUN_CUE.none;
  out.cueTime[i] = 0;
  const { buck, toss } = run;
  if (moving && stallion) {
    const at = t + run.phase[i] * 0.37,
      k = Math.floor(at / buck.every),
      start = k * buck.every + hashed(i, k) * (buck.every - buck.seconds),
      into = at - start;
    if (into >= 0 && into < buck.seconds && hashed(k, i) < buck.chance) {
      out.cue[i] = HERD_RUN_CUE.buck;
      out.cueTime[i] = into;
      return;
    }
  }
  const at = t + run.phase[i] * 0.61,
    k = Math.floor(at / toss.every),
    start = k * toss.every + hashed(i + 7, k) * (toss.every - toss.seconds),
    into = at - start,
    chance = moving ? toss.chance * (stallion ? 1.6 : 1) : toss.halted;
  if (into >= 0 && into < toss.seconds && hashed(k + 3, i) < chance) {
    out.cue[i] = HERD_RUN_CUE.toss;
    out.cueTime[i] = into;
  }
}

/**
 * Works out where every beast of a herd run is at second t, into `out` (from `herdRunState`). Allocates nothing.
 * @param {object} run The plan (`planHerdRun`).
 * @param {number} t Seconds since the run began.
 * @param {ReturnType<typeof herdRunState>} out Filled with each beast's place, facing, speed, travel, cue and whether it is out.
 * @returns {ReturnType<typeof herdRunState>} `out`.
 */
export function herdRunAt(run, t, out) {
  const { adults } = run;
  let moving = 0;
  for (let i = 0; i < adults; i++) {
    if (out.halted[i] && t >= run.halt[i]) {
      out.speed[i] = 0;
      cueAt(run, out, i, t, false, run.kind[i] === HERD_RUN_KIND.stallion);
      continue;
    }
    const d = travelled(run, i, t),
      halted = t >= run.halt[i],
      speed = halted ? 0 : t <= run.setOut[i] ? 0 : Math.min(run.pace[i], run.braking * (run.halt[i] - t));
    adultAt(run, i, d, out);
    out.speed[i] = speed;
    out.travel[i] = d + run.phase[i];
    out.shown[i] = t > run.setOut[i] ? 1 : 0;
    out.halted[i] = halted ? 1 : 0;
    if (speed > 0) moving++;
    cueAt(run, out, i, t, speed > 0, run.kind[i] === HERD_RUN_KIND.stallion);
  }
  // A foal at its mother's flank, a little behind her shoulder, matching her speed; it stands at her side when she halts.
  for (let f = adults; f < run.count; f++) {
    if (out.halted[f] && out.halted[run.mother[f]]) continue; // it stands where it stood
    const m = run.mother[f];
    flankAt(run, f, m, out);
    out.speed[f] = out.speed[m];
    out.travel[f] = out.travel[m] - run.phase[m] + run.phase[f];
    out.shown[f] = out.shown[m];
    out.cue[f] = HERD_RUN_CUE.none;
    out.cueTime[f] = 0;
    out.halted[f] = out.halted[m];
    if (out.speed[f] > 0) moving++;
  }
  out.moving = moving;
  return out;
}

/**
 * The second by which every beast of a run has halted.
 * @param {{ adults: number, halt: Float32Array }} run The plan.
 */
export function herdRunStill(run) {
  let last = -Infinity;
  for (let i = 0; i < run.adults; i++) last = Math.max(last, run.halt[i]);
  return last;
}
