/**
 * The body after the head. Somebody who stands and has turned their head to another for a while brings the feet round too, part of
 * the way: nobody listens for a minute over their own shoulder. Eyes and head go first (figure-gaze.js, figure-head.js) and the
 * chest after them; this module lets the feet come last, each person after a wait of their own.
 *
 * The facing a script gave stays the measure: nobody turns further from it than `BODY_ATTENTION.most`, whoever has been set with
 * their back to the rest keeps it, and as soon as the script asks something of the body that has a direction (to aim, to
 * reach, to sit), it is given its facing back. Angles are radians, times seconds.
 *
 * ```js
 * const follow = createBodyAttention({ gaze: { on: true, scene: 1 }, hash: createHash(3) });
 * ```
 *
 * @level part
 * @need people who turn their feet as well when they listen for long
 * @module
 */
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { FIGURE_ACTS } from './figure-acts.js';

/**
 * How far and how soon a body follows its head.
 * - `eased`: a head turned further than this is brought back by the body; `again`: and further than this once the body has turned
 *   before: between two who speak by turns one stands half way, and the head does the rest.
 * - `leaves`: how much of it the head keeps, for the squarest person and how much more for the most casual.
 * - `most`: the furthest from the facing the script gave.
 * - `waits`: how long a head stays turned before the feet come, at the least, and how much longer; `suddenWaits`: after a blast
 *   or a scream.
 * - `pause`: how long someone stands as they are after a turn, or after the script has moved them.
 * - `takes`: the seconds of a turn, and how many more a radian.
 * - `turnedAway`: when even the furthest turn would leave the other this far round, the back is meant and stays.
 */
const BODY_ATTENTION = {
  eased: 0.6,
  again: 0.95,
  leaves: [0.18, 0.24],
  most: 1,
  waits: [0.5, 1.9],
  suddenWaits: [0.25, 0.4],
  pause: 1.6,
  takes: [0.45, 0.6],
  turnedAway: 1.55,
};
const FREE_TO_TURN = new Set(['idle', 'talk', 'fold']), // poses in which one stands with nothing to be square to
  // what is done with the head and the arms alone, whichever way one stands; for any other act the facing is given back
  ACTS_ANY_WAY = new Set(['nod', 'shake', 'shrug', 'recoil', 'flinch', 'wipe', 'drink', 'cheer'].map(name => FIGURE_ACTS[name])),
  LYING = new Set(['dead', 'lie', 'prone']),
  SET_ELSEWHERE = 0.02, // radians in one frame by which a facing was changed by another's hand
  SET_DOWN = 0.5; // metres in one frame by which somebody was set down elsewhere

// The share of a turn made at a share u of its time: from rest to rest with the least jerk, as people move of their own will
// (Flash and Hogan 1985, Journal of Neuroscience 5, 1688).
const leastJerk = u => u * u * u * (10 - 15 * u + 6 * u * u);

/**
 * Lets the bodies of a scene's people follow their heads.
 * @param {object} options
 * @param {{ on: boolean, scene: number }} options.gaze - The stage they watch (figure-gaze.js): a new scene forgets the last one's turns.
 * @param {function(number, number, number): number} options.hash - A repeatable hash in [0, 1) of two integers and a seed.
 * @param {function(object): boolean} [options.holdsFast] - Whether an actor's hands are fast to something that does not turn with them.
 * @returns {function(object, number, object, number): void} `follow(a, i, look, dt)`: called for each of the cast as it is posed,
 *   after its look is known; it asks for a turn by setting `a.turn`, which the walk carries out (figure-locomotion.js).
 */
