/**
 * How people were measured to walk and run: the angles of the hip, the knee and the ankle over a stride, by speed, and what a
 * stride solver needs of them (biped-stride.js near by, biped-cycle.js for a crowd), so that near and far people walk alike.
 *
 * A stride goes from one landing of a foot to its next, u from 0 to 1. Angles are in degrees in the measured tables, as they
 * were published, and in radians in what is made of them. Speed is dimensionless, `v / sqrt(g * leg)`, by which short and tall
 * people walk alike (Alexander 1989).
 *
 * ```js
 * const { stance } = measuredGait(gaitSpeed(1.4)); // the share of a stride a foot is on the ground
 * ```
 *
 * @level matter
 * @need how a person's hip, knee and ankle bend through a step
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { ankleOffset } from './biped-leg.js';
import { GRAVITY } from '../physics/free-fall.js';

const LANDING = 0.99999; // the last moment of the swing: at 1 the foot has begun its next stride

/** A leg's length and gravity as a figure of full size has them: metres a second over this is the dimensionless speed. */
const SPEED_UNIT = Math.sqrt(GRAVITY * 0.88);
/**
 * The dimensionless speed of `metres` a second for a figure of scale `size`.
 *
 * @returns {number} The speed: equal numbers walk alike, a child and a giant.
 */
export const gaitSpeed = (metres, size = 1) => metres / (SPEED_UNIT * Math.sqrt(size));

/**
 * Walking, from Moissenet, Leboeuf and Armand 2019 (Scientific Reports 9, 9510, table 2): regressions over 52 adults at five
 * speeds, for one of 35 years and a BMI of 23, midway between the sexes. Each row is one turning point of the curve:
 * [when, and by speed (per cent of the stride); how far bent, and by speed (degrees)]. The hip is read from the pelvis.
 */
const WALK_HIP = [
    [0, 0, 16.2, 20.45], // the foot lands
    [36.91, -10.92, -2.3, 7.02], // mid stance
    [60.72, -14.77, -6.77, -17.1], // furthest back
    [73.29, -21.82, 6.46, -29.62], // the toes leave
    [90.58, -3.16, 19.31, 13.83], // furthest forward
  ],
  WALK_KNEE = [
    [0, 0, -3.07, 1.41],
    [11.26, 6.61, -2.1, 31.36], // it gives as the weight comes on
    [36.94, 4.54, 1.12, -2.59], // and is all but straight again
    [55.84, -16.35, 6.42, -5.49],
    [73.29, -21.82, 39.86, -12.28],
    [76.8, -7.49, 44.58, 21.66], // folded furthest
    [94.24, -5.55, -0.3, 16.9],
  ],
  WALK_ANKLE = [
    [0, 0, -0.7, 0],
    [7.21, 0, -6.43, 4.02], // the foot comes down flat
    [36.91, -10.92, 8.52, 1.04],
    [53.87, -14.37, 16.01, -2.4], // the shin furthest over the foot
    [72.67, -15.66, -8.59, -15.56], // the push from the toes
    [84.6, 0, 6.28, -2.86], // the toes held up to clear the ground
  ],
  /** Per cent of the stride a walker's foot is down, and by speed (the same table: foot off). */
  WALK_STANCE = [73.29, -21.82];
/**
 * Running. How far each joint bends is measured (Fukuchi, Fukuchi and Duarte 2017, PeerJ 5, e3298, table 4: 28 runners at 2.5,
 * 3.5 and 4.5 m/s): the knee folds 94, 109 and 119 degrees and the ankle goes from 26 up to 17, 21 and 23 down. A jogger's toes leave
 * at 39 % of the stride (Novacheck 1998, Gait and Posture 7, 77). When in the stride each turning point falls, and the bearing
 * knee's bend, are estimates. The rows are as above, the thigh read from the upright.
 */
const RUN_FROM = 1; // dimensionless: 2.9 m/s, the speed the running rows begin at
const RUN_THIGH = [
    [0, 0, 25, 5],
    [16, -4, 13, 0],
    [42, -11, -23, -6],
    [70, -4, 34, 28],
    [88, 0, 34, 14],
  ],
  RUN_KNEE = [
    [0, 0, 14, 5],
    [16, -5, 44, 3],
    [39, -11, 16, 2],
    [68, -6, 100, 38],
    [94, 0, 17, 8],
  ],
  RUN_ANKLE = [
    [0, 0, 3, -4],
    [20, -5, 26.5, 0],
    [43, -12, -18.3, -9.6],
    [68, -4, -2, -4],
    [90, 0, 5, 0],
  ],
  RUN_STANCE = [39, -15];
