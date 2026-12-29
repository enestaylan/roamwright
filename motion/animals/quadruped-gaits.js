/**
 * Which feet of a four-legged body are down when, and what its body does over them, by its speed.
 *
 * A kind's `gaits` go from slow to fast, each `{ name, falls, keys }`. `falls`: when in a stride each foot lands (fore left, fore right, hind
 * left, hind right; 0 to 1). `keys`, in order of speed: `[speed, stride, duty, rise, lift, fold, flex]`, blended between one and the next:
 * - speed: against the leg's length, v / √(g h), so that a lapdog trots where a horse still walks; lengths are in leg lengths (the hip's height, h)
 * - stride: how far the body goes from one footfall to the next of the same foot
 * - duty: the share of a stride a foot is on the ground, `[fore, hind]`
 * - rise: how far each girdle goes up and down, `[fore, hind]`: above 0 it sinks on its loaded legs as on springs (a trot, a gallop); below 0 it
 *   is carried over them as over stilts, highest when a leg stands upright under it (a walk)
 * - lift: how high the feet are carried, `[fore, hind]`
 * - fold: how far the wrist folds and how far the hind foot does, `[fore, hind]`, radians
 * - flex: how far the back bends and stretches with the legs' reach, radians
 *
 * Neighbours' speeds overlap: a body changes up past the last speed of its gait and down under the first, never to and fro between two at one pace.
 * A change is made over a stride, foot by foot. In a gait with a leading foreleg (a canter, a gallop) a turn is led by the foreleg on its inside.
 *
 * @level matter
 * @module
 */
import { lerp, sstep, clamp } from '../../math/numbers/scalar.js';

/**
 * Where each number of a gait at a speed is in `state.now`: its stride, duty, when its four feet fall, rise, lift, fold and flex, as the head of this module
 * tells of them. Two of a pair follow one another, fore then hind.
 */
export const STRIDE = 0,
  DUTY = 1,
  FALL = 3,
  RISE = 7,
  LIFT = 9,
  FOLD = 11,
  FLEX = 13,
  LEADS = 14; // 1 in a gait led by the foreleg its table has land last, -1 by the other, 0 in one without a lead
const NUMBERS = 15,
  SYMMETRIC = 0.05, // how near half a stride apart the two forefeet land in a gait without a lead
  LEADING = 0.2, // how much more than its share the leading foreleg bears, and the other less
  VAULT = 0.012, // the rise of a girdle, in leg lengths, at which a walk has its whole nod
  STEADY = 1e-4, // a change of speed too small to read its gait anew
  LED = 0.12, // radians a second of a turn that is worth another lead
  compiled = new WeakMap();

// A kind's gaits as plain numbers, once for all its animals.
function compile(gaits) {
  let table = compiled.get(gaits);
  if (!table) {
    table = gaits.map(({ falls, keys }) => {
      const led = Math.abs(((falls[1] - falls[0] + 1) % 1) - 0.5) > SYMMETRIC;
      return {
        from: keys[0][0],
        to: keys.at(-1)[0],
        led,
        keys: keys.map(([u, stride, duty, rise, lift, fold, flex, own = falls]) => ({
          u,
          at: Float64Array.of(stride, ...duty, ...own, ...rise, ...lift, ...fold, flex, led ? 1 : 0),
        })),
      };
    });
    compiled.set(gaits, table);
  }
  return table;
}

/**
 * The gait of one animal: `now` holds its numbers, `lead` which foreleg leads (1: as its table has it, -1: the other).
 *
 * @param {object[]} gaits Its kind's gaits, from the slowest: the order of the feet (`falls`) and the numbers at some speeds (`keys`).
 * @returns {object} A new record, which `stepGait` takes on; the table is worked out once for all of a kind.
 */
export const createGaitState = gaits => ({
  table: compile(gaits),
  run: 0, // which of its gaits it is in
  lead: 1,
  since: 1, // how much of a stride it has gone since it changed, 1 when the change is done
  at: Infinity, // the speed `now` was read at
  now: new Float64Array(NUMBERS),
  was: new Float64Array(NUMBERS), // what it was doing when it changed
});

const nearest = turns => turns - Math.round(turns);

// The numbers of one gait at a speed. lead -1 changes the feet of the two sides.
function read({ keys }, u, lead, out) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].u < u) i++;
  const a = keys[i],
    key = keys[Math.min(i + 1, keys.length - 1)],
    t = key.u > a.u ? clamp((u - a.u) / (key.u - a.u), 0, 1) : 0;
  for (let n = 0; n < NUMBERS; n++) out[n] = lerp(a.at[n], key.at[n], t);
  out[LEADS] *= lead;
  for (let k = 0; k < 4; k++) {
    const from = lead < 0 ? k ^ 1 : k;
    out[FALL + k] = a.at[FALL + from] + nearest(key.at[FALL + from] - a.at[FALL + from]) * t;
  }
}

