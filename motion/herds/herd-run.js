/**
 * A running herd a scene can steer, as plain arithmetic (worker-safe, no Three.js): hundreds or thousands of beasts come in from
 * far off along their own curves, gallop, ease down through the slower paces and halt, nearly all at once, each at its place in a
 * ring facing its centre. They come as a herd does (`motion/herds/herd-layout.js`): in bands with lanes and open ground between them,
 * stallions at the head of theirs, who buck and fling their heads as they run, mares with their foals at their flanks, a few beasts by
 * themselves. Bands differ in pace and in when they halt, and each beast weaves a little on a line of its own, but none ever runs
 * through another: who comes from behind on a line is never so much faster than those before it that it would reach them. A wild herd
 * answering a call, a cavalry's loose horses, a flock of winged steeds come down to a field: what the herd is drawn as is the
 * renderer's (rendering/animals/herd-run.js).
 *
 * The plan is made once (`planHerdRun`); where every beast is at a moment is worked out from the moment alone (`herdRunAt`), so a
 * scene may be scrubbed or replayed and the herd is where it would be.
 *
 * @level place
 * @module
 */

import { mulberry32, sineHash } from '../../math/numbers/random.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { cosTurn, sinTurn } from '../../math/numbers/turn.js';
import { HERD_LAYOUT_DEFAULTS, layHerd } from './herd-layout.js';
import { orderHerdLines } from './herd-run-order.js';

/** What a beast of a herd run is: a mare, a stallion, or a foal running at its mother's flank. */
export const HERD_RUN_KIND = Object.freeze({ mare: 0, stallion: 1, foal: 2 });
/** The cue a beast is in at a moment: none, a buck, or a toss of the head (`motion/animals/horse-action.js` names them so). */
export const HERD_RUN_CUE = Object.freeze({ none: 0, buck: 1, toss: 2 });
/** The cue kinds by their number in `HERD_RUN_CUE`, as `poseHorseAction` takes them. */
export const HERD_RUN_CUE_KINDS = Object.freeze(['idle', 'buck', 'toss']);

/** What a herd run is planned with when a caller gives nothing else (metres, seconds, metres a second). */
export const HERD_RUN_DEFAULTS = Object.freeze({
  seed: 1,
  centre: [0, 0],
  count: 400, // grown beasts
  ring: Object.freeze({ inner: 60, depth: 24 }),
  herd: Object.freeze({}), // what else `layHerd` takes: the bodies, the bands, the room and the lanes
  from: Object.freeze([Object.freeze({ bearing: 0, pull: 0.5 })]), // where the streams come from, as bearings from the centre
  start: 500, // how far beyond the ring's outer edge each beast is when it sets out
  haltAt: 40, // the moment the herd halts
  haltSpread: 1.2, // seconds over which the halts are spread
  pace: Object.freeze([10, 13]), // the gallop, slowest to fastest
  braking: 4.5, // metres a second lost each second as a beast pulls up
  stallions: 0.12, // the share of the grown beasts that are stallions
  foals: 0.35, // the share of mares that run with a foal
  wander: 3, // how far the lines of the herd bend to either side on the way
  weave: 0.45, // and how far a beast that has the room drifts from its own line
  buck: Object.freeze({ every: 9, seconds: 0.9, chance: 0.6 }), // a stallion's bucks: about how often, how long each, how likely
  toss: Object.freeze({ every: 7, seconds: 0.8, chance: 0.35, halted: 0.12 }), // tosses of the head; `halted`: how likely once still
});

const RIM = 1.3, // how deep the ring may grow behind its `depth`, in those depths: from there in every line runs straight to the centre
  SAMPLES = 8, // pieces of each beast's curve kept to walk it at an even speed
  WANDER_WAVE = 140, // metres of one bend of the lines to the side and back,
  WEAVE_WAVE = 62, // and of one beast's own drift
  WANDER_CALM = 70, // metres before the ring over which both die away
  STRAIGHT_FINISH = 20, // last metres on the curve without sideways drift
  SETTLE = 7, // last metres over which a beast turns to the way it will stand
  SWING = 0.7, // how far round, at most, a line may come from: further, and those beside one another would be pressed together
  ARRIVE_PULL = 0.42, // how much of its line a beast's last curve takes to come in square to its place
  FALL_BACK = 0.3, // how far a foal falls back and comes up again beside its mother, metres,
  FALL_BACK_WAVE = 85, // and over how many metres of the way
  FROM_BEHIND = 0.022, // seconds later a beast halts for each metre it stands behind the inner edge
  UNRULY = 1.1; // seconds one band halts after another beside it, at most

