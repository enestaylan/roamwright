// Scores how a film's people move, 0 to 100, beside the faults movement-check.cjs names: a fault tells what is broken, the score
// how near the whole is to what was measured of living people. It is the mean of these, each 0 to 1 over the bodies judged:
//   feet     a foot that stands keeps its place
//   smooth   hands and heads gather speed and lose it
//   stirs    a stander is never quite still
//   weight   and rests on one leg more than on the other
//   sides    the left side does something else than the right
//   company  and each something else than those near
//   head     the head turns and tilts
//   turns    and goes ahead of the body into a turn
//   walk     thighs and knees go as far as people's do
// The frames are movement-check.cjs's, with nothing of a page.
'use strict';

/**
 * What each measure is worth: nothing at `none` or beyond, everything at `all`. Metres, seconds, radians.
 * What was measured is named; a bound without a name is an estimate, set between the worst and the best of our own films.
 */
const MOVEMENT_RANGES = Object.freeze({
  feet: { none: 0.25, all: 0.03 }, // metres a second a standing foot goes, over the time it stands
  smooth: { none: 0.04, all: 0.002 }, // the share of frames in which a hand or a head is thrown (THROWN)
  stirs: { none: 0.3, all: 0.9 }, // the share of a stander's seconds in which the head or a hand goes at least 3 mm/s: the body over the
  // feet of people asked to stand still goes 6 to 9 (Prieto and others 1996, IEEE Transactions on Biomedical Engineering 43, 956)
  weight: { none: 0.002, all: 0.014 }, // metres the hips are off the middle of the feet, on the whole: see movement-stand.cjs
  sides: { none: 0.02, all: 0.07 }, // metres a limb is from the other side's mirror image, on the whole
  company: { none: 0.6, all: 0.1 }, // the share of the time two who stand together move alike (ALIKE)
  head: { none: 0.006, all: 0.035 }, // radians the head goes through in six seconds: 2 degrees, where the breath alone makes half a one
  turns: { none: 0.2, all: 0.65 }, // the share of a turn in which the head is ahead: it goes first, by a tenth to a quarter of a second,
  // when people turn (Grasso and others 1998, Neuroscience Letters 253, 115)
  walk: { none: 3, all: 1 }, // spreads the thigh's swing and the knee's fold are from the measured means (WALK), the further of the two
});
const THROWN = { hand: 70, head: 30 }, // metres a second squared: half a metre in a third of a second asks a hand for 26 (Flash and Hogan 1985)
  STIRS = 0.003, // metres a second
  ALIKE = { over: 1.5, from: 0.9, near: 8, goes: 0.01 }, // seconds, the likeness, metres between two, and metres a second they go at the least
  // Means and spreads at an easy pace (Moissenet and others 2019, Scientific Data 6, 111: some 40 and 57 degrees, each give or take
  // six); how much further the thigh goes for each metre a second more is an estimate. Then the paces it is held to, and metres walked first
  // Both are of level ground and of grown people: a stretch that climbs or falls more than `level` of its length is not judged by
  // them, and a pace counts as that at which a leg `leg` metres long, hip to ankle, walks alike (by the root of its length: Alexander 1989).
  WALK = { thigh: [0.7, 0.1], knee: [1, 0.1], easy: 1.2, faster: 0.3, paces: [1, 1.9], far: 3, level: 0.03, leg: 0.8 },
  HEAD_OVER = 6, // seconds a head is watched for
  TURNS = 0.5, // radians a second from which a body turns,
  TURNED = 0.4, // and radians it has gone round one way before that is a turn: a runner's chest swings to and fro by less with each step
  AHEAD = -0.01, // radians the head is ahead of the chest in a turn, at the least
  ENOUGH = 3, // seconds of a body from which a measure of it counts, and
  MOST = 20, // seconds from which more of one counts no further
  AFTER_CUT = 0.3,
  TALL = 90; // pixels on the screen from which a body is judged

/** The score a film has to have, and each of its measures. */
const SCORE_FLOORS = Object.freeze({ film: 70, measure: 35 });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const size = a => Math.hypot(a[0], a[1], a[2]);
const level = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (size(a) * size(b) || 1))));
const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const turnFrom = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const NEEDED = [
  'armL',
  'armR',
  'legL',
  'legR',
  'shinL',
  'shinR',
  'footL',
  'footR',
  'toesL',
  'toesR',
  'handL',
  'handR',
  'head',
  'chest',
  'gaze',
];
const MOVED = ['head', 'handL', 'handR'];

