/**
 * What machines do by themselves: a crane that lifts and lowers all day, a gate that opens in the morning, an engine that is wound and let go.
 * Each is a function of the moment alone, `(state, reach) => void`: it reads the clock in `state` and writes there what the machine does now, which its
 * parts move by (motion/machines/part-moves.js). So a film can go back, and two pages show the same. A kind has one in its row's `works`, or a
 * list of them; one of your own is written the same way. Nothing here makes anything new in a frame. Worker-safe.
 *
 * ```js
 * const work = hoists({ up: 6, turn: 1.6 }), state = machineState(3);
 * const reach = { lift: 5 };
 * state.time = 12;
 * work(state, reach);
 * state.haul; // metres hauled up at twelve seconds
 *
 * const drawbridge = state => void (state.open = state.hour > 7 && state.hour < 19 ? 1 : 0); // one of my own
 * ```
 *
 * @level part
 * @need a crane, a gate or an engine that works by itself
 * @module
 */
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * What a machine does, and the clock it does it by.
 *
 * @typedef {object} MachineState
 * @property {number} time Seconds.
 * @property {number} hour Of the day, 0 to 24.
 * @property {number} wind Metres a second.
 * @property {number} gust How much of a gust there is, 0 to 1.
 * @property {number} run Metres of wind that have gone by.
 * @property {number} water Metres of water that have gone by.
 * @property {number} phase The machine's own, 0 to a whole turn, so that two do not keep step.
 * @property {number} haul Metres of rope hauled in: what `winds` and `lifts` go by.
 * @property {number} slew Radians turned about its mast: `slews`.
 * @property {number} open 0 shut to 1 open: `swings`, `slides`, `tips`.
 * @property {number} swing Radians its ropes swing: `sways`.
 * @property {number} travel Metres it has gone along its way: `rolls`; the whole machine goes with it.
 * @property {number} drawn 1 wound to 0 let go: an engine's arm or string.
 * @property {boolean} held Whether the rope that winds it is made fast.
 * @property {boolean} laid Whether its shot lies ready.
 * @property {number} flown Seconds since its shot left it, less than 0 before: `flies`.
 */

/**
 * @param {number} [phase=0] The machine's own.
 * @returns {MachineState} One that does nothing, at noon.
 */
export const machineState = (phase = 0) => ({
  ...{ time: 0, hour: 12, wind: 3, gust: 0, run: 0, water: 0, phase },
  ...{ haul: 0, slew: 0, open: 0, swing: 0, travel: 0, drawn: 0, held: false, laid: false, flown: -1 },
});

/** How an engine stands that is wound and laid, and one that was `LOOSED`: a `state` for `buildMachine` (geometry/machines/machine-kinds.js). */
export const WOUND = Object.freeze({ drawn: 1, held: true, laid: true }),
  LOOSED = Object.freeze({ drawn: 0, held: false, laid: false, flown: 99 });

// How far into its round a machine is, seconds.
const intoRound = ({ time, phase }, round) => (((time + (phase / TAU) * round) % round) + round) % round;

/**
 * Lifts what hangs on it, holds it, and lets it down; with `turn` it carries it round and comes back for the next.
 *
 * @param {object} [options] Seconds, but for `turn` and `to`.
 * @param {number} [options.up=9] Going up.
 * @param {number} [options.hold=3] Held there; turning takes this time and `round` more.
 * @param {number} [options.down=7] Going down.
 * @param {number} [options.rest=6] Let down, before it begins again.
 * @param {number} [options.turn=0] Radians it turns with its load; less than 0 the other way.
 * @param {number} [options.round=6] Seconds that takes.
 * @param {number} [options.to=1] How high of all it can go, 0 to 1.
 * @returns {(state: MachineState, reach: { lift: number }) => void}
 */
export function hoists({ up = 9, hold = 3, down = 7, rest = 6, turn = 0, round = 6, to = 1 } = {}) {
  const aloft = up + hold + (turn ? round : 0),
    once = aloft + down + rest;
  return (state, { lift }) => {
    const at = intoRound(state, turn ? once * 2 : once),
      isBack = at >= once,
      t = isBack ? at - once : at,
      raised = sstep(0, up, t) - sstep(aloft, aloft + down, t);
    state.haul = raised * lift * to;
    if (!turn) return;
    const share = sstep(up + hold / 2, up + hold / 2 + round, t);
    state.slew = turn * (isBack ? 1 - share : share);
  };
}