const wrapped = a => Math.atan2(Math.sin(a), Math.cos(a));

// The point at u (0 to 1) of the cubic curve through p0 and p3 with handles p1 and p2, its x or z alone.
const bezier = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3;
};
const bezierSlope = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return 3 * v * v * (p1 - p0) + 6 * v * u * (p2 - p1) + 3 * u * u * (p3 - p2);
};

// The herd as it will stand in its ring, thicker where its streams come in, its inner edge the only even one.
function standInRing(wants, ring, random) {
  const [cx, cz] = wants.centre,
    waves = [random() * TAU, random() * TAU],
    thick = a => 0.62 + 0.22 * Math.sin(2 * a + waves[0]) + 0.16 * Math.sin(5 * a + waves[1]),
    outer = ring.inner + RIM * ring.depth;
  return layHerd({
    random,
    count: wants.count,
    young: wants.foals,
    leads: wants.stallions,
    ...wants.herd,
    draw(next, out) {
      let a = next() * TAU;
      for (let k = 0; k < 6 && next() > thick(a); k++) a = next() * TAU;
      const r = ring.inner + ring.depth * next() ** 0.8;
      out.x = cx + Math.sin(a) * r;
      out.z = cz + Math.cos(a) * r;
    },
    inside(x, z) {
      const r = Math.hypot(x - cx, z - cz);
      return r >= ring.inner && r <= outer;
    },
    heading: (x, z) => Math.atan2(cx - x, cz - z),
  });
}

/**
 * Plans a herd run: who is in the herd, where each grown beast halts, the curve it comes in by, how fast, and when it sets out.
 * Every number has a default (`HERD_RUN_DEFAULTS`).
 * @param {object} [options]
 * @param {number} [options.seed] Seed of the plan.
 * @param {number[]} [options.centre] The ring's centre, [x, z] in metres.
 * @param {number} [options.count] Grown beasts; fewer where the ring has no room for them.
 * @param {{ inner?: number, depth?: number }} [options.ring] The ring they stand in: the innermost `inner` metres out, and most of the rest
 *   within `depth` metres behind them.
 * @param {object} [options.herd] What `layHerd` takes besides: the beasts' `body` and `youngBody`, the `band`, the `room`, the `lane` and the `turn`.
 * @param {{ bearing: number, pull?: number }[]} [options.from] The streams the herd comes in by: each a bearing from the centre
 *   (radians, 0 toward +z, a quarter turn toward +x) and how far its beasts' first run follows it rather than their own line in
 *   (`pull`, 0 to 1). Each beast takes the stream nearest its place.
 * @param {number} [options.start] Metres beyond the ring at which each beast sets out.
 * @param {number} [options.haltAt] The second at which the herd halts.
 * @param {number} [options.haltSpread] Seconds over which the halts are spread round the ring.
 * @param {number[]} [options.pace] The gallop's speeds, [slowest, fastest], metres a second.
 * @param {number} [options.braking] Metres a second each beast loses each second as it pulls up.
 * @param {number} [options.stallions] Share of grown beasts that are stallions, each at the head of a band.
 * @param {number} [options.foals] Share of mares running with a foal.
 * @param {number} [options.wander] Metres the lines of the herd bend to either side on the way in.
 * @param {number} [options.weave] Metres a beast that has the room drifts from its own line.
 * @param {{ every?: number, seconds?: number, chance?: number }} [options.buck] A stallion's bucks while running.
 * @param {{ every?: number, seconds?: number, chance?: number, halted?: number }} [options.toss] Tosses of the head.
 * @returns {object} The plan, typed arrays a beast to an index: `count`, `kind`, `mother` (a foal's mare, else -1), and what
 *   `herdRunAt` reads.
 */