const PELVIS_TILT = 6.5, // degrees the pelvis tips forward in a walk beyond a stand: the thigh's own angle is the hip's less this
  KNEE_ZERO = 3, // degrees the measured knees read bent backwards at foot strike, which is the markers' fault
  STRAIGHTEST = 5; // degrees a walker's knee is bent at the least: an estimate

const RAD = Math.PI / 180,
  at = (row, i, speed) => row[i] + row[i + 1] * speed;
/** A curve through turning points, round the stride, with no overshoot between them (Fritsch and Carlson 1980). */
function curveThrough(rows, speed) {
  const n = rows.length,
    t = rows.map(row => at(row, 0, speed) / 100),
    y = rows.map(row => at(row, 2, speed)),
    gap = i => (i + 1 < n ? t[i + 1] : t[0] + 1) - t[i],
    rise = i => (y[(i + 1) % n] - y[i]) / gap(i),
    slope = rows.map((_, i) => {
      const before = rise((i + n - 1) % n),
        after = rise(i);
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    });
  return u => {
    let i = n - 1;
    while (i > 0 && u < t[i]) i--;
    const span = gap(i),
      s = (u - t[i]) / span,
      s2 = s * s,
      s3 = s2 * s,
      j = (i + 1) % n;
    return y[i] * (2 * s3 - 3 * s2 + 1) + y[j] * (3 * s2 - 2 * s3) + span * (slope[i] * (s3 - 2 * s2 + s) + slope[j] * (s3 - s2));
  };
}
/**
 * The measured stride at a dimensionless speed: how long a foot is down, as a share of it, and the thigh's angle forward of the
 * upright, the knee's bend and the ankle's (toes up is more) at u, all in degrees.
 *
 * @param {number} speed - Dimensionless (gaitSpeed).
 * @param {boolean} [running]
 * @returns {object} `stance` and the curves of the angles.
 */
export function measuredGait(speed, running = false) {
  const beyond = running ? Math.max(0, speed - RUN_FROM) : speed,
    hip = curveThrough(running ? RUN_THIGH : WALK_HIP, beyond),
    bend = curveThrough(running ? RUN_KNEE : WALK_KNEE, beyond);
  return {
    stance: at(running ? RUN_STANCE : WALK_STANCE, 0, beyond) / 100,
    thigh: running ? hip : u => hip(u) - PELVIS_TILT,
    knee: running ? bend : u => Math.max(STRAIGHTEST, bend(u) + KNEE_ZERO),
    ankle: curveThrough(running ? RUN_ANKLE : WALK_ANKLE, beyond),
  };
}

const POINTS = 33, // of each curve, in a stance or a swing
  WALKS = [0.1, 0.25, 0.4, 0.55, 0.72], // the dimensionless speeds the tables are made for
  RUNS = [1, 1.4, 1.9],
  KNEE = 0, // the curves of one speed: the bearing knee's bend and the sole's pitch (radians, toes down is more) over a stance,
  STOOD = 1,
  SOLE = 2, // and over a swing the sole's pitch, the share of the way forward the foot has come, and its height (figure units)
  WAY = 3,
  AIR = 4,
  HIPS = 5, // the hips' height over a step, from one landing to the next, against a stander's
  FOLDS = 6, // and the knee's bend over a swing
  TOES = 7, // how far the toes have come up over their tips over a stance (radians), the ball already off the ground
  CURVES = 8,
  FLAT = 5 * RAD, // a sole measured this little off the ground lies on it: the foot itself bends, which a figure's does not
  HEEL_DOWN = 0.14, // the share of a stance by which the forefoot is down
  TOE_ROLL = 0.25, // the last share of its time on the ground in which a foot turns over the tips of its toes,
  TOES_UP = 42 * RAD, // and how far they have come up as they leave it
  RUN_ROLL = 0.03, // the share of a stride a runner's toes, pressing on nothing any more, are still counted as down when measured
  RETRACTS = 0.7, // the share of its swing from which a foot slows down for its landing,
  LANDS_AT = 0.55, // and how fast it still goes forward over the ground then, of the body's speed (Winter 1992: 0.87 m/s at 1.4)
  TOES_DOWN = 0.35, // the share of its swing in which a foot's toes come level with it again
  CLEARS = 0.013; // metres the toes clear the ground by at the least (Winter 1992, Physical Therapy 72, 45)

// How the measured walk is fitted to a figure's stiffer body.
const BEHIND = 0.4, // the share of its weight in how high the hips ride that the leg left behind has, as a walker's next foot lands
  SHORT = 0.08, // figure units the measured angles leave a walker's stride short of the way gone,
  AHEAD = 0.055; // and the share of the stance given to its front for it
const FLIGHT = 0.62; // how far the hips rise in a runner's flight, for its share of the stride squared: a stride of some 0.7 s, by gravity

