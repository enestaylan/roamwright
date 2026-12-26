/**
 * A herd at graze, at any number (`layHerd`): it moves on over its pasture together, a step or two at a time with the head down, all
 * facing much the same way, yet no two at one moment; now and then one lifts its head, and those about it one after another; for a while
 * it stands and some lie down; the young keep to their mothers' sides. Each beast is a crowd member on a timed round
 * (motion/crowds/crowd-routine.js), drawn by the crowd's herds (rendering/animals/crowd-herd.js). Arithmetic only, worker-safe.
 *
 * ```js
 * const cattle = grazeHerd(mulberry32(7), { count: 12, x: 0, z: 0, radius: 20 });
 * cattle.length; // the grown and their young, for `addCrowd` with the kind 'herd'
 * ```
 *
 * @level place
 * @need a herd at graze
 * @module
 */

import { TAU, clamp } from '../../math/numbers/scalar.js';
import { restLying } from './crowd-herd.js';
import { walkRound } from '../crowds/crowd-routine.js';
import { layHerd, spineGap, spineOf } from './herd-layout.js';

/** How a grazing herd stands and moves when a caller gives nothing else (metres, seconds). */
export const HERD_GRAZE_DEFAULTS = Object.freeze({
  body: Object.freeze([1.1, 0.4]),
  youngBody: Object.freeze([0.65, 0.54]), // twice as broad as it is, for she turns about beside it
  room: Object.freeze([2, 5]), // from flank to flank: room to turn about beside another
  lane: Object.freeze([3, 11]),
  band: Object.freeze([3, 9]),
  open: 0.35,
  glade: 24,
  turn: 0.45,
  youngTurn: 0.4,
  young: 0,
  leads: 0.1,
});

const STEPS = 20, // times the herd moves on before it is back where it began: a wide slow turn about its pasture
  STEP = [0.8, 1.5], // metres it goes on each time, on a round of
  ROAM = 3.7, // so many metres about its middle
  PACE = 0.85, // metres a second as it does
  CREEPS = 0.42, // and with its nose in the grass
  STAY = [9, 24], // seconds at each patch,
  STAND = 5, // the fewest,
  LONG = [38, 60], // and where it rests,
  RESTS = 2, // which is so many times in a round
  STANDING = 0.12, // of the beasts, how many do not graze at a patch
  RESTING = 0.55, // and at a rest
  NOSING = 0.75, // of the steps from grass to grass, how many are gone with the nose down
  LYING = 0.6, // of those at a rest who do not graze, how many lie down
  WAVE = 7, // metres a second at which the herd's going on passes through it
  LATE = 6, // seconds more any one may dawdle
  BEHIND = [5.5, 2.8, 0.7], // one so near behind another as it goes on, and so little to its side, waits till that has gone, so many seconds longer
  NEAR = 8, // metres beyond which two never meet
  SPARE = 0.12, // metres kept between a young one and whoever is by it
  ALARMS = 9, // times in a round that one lifts its head
  SPREADS = 26, // metres about as far as others take it up,
  TAKEN = 6, // and metres a second at which it passes from one to the next
  LOOK = [2.6, 6.5]; // seconds a head stays up

const drawn = ([least, most], share) => least + (most - least) * share;

/**
 * Lays out a herd at graze.
 * @param {() => number} random A repeatable stream in [0, 1).
 * @param {object} options What `layHerd` takes, with the defaults of `HERD_GRAZE_DEFAULTS`, and:
 * @param {number} options.count Grown beasts.
 * @param {number} options.x The pasture's middle, metres.
 * @param {number} options.z
 * @param {number} [options.radius] How far from it they stand; as far as they need when not given.
 * @param {number} [options.aspect] How deep the pasture is (along z) against its width.
 * @param {number} [options.size] A grown beast's size against its build's, and `spread`, how much larger one may be.
 * @param {number} [options.spread]
 * @param {number} [options.roam] Metres its round takes each of them from its place and back: less inside a fence.
 * @param {number} [options.youngSize] The size of the young against the grown.
 * @returns {object[]} Crowd members, the grown first, then the young; each young one's `mother` is her place in the list.
 */