export function planHerdRun(options = {}) {
  const settings = { ...HERD_RUN_DEFAULTS, ...options },
    ring = { ...HERD_RUN_DEFAULTS.ring, ...options.ring },
    buck = { ...HERD_RUN_DEFAULTS.buck, ...options.buck },
    toss = { ...HERD_RUN_DEFAULTS.toss, ...options.toss },
    random = mulberry32(settings.seed),
    [cx, cz] = settings.centre,
    places = standInRing(settings, ring, random),
    { grown: adults, count } = places,
    run = {
      count,
      adults,
      kind: new Uint8Array(count),
      mother: places.mother,
      side: places.side, // how far to its mother's left a foal runs, and how far behind her
      back: places.back,
      turn: places.turn, // how far each stands turned from the way to the centre
      // a grown beast's line, the same for all who stand behind one another: start, two handles, where it comes into the ring; and its lengths at even steps of the curve's parameter
      curve: new Float32Array(adults * 8),
      tail: new Float32Array(adults), // and how far it stands behind the curve's end, straight on
      lengths: new Float32Array(adults * (SAMPLES + 1)),
      pace: new Float32Array(adults),
      setOut: new Float32Array(adults), // the second it sets out
      halt: new Float32Array(adults), // the second it halts
      wander: new Float32Array(adults * 4), // how far its line bends and that bend's phase; how far it drifts from it, and that drift's
      phase: new Float32Array(count), // its stride's phase, in metres of travel
      braking: settings.braking,
      buck,
      toss,
    };
  const streams = settings.from.map(s => ({ bearing: s.bearing, pull: s.pull ?? 0.5 })),
    waves = [random() * TAU, random() * TAU, random() * TAU, random() * TAU],
    [slow, fast] = settings.pace,
    bands = places.band.reduce((most, b) => Math.max(most, b), 0) + 1,
    rim = ring.inner + RIM * ring.depth,
    ofBand = Float32Array.from({ length: bands * 2 }, random); // each band's own pace and moment, as shares
  let far = 0;
  for (let i = 0; i < adults; i++) {
    const x = places.x[i] - cx,
      z = places.z[i] - cz,
      radius = Math.hypot(x, z),
      angle = Math.atan2(x, z),
      dirX = x / radius,
      dirZ = z / radius,
      qx = cx + dirX * rim,
      qz = cz + dirZ * rim,
      band = places.band[i];
    // the stream nearest its place, and where the beast sets out along it
    let stream = streams[0],
      nearest = Infinity;
    for (const candidate of streams) {
      const off = Math.abs(wrapped(angle - candidate.bearing));
      if (off < nearest) {
        nearest = off;
        stream = candidate;
      }
    }
    const reach = rim + settings.start,
      // from far out on its own line, swung toward the stream's: each beast keeps its own line, so neighbours stay apart
      leave = angle + SWING * Math.tanh((wrapped(stream.bearing - angle) * stream.pull * 0.7) / SWING),
      sx = cx + Math.sin(leave) * reach,
      sz = cz + Math.cos(leave) * reach,
      whole = Math.hypot(qx - sx, qz - sz),
      curveAt = i * 8;
    run.curve[curveAt] = sx;
    run.curve[curveAt + 1] = sz;
    run.curve[curveAt + 2] = sx + (qx - sx) * 0.33;
    run.curve[curveAt + 3] = sz + (qz - sz) * 0.33;
    run.curve[curveAt + 4] = qx + dirX * whole * ARRIVE_PULL; // it comes in square to the ring
    run.curve[curveAt + 5] = qz + dirZ * whole * ARRIVE_PULL;
    run.curve[curveAt + 6] = qx;
    run.curve[curveAt + 7] = qz;
    let length = 0,
      px = sx,
      pz = sz;
    run.lengths[i * (SAMPLES + 1)] = 0;
    for (let k = 1; k <= SAMPLES; k++) {
      const u = k / SAMPLES,
        x1 = bezier(sx, run.curve[curveAt + 2], run.curve[curveAt + 4], qx, u),
        z1 = bezier(sz, run.curve[curveAt + 3], run.curve[curveAt + 5], qz, u);
      length += Math.hypot(x1 - px, z1 - pz);
      run.lengths[i * (SAMPLES + 1) + k] = length;
      px = x1;
      pz = z1;
    }
    run.tail[i] = rim - radius;
    far = Math.max(far, length);
    run.kind[i] = places.leads[i] ? HERD_RUN_KIND.stallion : HERD_RUN_KIND.mare;
    // the gallop surges round the ring, each band at its own pace in it, each beast near its band's
    run.pace[i] = clamp(
      slow + (fast - slow) * (0.34 + 0.2 * Math.sin(3 * angle + waves[0]) + 0.5 * (ofBand[band * 2] - 0.4) + 0.08 * (random() - 0.5)),
      slow,
      fast,
    );
    run.halt[i] =
      settings.haltAt +
      settings.haltSpread * 0.4 * Math.sin(2 * angle + waves[1]) +
      UNRULY * (ofBand[band * 2 + 1] - 0.5) +
      0.35 * random() +
      (radius - ring.inner) * FROM_BEHIND;
    // the lines bend together, as a herd's do, and never cross: at one place on the ground those of one bearing lie alike
    run.wander[i * 4] = settings.wander * (0.6 + 0.4 * Math.sin(4 * angle + waves[2]));
    run.wander[i * 4 + 1] = 5 * angle + waves[3];
    run.wander[i * 4 + 3] = random() * TAU;
    run.phase[i] = random() * 20;
  }
  const { body, youngBody } = { ...HERD_LAYOUT_DEFAULTS, ...settings.herd },
    free = orderHerdLines(run, places, {
      cx,
      cz,
      inner: ring.inner,
      bodies: [body, youngBody],
      weave: settings.weave,
      longest: (far + rim - ring.inner) / slow,
      way: far,
      lineAt: (i, left, out) => adultAt(run, i, run.lengths[i * (SAMPLES + 1) + SAMPLES] - left, out),
    });
  for (let i = 0; i < adults; i++) {
    const pace = run.pace[i],
      length = lineLength(run, i);
    run.setOut[i] = run.halt[i] - pace / settings.braking - Math.max(0, length - (pace * pace) / (2 * settings.braking)) / pace;
    run.wander[i * 4 + 2] = free[i];
  }
  for (let f = adults; f < count; f++) {
    run.kind[f] = HERD_RUN_KIND.foal;
    run.phase[f] = random() * 20;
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
    // the stretch of time each beast's next buck and toss was last drawn for, and what was drawn: when in it, and how likely
    cueStretch: new Int32Array(n * 2).fill(-(2 ** 31)),
    cueDrawn: new Float64Array(n * 4),
    // 1 where the place, line and stride last worked out are those of the halt, which stay so: only its cues are worked out again
    halted: new Uint8Array(n),
    moving: 0, // how many beasts are moving at the moment last worked out
  };
}