/** The tables of one speed, worked out from the measured angles by the leg's own lengths: where they carry the foot. */
function tabulate(rig, speed, running) {
  const gait = measuredGait(speed, running),
    stance = gait.stance - (running ? RUN_ROLL : 0),
    tips = rig.toes > 0 ? s => TOES_UP * sstep(1 - TOE_ROLL, 1, s) : () => 0,
    curves = Array.from({ length: CURVES }, () => new Float32Array(POINTS)),
    ankle = [0, 0],
    sole = u => (gait.knee(u) - gait.thigh(u) - gait.ankle(u)) * RAD,
    bearing = s => {
      const pitch = sole(s * stance);
      return pitch < 0 ? pitch * sstep(HEEL_DOWN, 0, s) : Math.max(0, pitch - FLAT * sstep(0.95, 0.6, s)) * sstep(HEEL_DOWN, 0.5, s);
    },
    // where the ankle is from the hip: forward, and below it
    out = u => rig.thigh * Math.sin(gait.thigh(u) * RAD) + rig.shin * Math.sin((gait.thigh(u) - gait.knee(u)) * RAD),
    below = u => rig.thigh * Math.cos(gait.thigh(u) * RAD) + rig.shin * Math.cos((gait.thigh(u) - gait.knee(u)) * RAD),
    raised = (pitch, toes = 0) => (ankleOffset(ankle, rig, pitch, 0, toes), ankle[1]),
    flatAt = (u, pitch, toes = 0) => (ankleOffset(ankle, rig, pitch, 0, toes), out(u) - ankle[0]),
    stood = u => below(u) + raised(bearing(u / stance), tips(u / stance)),
    ahead = running ? 0 : AHEAD,
    // the hips over one step: a walker's come down onto the leg that lands, whose knee is all but straight, the one behind
    // lifting its heel for it; a runner's rise and fall in flight
    hips = p => {
      if (!running)
        return lerp(lerp(landed(p), stood(p < 0.25 ? p + 0.5 : p), BEHIND), stood(p), sstep(0.05, 0.2, p) * sstep(0.5, 0.28, p));
      if (p < stance) return stood(p);
      const f = (p - stance) / (0.5 - stance);
      return lerp(stood(stance), stood(0), f) + rig.hipHeight * FLIGHT * (0.5 - stance) ** 2 * 4 * f * (1 - f);
    },
    leg = knee => Math.sqrt(rig.thigh ** 2 + rig.shin ** 2 + 2 * rig.thigh * rig.shin * Math.cos(knee * RAD)),
    landed = p => {
      const u = p < 0.25 ? p : 0;
      return raised(bearing(u / stance)) + Math.sqrt(leg(gait.knee(u)) ** 2 - (out(u) + shift) ** 2);
    },
    lands = flatAt(0, bearing(0)),
    leaves = flatAt(stance, bearing(1), tips(1)),
    // the toes come down again as the foot goes forward
    trails = s => tips(1) * sstep(TOES_DOWN, 0, s),
    shift = ahead * (lands - leaves),
    height = u => hips(u % 0.5) - below(u) - raised(swinging((u - stance) / (1 - stance)), trails((u - stance) / (1 - stance))),
    swinging = s => lerp(lerp(bearing(1), sole(stance + s * (1 - stance)), sstep(0, 0.12, s)), bearing(0), sstep(0.88, 1, s)),
    liftAir = height(stance),
    landAir = height(LANDING);
  for (let i = 0; i < POINTS; i++) {
    const swung = i / (POINTS - 1),
      u = stance + swung * (1 - stance) * LANDING,
      pitch = swinging(swung);
    curves[KNEE][i] = gait.knee(swung * stance) * RAD;
    curves[FOLDS][i] = gait.knee(u) * RAD;
    curves[STOOD][i] = bearing(swung);
    curves[SOLE][i] = pitch;
    curves[TOES][i] = tips(swung);
    curves[WAY][i] = (flatAt(u, pitch, trails(swung)) - leaves) / (lands - leaves);
    curves[AIR][i] = Math.max(height(u) - lerp(liftAir, landAir, swung), CLEARS * Math.sqrt(Math.sin(Math.PI * swung)));
    curves[HIPS][i] = hips(swung * 0.49999) - rig.hipHeight;
  }
  // a foot comes down slowing over the ground, so it already goes back under the body as it lands
  const from = Math.round(RETRACTS * (POINTS - 1)),
    long = 1 - from / (POINTS - 1),
    begins = curves[WAY][from],
    goes = (begins - curves[WAY][from - 1]) * (POINTS - 1) * long,
    ends = ((-1 + LANDS_AT) * long * (1 - stance)) / stance;
  for (let i = from; i < POINTS; i++) {
    const t = (i - from) / (POINTS - 1 - from),
      t2 = t * t,
      t3 = t2 * t;
    curves[WAY][i] = begins * (2 * t3 - 3 * t2 + 1) + goes * (t3 - 2 * t2 + t) + (3 * t2 - 2 * t3) + ends * (t3 - t2);
  }
  curves[WAY][0] = curves[AIR][0] = curves[AIR][POINTS - 1] = 0;
  curves[WAY][POINTS - 1] = 1;
  return { curves, stance, landing: lands / (lands - leaves) + ahead, stride: (lands - leaves + (running ? 0 : SHORT)) / stance };
}
/**
 * The measured stride as a figure's own legs make it, for any speed. `set(speed, run)` picks the speed (dimensionless,
 * gaitSpeed) and how far the walk has become a run; what is asked after it is of that stride: `stance`, the share of it a foot
 * bears; `landing`, the share of the foot's way under the hips that lies ahead of them; `stride`, its length; and the curves, each at a share s of
 * the stance or of the swing. Tables are made once for the rig, and nothing is allocated after.
 * @param {{thigh: number, shin: number, hipHeight: number, ankleHeight: number, ballOffset: number, heelOffset: number,
 *   toes?: number}} rig - A leg's lengths; `toes`: from the ball to the tips of toes that bend (without it the whole sole rolls
 *   about `ballOffset`).
 */