/**
 * Scores the movement of the bodies in view, from frame to frame.
 * @param {{ ranges?: object, floors?: Partial<typeof SCORE_FLOORS> }} [options] Overrides of `MOVEMENT_RANGES` and `SCORE_FLOORS`.
 * @returns {{ frame: (frame: object) => void, faults: () => object[], score: () => ({ film: number, measures: Object<string,
 *   { score: number, value: number, body: string, worst: number, seconds: number }> } | null) }} `score` gives the film's 0 to 100 and each
 *   measure's with its mean, and the body furthest from life in it; null where nobody was seen long enough. `faults` gives a LIFELESS
 *   fault for a film or a measure under its floor.
 */
function createMovementScore({ ranges, floors } = {}) {
  const range = { ...MOVEMENT_RANGES, ...ranges },
    floor = { ...SCORE_FLOORS, ...floors },
    sums = new Map(), // of each measure and body: the seconds, and the value over them
    pairs = new Map(),
    jerks = new Map(); // of each body the hardest throw of a hand or the head: how far over THROWN, when and which
  let tracks = new Map(),
    lastCut = -Infinity;

  function add(measure, body, value, dt) {
    const key = `${measure} ${body}`,
      sum = sums.get(key) ?? { measure, body, value: 0, seconds: 0 };
    sum.value += value * dt;
    sum.seconds += dt;
    sums.set(key, sum);
  }

  // A foot goes by the lesser of what its toe and its ankle do, and one that goes faster than its body is being swung.
  function feet(id, now, last, ground, dt) {
    const body = level(now.root, last.root) / dt;
    for (const side of ['L', 'R']) {
      const [toe, heel] = ['toes' + side, 'foot' + side];
      if (now[toe][1] - ground[toe] > 0.025 && now[heel][1] - ground[heel] > 0.1) continue;
      const goes = Math.min(level(now[toe], last[toe]), level(now[heel], last[heel])) / dt;
      if (goes < Math.max(1.1 * body, 0.6)) add('feet', id, goes, dt);
    }
  }

  function smooth(track, body, t, dt) {
    const now = body.joints;
    let thrown = 0;
    const speeds = MOVED.map(name => sub(sub(now[name], now.root), sub(track.last[name], track.last.root)).map(v => v / dt));
    if (track.speeds)
      speeds.forEach((speed, i) => {
        const over = size(sub(speed, track.speeds[i])) / dt / (i ? THROWN.hand : THROWN.head);
        if (over > 1) thrown = 1;
        if (over > (jerks.get(body.id)?.over ?? 1)) jerks.set(body.id, { over, t, joint: MOVED[i] });
      });
    track.speeds = speeds;
    if (!body.fights) add('smooth', body.id, thrown, dt);
  }

  function stands(track, id, now, dt) {
    const goes = track.speeds.map(size),
      apart = sub(now.footR, now.footL),
      wide = Math.hypot(apart[0], apart[2]) || 1,
      off = sub(middle(now.legL, now.legR), middle(now.footL, now.footR));
    add('stirs', id, Math.max(...goes) > STIRS ? 1 : 0, dt);
    add('weight', id, Math.abs(off[0] * apart[0] + off[2] * apart[2]) / wide, dt);
    add('sides', id, mirrored(now), dt);
    // the head's way through the last seconds, at its widest from where it was
    const way = sub(now.gaze, now.head),
      gaze = (track.gaze ??= { way, wide: 0, seconds: 0 });
    gaze.wide = Math.max(gaze.wide, between(way, gaze.way));
    gaze.seconds += dt;
    if (gaze.seconds >= HEAD_OVER) {
      add('head', id, gaze.wide, gaze.seconds);
      track.gaze = null;
    }
  }

  function turns(track, { id, unmirrored }, now, dt) {
    const across = unmirrored ? sub(now.armR, now.armL) : sub(now.armL, now.armR),
      way = sub(now.gaze, now.head),
      chest = Math.atan2(-across[2], across[0]),
      head = Math.atan2(way[0], way[2]),
      speed = track.chest === undefined ? 0 : turnFrom(track.chest, chest) / dt;
    track.turn = (track.turn ?? 0) + (speed - (track.turn ?? 0)) * Math.min(1, dt * 8); // the chest of a walker swings with each step
    track.chest = chest;
    const hand = Math.sign(track.turn);
    if (Math.abs(track.turn) <= TURNS || hand !== track.round?.way) track.round = null;
    if (Math.abs(track.turn) <= TURNS) return;
    const round = (track.round ??= { way: hand, gone: 0, led: 0, seconds: 0 });
    round.gone += speed * dt * hand;
    round.seconds += dt;
    if (turnFrom(chest, head) * hand > AHEAD) round.led += dt;
    if (round.gone < TURNED) return;
    add('turns', id, round.led / round.seconds, round.seconds);
    round.led = round.seconds = 0;
  }

  function walks(track, id, now, dt) {
    const step = level(now.root, track.last.root),
      alike = Math.sqrt(WALK.leg / (size(sub(now.shinL, now.legL)) + size(sub(now.footL, now.shinL)))),
      pace = (step / dt) * alike;
    if (pace < WALK.paces[0] || pace > WALK.paces[1]) {
      track.walk = null;
      return;
    }
    const way = [(now.root[0] - track.last.root[0]) / step, 0, (now.root[2] - track.last.root[2]) / step],
      walk = (track.walk ??= { from: now.root[1], far: 0, seconds: 0, low: [9, 9], high: [-9, -9], knee: [0, 0] });
    walk.far += step;
    walk.seconds += dt;
    ['L', 'R'].forEach((side, i) => {
      const thigh = sub(now['shin' + side], now['leg' + side]),
        swing = Math.atan2(dot(thigh, way), -thigh[1]);
      walk.low[i] = Math.min(walk.low[i], swing);
      walk.high[i] = Math.max(walk.high[i], swing);
      walk.knee[i] = Math.max(walk.knee[i], between(thigh, sub(now['foot' + side], now['shin' + side])));
    });
    if (walk.far < WALK.far) return;
    track.walk = null;
    if (Math.abs(now.root[1] - walk.from) > WALK.level * walk.far) return;
    const off = ([mean, spread], a, b) => Math.abs((a + b) / 2 - mean) / spread,
      thigh = [WALK.thigh[0] + WALK.faster * ((walk.far / walk.seconds) * alike - WALK.easy), WALK.thigh[1]];
    add(
      'walk',
      id,
      Math.max(off(thigh, walk.high[0] - walk.low[0], walk.high[1] - walk.low[1]), off(WALK.knee, walk.knee[0], walk.knee[1])),
      walk.seconds,
    );
  }

  // How alike two who stand together move: their heads' and hands' speeds, each as its own body has it.
  function company(standing, dt) {
    const keeps = Math.exp(-dt / ALIKE.over);
    for (let i = 0; i < standing.length; i++)
      for (let j = i + 1; j < standing.length; j++) {
        const one = standing[i],
          other = standing[j];
        if (level(one.root, other.root) > ALIKE.near) continue;
        const key = [one.id, other.id].sort().join(' and '),
          pair = pairs.get(key) ?? { ab: 0, aa: 0, bb: 0, whole: 0 };
        pairs.set(key, pair);
        let ab = 0,
          aa = 0,
          bb = 0;
        one.goes.forEach((v, k) => {
          ab += v * other.goes[k];
          aa += v * v;
          bb += other.goes[k] ** 2;
        });
        pair.ab = pair.ab * keeps + ab * dt;
        pair.aa = pair.aa * keeps + aa * dt;
        pair.bb = pair.bb * keeps + bb * dt;
        pair.whole = pair.whole * keeps + dt;
        if (Math.sqrt(Math.min(pair.aa, pair.bb) / pair.whole) < ALIKE.goes) continue;
        add('company', key, pair.ab / (Math.sqrt(pair.aa * pair.bb) || 1) > ALIKE.from ? 1 : 0, dt);
      }
  }

  function frame({ t, dt, cut, bodies }) {
    if (cut) {
      lastCut = t;
      tracks = new Map();
      pairs.clear();
    }
    const next = new Map(),
      standing = [];
    for (const body of bodies) {
      const now = body.joints;
      if (!body.living || !body.upright || !body.loose || body.tall < TALL || NEEDED.some(name => !now[name])) continue;
      const track = tracks.get(body.id) ?? {};
      next.set(body.id, track);
      if (track.last && t - lastCut > AFTER_CUT && level(now.root, track.last.root) < 0.35) {
        const pace = level(now.root, track.last.root) / dt;
        feet(body.id, now, track.last, body.ground, dt);
        smooth(track, body, t, dt);
        if (!body.still && !body.fights && !body.onGuard) turns(track, body, now, dt); // eyes that stay on the foe go ahead of no turn
        if (pace < 0.2 && !body.fights) {
          if (!body.still) {
            stands(track, body.id, now, dt);
            standing.push({ id: body.id, root: now.root, goes: ownWay(now, track.speeds) });
          }
          track.walk = null;
        } else {
          track.gaze = null;
          if (body.lame || body.onGuard)
            track.walk = null; // who limps, or goes at a foe with bent knees, is not held to a sound walk at ease
          else walks(track, body.id, now, dt);
        }
      }
      track.last = now;
    }
    tracks = next;
    company(standing, dt);
  }

  function score() {
    const measures = {};
    for (const { measure, body, value, seconds } of sums.values()) {
      if (seconds < (measure === 'turns' ? ENOUGH / 3 : ENOUGH)) continue;
      const { none, all } = range[measure],
        mean = value / seconds,
        worth = 100 * Math.max(0, Math.min(1, (mean - none) / (all - none))),
        counts = Math.min(seconds, MOST),
        so = (measures[measure] ??= { score: 0, value: 0, body, worst: Infinity, seconds: 0 });
      so.score += worth * counts;
      so.value += mean * counts;
      so.seconds += counts;
      if (worth < so.worst) Object.assign(so, { worst: worth, body });
    }
    const list = Object.values(measures);
    if (!list.length) return null;
    for (const so of list) {
      so.score = Math.round(so.score / so.seconds);
      so.value = +(so.value / so.seconds).toFixed(4);
      so.worst = Math.round(so.worst);
      so.seconds = +so.seconds.toFixed(1);
    }
    return { film: Math.round(list.reduce((sum, so) => sum + so.score, 0) / list.length), measures };
  }

  function faults() {
    const found = score();
    if (!found) return [];
    const low = Object.entries(found.measures).filter(([, so]) => so.score < floor.measure);
    if (found.film >= floor.film && !low.length) return [];
    const told = (
      low.length
        ? low
        : Object.entries(found.measures)
            .sort((a, b) => a[1].score - b[1].score)
            .slice(0, 2)
    )
      .map(([name, so]) => {
        const jerk = name === 'smooth' && jerks.get(so.body);
        return `${name} ${so.score} (worst ${so.body}${jerk ? `: ${jerk.joint} is thrown at ${jerk.t.toFixed(1)} s` : ''})`;
      })
      .join(', ');
    return [{ kind: 'LIFELESS', body: 'its people', t: 0, measure: `the movement scores ${found.film} of 100: ${told}` }];
  }

  return { frame, faults, score };
}