/**
 * Takes an animal's gait on: which it is in at speed `u`, and its numbers there.
 * @param {ReturnType<typeof createGaitState>} state
 * @param {number} u Its speed against its leg's length.
 * @param {number} went The share of a stride it has gone since the last call.
 * @param {number} yawRate Its turn, radians a second.
 * @param {boolean} fresh It was standing, or was put down here: it changes at once.
 * @returns {Float64Array} `state.now`.
 */
export function stepGait(state, u, went, yawRate, fresh) {
  const { table, now, was } = state;
  let { run, lead } = state;
  while (run < table.length - 1 && u > table[run].to) run++;
  while (run > 0 && u < table[run].from) run--;
  const { led } = table[run];
  if (!led) lead = 1;
  else if (Math.abs(yawRate) > LED) lead = yawRate > 0 ? 1 : -1;
  if (run !== state.run || lead !== state.lead) {
    was.set(now);
    state.since = fresh ? 1 : 0;
    state.run = run;
    state.lead = lead;
    state.at = Infinity;
  }
  if (state.since < 1 || Math.abs(u - state.at) > STEADY) {
    read(table[run], u, lead, now);
    state.at = u;
  }
  if (state.since < 1) {
    state.since = Math.min(1, state.since + went);
    const t = sstep(0, 1, state.since);
    for (let n = 0; n < NUMBERS; n++) now[n] = n >= FALL && n < RISE ? was[n] + nearest(now[n] - was[n]) * t : lerp(was[n], now[n], t);
  }
  return now;
}

/**
 * How far through its stride's round a foot is.
 *
 * @param {Float64Array} now The gait's numbers (`stepGait`).
 * @param {number} k The foot: 0 and 1 the fore left and right, 2 and 3 the hind.
 * @param {number} phase The body's own place in the round, in rounds.
 * @returns {number} 0 as it lands, to just under 1.
 */
export const footPhase = (now, k, phase) => {
  const turns = phase - now[FALL + k];
  return turns - Math.floor(turns);
};

/**
 * How high a girdle rides with its stride against its mean, in leg lengths, girdle 0 the fore and 1 the hind: on springs it is lowest where its
 * legs bear most, and lower on the leading one, which takes the body's weight alone; on stilts it is highest where one of them stands upright.
 *
 * @param {object} state The animal's gait (`createGaitState`).
 * @param {0 | 1} girdle Which.
 * @param {number} phase The body's place in the round, in rounds.
 * @returns {number} Leg lengths, above 0 where it rides high.
 */
export function girdleRise(state, girdle, phase) {
  const { now } = state,
    rise = now[RISE + girdle],
    duty = now[DUTY + girdle],
    first = footPhase(now, girdle * 2, phase);
  if (rise < 0) return -0.5 * rise * Math.cos(4 * Math.PI * (first - duty / 2));
  const second = footPhase(now, girdle * 2 + 1, phase),
    more = girdle ? 0 : LEADING * now[LEADS],
    load =
      (first < duty ? Math.sin((Math.PI * first) / duty) * (1 - more) : 0) +
      (second < duty ? Math.sin((Math.PI * second) / duty) * (1 + more) : 0);
  return rise * ((4 * duty) / Math.PI - load);
}

/**
 * How far the neck bows with the stride, radians, down above 0. At a walk the head goes up and down twice a stride: a horse's with its croup, a cow's
 * with its withers (`by`: 1 or 0). In a gait with a leading foreleg it goes down once, as that leg bears.
 *
 * @param {object} state The animal's gait (`createGaitState`).
 * @param {number} phase The body's place in the round, in rounds.
 * @param {number} walk The most it bows at a walk, radians.
 * @param {number} bound The most it bows in a gait with a leading foreleg, radians.
 * @param {0 | 1} [by=1] The girdle it goes with.
 * @returns {number} Radians.
 */
export function headNod(state, phase, walk, bound, by = 1) {
  const { now } = state,
    stilts = clamp(-now[RISE + by] / VAULT, 0, 1),
    lead = now[LEADS],
    leading = footPhase(now, lead > 0 ? 1 : 0, phase) - now[DUTY] / 2;
  return (
    bound * Math.abs(lead) * Math.cos(2 * Math.PI * leading) -
    walk * stilts * Math.cos(4 * Math.PI * (footPhase(now, by * 2, phase) - now[DUTY + by] / 2))
  );
}