function createBodyAttention({ gaze, hash, holdsFast = () => false }) {
  const states = new WeakMap();

  function stateOf(a) {
    let state = states.get(a);
    if (!state)
      states.set(
        a,
        (state = {
          scene: -1,
          facing: NaN, // the facing the script gave, while the body is free to leave it
          yaw: NaN, // the body's a frame ago,
          x: NaN, // and where it stood
          z: NaN,
          asked: NaN, // the heading last asked of the walk
          from: 0, // the turn being made, and how long it takes: 0 when none is
          to: 0,
          takes: 0,
          gone: 0, // seconds of it done,
          turned: 0, // the head's seconds away to one side,
          rests: 0, // and those left before another turn
          turns: 0, // how many were made
        }),
      );
    return state;
  }

  const isFree = a =>
    a.kind === 'human' &&
    a.inScene &&
    FREE_TO_TURN.has(a.pose) &&
    !a.support &&
    !a.move &&
    !a.mount &&
    !a.beside &&
    !a.link &&
    !a.hosting &&
    (!a.act || ACTS_ANY_WAY.has(a.act.A)) &&
    !a.falls &&
    !a.rising &&
    !(a.fx_ && a.fx_.busy) &&
    !holdsFast(a);

  // The script has the body again: it faces as it was set to, unless it has been sent or turned elsewhere, or is down.
  function giveBack(a, state) {
    const { facing } = state;
    state.facing = NaN;
    state.takes = state.turned = state.turns = 0;
    if (Number.isNaN(facing) || a.move || a.link || a.falls || LYING.has(a.pose) || a.yaw === facing) return;
    if (Number.isNaN(a.turn) || a.turn === state.asked) a.turn = facing;
  }

  function begin(a, state, to) {
    state.from = a.yaw;
    state.to = to;
    state.takes = BODY_ATTENTION.takes[0] + BODY_ATTENTION.takes[1] * Math.abs(to - a.yaw);
    state.gone = state.turned = 0;
    state.turns++;
  }

  // Whether the script has just put them somewhere or some way else: what they faced before is then over, also for one who is
  // seated in the same moment.
  function setAnew(a, state) {
    const elsewhere = Math.abs(a.x - state.x) > SET_DOWN || Math.abs(a.z - state.z) > SET_DOWN,
      turned = state.takes === 0 && Number.isNaN(a.turn) && Math.abs(cycleDelta(state.yaw, a.yaw, TAU)) > SET_ELSEWHERE;
    state.x = a.x;
    state.z = a.z;
    state.yaw = a.yaw;
    return elsewhere || turned;
  }

  return function follow(a, i, look, dt) {
    const state = stateOf(a);
    if (state.scene !== gaze.scene) {
      state.scene = gaze.scene;
      state.facing = state.yaw = state.asked = NaN;
      state.takes = state.turned = state.rests = state.turns = 0;
    }
    const moved = setAnew(a, state);
    if (!gaze.on || !isFree(a)) {
      if (moved) state.facing = NaN;
      giveBack(a, state);
      state.rests = BODY_ATTENTION.pause * a.seed;
      return;
    }
    const scripted = !Number.isNaN(a.turn) && a.turn !== state.asked;
    if (scripted || moved || Number.isNaN(state.facing)) {
      state.facing = scripted ? a.turn : a.yaw;
      state.takes = state.turned = state.turns = 0;
      if (scripted) state.rests = BODY_ATTENTION.pause * (0.5 + a.seed);
      return;
    }
    if (state.takes > 0) {
      state.gone += dt;
      a.turn = state.asked = state.from + (state.to - state.from) * leastJerk(Math.min(1, state.gone / state.takes));
      if (state.gone < state.takes) return;
      state.takes = 0;
      state.rests = BODY_ATTENTION.pause * (0.5 + a.seed);
      return;
    }
    state.rests -= dt;
    const { bearing, sudden } = look;
    if (Number.isNaN(bearing) || Math.abs(bearing) < (state.turns && !sudden ? BODY_ATTENTION.again : BODY_ATTENTION.eased)) {
      state.turned = 0;
      return;
    }
    state.turned += dt;
    const waits = sudden ? BODY_ATTENTION.suddenWaits : BODY_ATTENTION.waits;
    if (state.rests > 0 || state.turned < waits[0] + waits[1] * hash(state.turns, i, 61)) return;
    const way = Math.sign(bearing),
      wanted = bearing - way * (BODY_ATTENTION.leaves[0] + BODY_ATTENTION.leaves[1] * a.seed),
      // counted from the facing the script gave
      off = cycleDelta(state.facing, a.yaw, TAU),
      to = clamp(off + wanted, -BODY_ATTENTION.most, BODY_ATTENTION.most);
    if (Math.abs(bearing - (to - off)) > BODY_ATTENTION.turnedAway || Math.abs(to - off) < BODY_ATTENTION.leaves[0]) {
      state.turned = 0;
      return;
    }
    begin(a, state, a.yaw + to - off);
  };
}

export { BODY_ATTENTION, createBodyAttention };