/** How far a body's limbs are, taken together, from where the other side's would be in a mirror between the shoulders. */
function mirrored(joints) {
  const across = sub(joints.armR, joints.armL),
    wide = Math.hypot(across[0], across[2]) || 1,
    n = [across[0] / wide, 0, across[2] / wide],
    centre = middle(joints.armL, joints.armR);
  let far = 0;
  for (const name of ['hand', 'shin', 'foot']) {
    const right = joints[name + 'R'],
      off = 2 * dot(sub(right, centre), n);
    far = Math.max(far, size(sub(joints[name + 'L'], [right[0] - off * n[0], right[1], right[2] - off * n[2]])));
  }
  return far;
}

/** Speeds in the world as the body itself has them: across, up and forward. */
function ownWay(joints, speeds) {
  const across = sub(joints.armR, joints.armL),
    wide = Math.hypot(across[0], across[2]) || 1,
    x = across[0] / wide,
    z = across[2] / wide;
  return speeds.flatMap(v => [v[0] * x + v[2] * z, v[1], v[2] * x - v[0] * z]);
}

/** A score in a line: the film's, then each measure's. */
const scoreLine = ({ film, measures }) =>
  `movement ${film} of 100 (${Object.entries(measures)
    .map(([name, so]) => `${name} ${so.score}`)
    .join(', ')})`;

module.exports = { MOVEMENT_RANGES, SCORE_FLOORS, createMovementScore, scoreLine };