export function createHumanStride(rig) {
  const walks = WALKS.map(speed => tabulate(rig, speed, false)),
    runs = RUNS.map(speed => tabulate(rig, speed, true));
  let walk0 = walks[0],
    walk1 = walks[0],
    walkK = 0,
    run0 = runs[0],
    run1 = runs[0],
    runK = 0,
    running = 0;
  function between(speeds, speed) {
    let i = 0;
    while (i < speeds.length - 2 && speed > speeds[i + 1]) i++;
    return i + clamp((speed - speeds[i]) / (speeds[i + 1] - speeds[i]), 0, 1);
  }
  const own = (table, curve, i, k) => {
    const points = table.curves[curve];
    return points[i] + (points[i + 1] - points[i]) * k;
  };
  function read(curve, s) {
    const x = clamp(s, 0, 1) * (POINTS - 1),
      i = Math.min(POINTS - 2, Math.floor(x)),
      k = x - i,
      walked = running < 1 ? lerp(own(walk0, curve, i, k), own(walk1, curve, i, k), walkK) : 0;
    return running > 0 ? lerp(walked, lerp(own(run0, curve, i, k), own(run1, curve, i, k), runK), running) : walked;
  }
  const human = {
    stance: 0.6,
    landing: 0.4,
    stride: 1.4,
    set(speed, run) {
      const walkAt = between(WALKS, speed),
        walkIndex = Math.min(WALKS.length - 2, Math.floor(walkAt)),
        runAt = between(RUNS, speed),
        runIndex = Math.min(RUNS.length - 2, Math.floor(runAt));
      walk0 = walks[walkIndex];
      walk1 = walks[walkIndex + 1];
      walkK = walkAt - walkIndex;
      run0 = runs[runIndex];
      run1 = runs[runIndex + 1];
      runK = runAt - runIndex;
      running = run;
      human.stance = lerp(lerp(walk0.stance, walk1.stance, walkK), lerp(run0.stance, run1.stance, runK), run);
      human.landing = lerp(lerp(walk0.landing, walk1.landing, walkK), lerp(run0.landing, run1.landing, runK), run);
      human.stride = lerp(lerp(walk0.stride, walk1.stride, walkK), lerp(run0.stride, run1.stride, runK), run);
      return human;
    },
    /** The bearing knee's bend, in radians. */
    knee: s => read(KNEE, s),
    /** And a swinging one's. */
    folds: s => read(FOLDS, s),
    /** A bearing sole's pitch, and a swinging one's: toes down is more. */
    stood: s => read(STOOD, s),
    sole: s => read(SOLE, s),
    /** How far the toes have come up over their tips, bearing and swinging. */
    tips: s => read(TOES, s),
    trails: s => read(TOES, 1) * sstep(TOES_DOWN, 0, s),
    /** The share of its way forward a swinging foot has come, and how high it then is, in figure units. */
    way: s => read(WAY, s),
    air: s => read(AIR, s),
    /**
     * The hips' height at a share of a step, against a stander's, in figure units; `reach`: how long the stride is against the
     * measured one (`stride`), for a shorter step lets a walker's hips down the less.
     */
    hips: (s, reach = 1) => {
      const high = read(HIPS, 0.5);
      return high - (high - read(HIPS, s)) * lerp(Math.min(1.6, reach * reach), 1, running);
    },
  };
  return human;
}