export function grazeHerd(random, options) {
  const wants = { ...HERD_GRAZE_DEFAULTS, aspect: 1, size: 1, spread: 0, youngSize: 0.6, roam: ROAM, ...options },
    { x, z, aspect } = wants,
    radius = wants.radius ?? 4.6 * Math.sqrt(wants.count) + 2,
    way = random() * TAU, // the way they face as the round begins
    grown = wants.size + wants.spread / 2,
    herd = layHerd({
      heading: () => way,
      draw(next, out) {
        const a = next() * TAU,
          r = radius * Math.sqrt(next());
        out.x = x + Math.sin(a) * r;
        out.z = z + Math.cos(a) * r * aspect;
      },
      ...wants,
      random,
      body: wants.body.map(v => v * grown),
      youngBody: wants.youngBody.map(v => v * grown),
    }),
    // the round: a wide turn, each step a little off it, closed at the end
    turning = random() < 0.5 ? -1 : 1,
    steps = Array.from({ length: STEPS }, (_, k) => {
      const a = way + turning * ((k / STEPS) * TAU + 0.5 * (random() - 0.5)),
        far = (drawn(STEP, random()) * wants.roam) / ROAM;
      return [Math.sin(a) * far, Math.cos(a) * far, a];
    }),
    offX = steps.reduce((sum, s) => sum + s[0], 0) / STEPS,
    offZ = steps.reduce((sum, s) => sum + s[1], 0) / STEPS,
    first = Math.floor(random() * STEPS),
    stays = steps.map((_, k) => ((k + first) % Math.floor(STEPS / RESTS) === 0 ? drawn(LONG, random()) : drawn(STAY, random()))),
    alarms = Array.from({ length: ALARMS }, () => {
      const by = Math.floor(random() * herd.grown);
      return [random(), herd.x[by], herd.z[by]];
    });
  let startX = 0,
    startZ = 0;
  // each round is laid about its own middle, so that the herd stays where it was laid out
  for (let k = 0, px = 0, pz = 0; k < STEPS; k++) {
    startX -= px / STEPS;
    startZ -= pz / STEPS;
    px += steps[k][0] - offX;
    pz += steps[k][1] - offZ;
  }
  const goes = setOffs(herd, steps, random),
    begun = random(),
    walk = steps.map(([dx, dz]) => Math.hypot(dx - offX, dz - offZ) / PACE),
    // nobody is called on before it has stood a while
    least = steps.map((_, k) => {
      let soonest = Infinity;
      for (let i = 0; i < herd.grown; i++) soonest = Math.min(soonest, goes[((k + 1) % STEPS) * herd.grown + i] - goes[k * herd.grown + i]);
      return Math.max(stays[k], STAND - soonest);
    }),
    // where each beast stands at each patch: it came there by the step before, and faces on much as it came; a young one goes round its
    // mother as she turns, at the side `flip` leaves it
    standing =
      i =>
      (flip = 1) => {
        const young = herd.mother[i] >= 0,
          by = young ? herd.mother[i] : i,
          side = young ? flip * herd.side[i] : 0,
          back = young ? herd.back[i] : 0;
        let px = herd.x[by] + startX,
          pz = herd.z[by] + startZ;
        return steps.map(([dx, dz], k) => {
          const came = steps[(k + STEPS - 1) % STEPS][2],
            sin = Math.sin(came),
            cos = Math.cos(came),
            spot = {
              x: px + cos * side - sin * back,
              z: pz - sin * side - cos * back,
              w: 0,
              yaw: came + herd.turn[i] + (young ? herd.turn[by] : 0.35 * (random() - 0.5)),
            };
          px += dx - offX;
          pz += dz - offZ;
          return spot;
        });
      },
    rounds = [],
    beasts = [],
    bodies = [wants.body, wants.youngBody].map(b => b.map(v => v * grown)),
    ways = steps.map(([dx, dz]) => Math.atan2(dx - offX, dz - offZ)),
    // the ground between a young one and another at a patch, as they stand or as they turn to go on
    ground = (a, yawA, b, yawB, [half, wide]) => spineGap(b.x - a.x, b.z - a.z, spineOf(yawA, bodies[1][0]), spineOf(yawB, half)) - wide,
    // whether a young one keeps clear of all the others at every patch
    clear = stops =>
      rounds.every(({ stops: other, young }) => {
        if (Math.hypot(stops[0].x - other[0].x, stops[0].z - other[0].z) > NEAR) return true;
        const body = young ? [bodies[1][0], bodies[1][1] / 2] : bodies[0];
        return stops.every((a, k) => {
          const neighbour = other[k],
            on = ways[k];
          return (
            Math.min(
              ground(a, a.yaw, neighbour, neighbour.yaw, body),
              ground(a, on, neighbour, neighbour.yaw, body),
              ground(a, a.yaw, neighbour, on, body),
            ) >
            bodies[1][1] / 2 + SPARE
          );
        });
      });
  for (let i = 0; i < herd.count; i++) {
    const mother = herd.mother[i],
      young = mother >= 0,
      stand = standing(i);
    let stops = stand();
    // a young one that has no room at one side of its mother goes at the other; where there is none there either, she has none
    if (young && !clear(stops) && !clear((stops = stand(-1)))) continue;
    rounds.push({ stops, young });
    // it leaves each patch when its turn comes, and is at the next until then
    const late = k => goes[(k % STEPS) * herd.grown + (young ? mother : i)] + (young ? 0.3 : 0);
    for (let k = 0; k < STEPS; k++) {
      const next = stops[(k + 1) % STEPS],
        own = Math.hypot(next.x - stops[k].x, next.z - stops[k].z) / PACE;
      next.w = least[k] + walk[k] - own + late(k + 1) - late(k);
    }
    const beast = walkRound(stops, PACE, {
      size: young ? beasts[mother].s * wants.youngSize * (0.9 + 0.2 * random()) : wants.size + random() * wants.spread,
    });
    beast.late = late(0);
    beast.ph = begun * beast.T - beast.late;
    beast.band = herd.band[i];
    if (young) beast.mother = mother;
    beast.legs.forEach((leg, k) => {
      const rest = stays[k] >= LONG[0];
      leg.graze = random() >= (rest ? RESTING : STANDING);
      if (rest) restLying({ legs: [leg] }, LYING);
    });
    lookUp(beast, alarms, herd.x[i], herd.z[i], random);
    // between two patches it grazes at, it mostly goes on with its nose in the grass
    beast.legs.forEach((leg, k) => {
      const from = beast.legs[(k + beast.legs.length - 1) % beast.legs.length];
      leg.low = from.lowOn = !!leg.graze && !leg.rest && !!from.graze && !from.rest && random() < NOSING;
      if (!leg.low) return;
      // one foot after another, and the more time for it the less it stands after
      const halt = (beast.legs[k + 1]?.t0 ?? beast.T) - leg.t0 - leg.tw;
      leg.tw += clamp(leg.len / CREEPS - leg.tw, 0, Math.max(0, halt - STAND));
    });
    beasts.push(beast);
  }
  for (const beast of beasts) delete beast.late;
  return beasts;
}