/**
 * Opens by the hour, as a town's gate, or every so often, as a lift's door or a bridge for ships. What lifts is hauled as far as it is open.
 *
 * @param {object} [options]
 * @param {[number, number]} [options.hours=[6, 20]] It stands open from the one to the other; round midnight if the second is less.
 * @param {number} [options.takes] How long it takes: hours of the day by `hours` (0.1 unless told), seconds by `every` (6).
 * @param {number} [options.every] Seconds from one opening to the next, instead of by the hour.
 * @param {number} [options.stays=15] Seconds it then stays open.
 * @returns {(state: MachineState, reach: { lift: number }) => void}
 */
export function opens({ hours = [6, 20], every, stays = 15, takes = every ? 6 : 0.1 } = {}) {
  const [from, to] = hours;
  return (state, { lift }) => {
    if (every) {
      const t = intoRound(state, every);
      state.open = sstep(0, takes, t) - sstep(takes + stays, takes * 2 + stays, t);
    } else {
      const since = (state.hour - from + 24) % 24,
        long = (to - from + 24) % 24;
      state.open = sstep(0, takes, since) - sstep(long, long + takes, since);
    }
    state.haul = state.open * lift;
  };
}

/**
 * Swings to and fro on its ropes and strikes: a ram. Drawn back slowly, let go, and thrown back a little by the blow.
 *
 * @param {{ every?: number, back?: number }} [options] `every`: seconds from blow to blow; `back`: radians its ropes are drawn back.
 * @returns {(state: MachineState) => void}
 */
export function strikes({ every = 3.4, back = 0.45 } = {}) {
  return state => {
    const share = intoRound(state, every) / every;
    if (share < 0.62) state.swing = -back * sstep(0, 0.62, share);
    else if (share < 0.8) state.swing = lerp(-back, back * 0.42, ((share - 0.62) / 0.18) ** 2);
    else state.swing = back * 0.42 * (1 - sstep(0.8, 1, share));
  };
}

const RINGS = 3.2; // how fast an arm that was let go comes to rest, a second

/**
 * Wound, held, let go: an engine that throws or shoots.
 *
 * @param {object} [options] Seconds.
 * @param {number} [options.winds=14] It is wound.
 * @param {number} [options.waits=5] It is laid and held.
 * @param {number} [options.throws=0.9] From when it is let go to when its shot leaves it.
 * @param {number} [options.rest=8] Before it is wound again.
 * @param {number} [options.rope=6] Metres of rope its drum takes in.
 * @returns {(state: MachineState) => void}
 */
export function looses({ winds = 14, waits = 5, throws = 0.9, rest = 8, rope = 6 } = {}) {
  const round = winds + waits + throws + rest;
  return state => {
    const t = intoRound(state, round),
      gone = t - winds - waits;
    state.flown = gone - throws;
    state.held = gone < 0;
    state.laid = t > winds * 0.95 && gone < throws;
    // wound in, and paid out again while it rests
    state.haul = rope * (gone < 0 ? sstep(0, winds, t) : 1 - sstep(throws, throws + rest, gone));
    if (gone < 0) state.drawn = sstep(0, winds, t);
    else if (gone < throws) state.drawn = 1 - (gone / throws) ** 2;
    else state.drawn = -Math.sin((gone - throws) * 5) * 0.12 * Math.exp(-(gone - throws) * RINGS);
  };
}

/**
 * Goes along its way and back: a tub on its rails, a tower rolled to a wall.
 *
 * @param {object} [options]
 * @param {number} [options.far=20] Metres it goes.
 * @param {number} [options.pace=1.2] Metres a second.
 * @param {number} [options.stays=8] Seconds it stands at each end.
 * @returns {(state: MachineState) => void}
 */
export function goesToAndFro({ far = 20, pace = 1.2, stays = 8 } = {}) {
  const takes = far / pace,
    round = (takes + stays) * 2;
  return state => {
    const t = intoRound(state, round),
      isBack = t >= takes + stays,
      along = Math.min(1, (isBack ? t - takes - stays : t) / takes),
      eased = along - Math.sin(along * TAU) / TAU;
    state.travel = far * (isBack ? 1 - eased : eased);
  };
}

/** Does all these at once: what a kind's `works` may be a list of. @param {Function | Function[]} works @returns {Function} */
export function workOf(works) {
  const list = [works ?? []].flat();
  if (list.length === 1) return list[0];
  return (state, reach) => {
    for (let i = 0; i < list.length; i++) list[i](state, reach);
  };
}