// How long a grown beast's way in is, from where it sets out to where it stands
const lineLength = (run, i) => run.lengths[i * (SAMPLES + 1) + SAMPLES] + run.tail[i];

// How far a grown beast has gone along its curve at second t: nothing before it sets out, then at its gallop, then pulling up.
function travelled(run, i, t) {
  const total = lineLength(run, i),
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

// The curve's parameter at `distance` along beast i's curve, from its kept lengths.
function paramAt(run, i, distance) {
  const base = i * (SAMPLES + 1);
  let k = 1;
  while (k < SAMPLES && run.lengths[base + k] < distance) k++;
  const a = run.lengths[base + k - 1],
    b = run.lengths[base + k],
    f = b > a ? Math.min(1, Math.max(0, (distance - a) / (b - a))) : 0;
  return (k - 1 + f) / SAMPLES;
}

function adultAt(run, i, distance, out) {
  const curve = run.curve,
    curveAt = i * 8,
    u = paramAt(run, i, distance),
    total = run.lengths[i * (SAMPLES + 1) + SAMPLES],
    x0 = curve[curveAt],
    z0 = curve[curveAt + 1],
    x1 = curve[curveAt + 2],
    z1 = curve[curveAt + 3],
    x2 = curve[curveAt + 4],
    z2 = curve[curveAt + 5],
    x3 = curve[curveAt + 6],
    z3 = curve[curveAt + 7],
    tx = bezierSlope(x0, x1, x2, x3, u),
    tz = bezierSlope(z0, z1, z2, z3, u),
    past = Math.max(0, distance - total), // how far in from the rim, straight on
    toRim = total - distance;
  const norm = Math.sqrt(tx * tx + tz * tz) || 1; // quicker than Math.hypot, and this is done for thousands
  let x = bezier(x0, x1, x2, x3, u) + (tx / norm) * past,
    z = bezier(z0, z1, z2, z3, u) + (tz / norm) * past,
    facingX = tx,
    facingZ = tz;
  // The bend and the drift have died away before the ring: from there on it needs only the line's own way.
  if (toRim > STRAIGHT_FINISH && distance > 0) {
    const wanderAt = i * 4,
      sideX = tz / norm,
      sideZ = -tx / norm,
      bend = run.wander[wanderAt + 1] / TAU - toRim / WANDER_WAVE, // in turns
      weave = distance / WEAVE_WAVE + run.wander[wanderAt + 3] / TAU,
      calm = sstep(0, 40, distance) * sstep(0, WANDER_CALM, toRim - STRAIGHT_FINISH),
      drift = (run.wander[wanderAt] * sinTurn(bend) + run.wander[wanderAt + 2] * sinTurn(weave)) * calm,
      lean = ((run.wander[wanderAt] * cosTurn(bend)) / WANDER_WAVE + (run.wander[wanderAt + 2] * cosTurn(weave)) / WEAVE_WAVE) * TAU * calm;
    x += sideX * drift;
    z += sideZ * drift;
    facingX = tx / norm + sideX * lean;
    facingZ = tz / norm + sideZ * lean;
  }
  out.x[i] = x;
  out.z[i] = z;
  out.yaw[i] = Math.atan2(facingX, facingZ) + run.turn[i] * settledAt(toRim + run.tail[i]);
}

// How far a beast with so many metres left has turned from the way it came to the way it will stand
const settledAt = left => (left < SETTLE ? 1 - sstep(0, SETTLE, left) : 0);

// A foal beside its mother on the way she goes, falling back a little and coming up again as they run
function flankAt(run, foal, mother, gone, out) {
  const left = lineLength(run, mother) - gone,
    settled = settledAt(left),
    way = out.yaw[mother] - run.turn[mother] * settled,
    sin = Math.sin(way),
    cos = Math.cos(way),
    side = run.side[foal],
    back = run.back[foal] + FALL_BACK * sinTurn(gone / FALL_BACK_WAVE + run.phase[foal] / TAU) * sstep(0, WANDER_CALM, left);
  out.x[foal] = out.x[mother] + cos * side - sin * back;
  out.z[foal] = out.z[mother] - sin * side - cos * back;
  out.yaw[foal] = way + run.turn[foal] * settled;
}

/**
 * Length in metres of one animal's planned approach, measured along the adult's curve for a following foal.
 *
 * @param {object} run The plan (`planHerdRun`).
 * @param {number} i Which beast.
 * @returns {number} Metres.
 */
export function herdRunLength(run, i) {
  const adult = run.mother[i] < 0 ? i : run.mother[i];
  return lineLength(run, adult);
}

/**
 * Writes one animal's x, z and yaw at a distance along its approach, using the same curved path and flank as playback.
 *
 * @param {object} run The plan.
 * @param {number} i Which beast.
 * @param {ReturnType<typeof herdRunState>} out Written to at the beast's place in it.
 */
export function herdRunPathAt(run, i, distance, out) {
  const mother = run.mother[i];
  if (mother < 0) adultAt(run, i, distance, out);
  else {
    adultAt(run, mother, distance, out);
    flankAt(run, i, mother, distance, out);
  }
}

// Draws when in its stretch k a beast's buck (which 0) or toss (1) comes and how likely it is, once a stretch; where in `cueDrawn` they are
function drawnCue(out, i, which, k) {
  const slot = i * 2 + which;
  if (out.cueStretch[slot] !== k) {
    out.cueStretch[slot] = k;
    out.cueDrawn[slot * 2] = sineHash(i + which * 7, k);
    out.cueDrawn[slot * 2 + 1] = sineHash(k + which * 3, i);
  }
  return slot * 2;
}

// The cue beast i is in at second t, written to out: a stallion's bucks and anyone's tosses come in windows of their own seeds.
function cueAt(run, out, i, t, moving, stallion) {
  out.cue[i] = HERD_RUN_CUE.none;
  out.cueTime[i] = 0;
  const { buck, toss } = run;
  if (moving && stallion) {
    const at = t + run.phase[i] * 0.37,
      k = Math.floor(at / buck.every),
      drawn = drawnCue(out, i, 0, k),
      into = at - k * buck.every - out.cueDrawn[drawn] * (buck.every - buck.seconds);
    if (into >= 0 && into < buck.seconds && out.cueDrawn[drawn + 1] < buck.chance) {
      out.cue[i] = HERD_RUN_CUE.buck;
      out.cueTime[i] = into;
      return;
    }
  }
  const at = t + run.phase[i] * 0.61,
    k = Math.floor(at / toss.every),
    drawn = drawnCue(out, i, 1, k),
    into = at - k * toss.every - out.cueDrawn[drawn] * (toss.every - toss.seconds),
    chance = moving ? toss.chance * (stallion ? 1.6 : 1) : toss.halted;
  if (into >= 0 && into < toss.seconds && out.cueDrawn[drawn + 1] < chance) {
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
    const distance = travelled(run, i, t),
      halted = t >= run.halt[i],
      speed = halted ? 0 : t <= run.setOut[i] ? 0 : Math.min(run.pace[i], run.braking * (run.halt[i] - t));
    adultAt(run, i, distance, out);
    out.speed[i] = speed;
    out.travel[i] = distance + run.phase[i];
    out.shown[i] = t > run.setOut[i] ? 1 : 0;
    out.halted[i] = halted ? 1 : 0;
    if (speed > 0) moving++;
    cueAt(run, out, i, t, speed > 0, run.kind[i] === HERD_RUN_KIND.stallion);
  }
  // A foal at its mother's flank, a little behind her shoulder, matching her speed; it stands at her side when she halts.
  for (let foal = adults; foal < run.count; foal++) {
    if (out.halted[foal] && out.halted[run.mother[foal]]) continue; // it stands where it stood
    const mother = run.mother[foal];
    flankAt(run, foal, mother, out.travel[mother] - run.phase[mother], out);
    out.speed[foal] = out.speed[mother];
    out.travel[foal] = out.travel[mother] - run.phase[mother] + run.phase[foal];
    out.shown[foal] = out.shown[mother];
    out.cue[foal] = HERD_RUN_CUE.none;
    out.cueTime[foal] = 0;
    out.halted[foal] = out.halted[mother];
    if (out.speed[foal] > 0) moving++;
  }
  out.moving = moving;
  return out;
}

/**
 * The second by which every beast of a run has halted.
 *
 * @param {{ adults: number, halt: Float32Array }} run The plan.
 * @returns {number} Seconds on the run's own clock.
 */
export function herdRunStill(run) {
  let last = -Infinity;
  for (let i = 0; i < run.adults; i++) last = Math.max(last, run.halt[i]);
  return last;
}

/**
 * The grown beasts that halt nearest some places, for what follows a few of them: a plume of dust, a rider, a lens.
 *
 * @param {object} run What `planHerdRun` planned.
 * @param {{ x: number, z: number }[]} places Metres.
 * @returns {number[]} The number of a beast for each place.
 */
export function herdNearest(run, places) {
  const halted = herdRunAt(run, herdRunStill(run), herdRunState(run));
  return places.map(({ x, z }) => {
    let nearest = 0,
      least = Infinity;
    for (let i = 0; i < run.adults; i++) {
      const away = Math.hypot(halted.x[i] - x, halted.z[i] - z);
      if (away < least) [nearest, least] = [i, away];
    }
    return nearest;
  });
}