// The seconds after the first at which each grown beast goes on from each patch: the going on passes through the herd from where it began,
// each dawdles as it likes, and who stands close behind another waits for that one to go.
function setOffs(herd, steps, random) {
  const n = herd.grown,
    goes = new Float32Array(steps.length * n),
    [near, beside, after] = BEHIND,
    close = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (__, j) => j).filter(j => j !== i && Math.hypot(herd.x[i] - herd.x[j], herd.z[i] - herd.z[j]) < near),
    ),
    order = Array.from({ length: n }, (_, i) => i),
    by = Math.floor(random() * n);
  steps.forEach(([dx, dz], k) => {
    const far = Math.hypot(dx, dz),
      sin = dx / far,
      cos = dz / far,
      on = i => herd.x[i] * sin + herd.z[i] * cos;
    order.sort((a, b) => on(b) - on(a) || a - b);
    for (const i of order) {
      let at = Math.hypot(herd.x[i] - herd.x[by], herd.z[i] - herd.z[by]) / WAVE + LATE * random() ** 1.5;
      for (const j of close[i])
        if (on(j) > on(i) && Math.abs((herd.x[j] - herd.x[i]) * cos - (herd.z[j] - herd.z[i]) * sin) < beside)
          at = Math.max(at, goes[k * n + j] + after);
      goes[k * n + i] = at;
    }
  });
  return goes;
}

// The halts at which a beast lifts its head for a while: those who do in its herd are taken up by some of the others about them, the
// nearer sooner.
function lookUp(beast, alarms, x, z, random) {
  for (const [share, ax, az] of alarms) {
    const far = Math.hypot(x - ax, z - az);
    if (random() > 0.95 * Math.exp(-far / SPREADS)) continue;
    // the herd's own clock at that moment, on this beast's round
    const at = (((share * beast.T + far / TAKEN + 0.6 * random() - beast.late) % beast.T) + beast.T) % beast.T,
      k = beast.legs.findLastIndex(leg => leg.t0 <= at),
      leg = beast.legs[k],
      into = at - leg.t0 - leg.tw,
      halt = (beast.legs[k + 1]?.t0 ?? beast.T) - leg.t0 - leg.tw,
      hold = clamp(drawn(LOOK, random()), 0, halt - into - 2);
    if (into > 1.5 && hold > 1.5 && leg.graze && !leg.rest) leg.look = [into, hold];
  }
}
