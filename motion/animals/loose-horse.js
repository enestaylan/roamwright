/**
 * How a horse goes with nobody in its saddle: led by the bridle, down and sliding on, or running out what pace it had. The figures'
 * horses (mount-actions.js) are led by the same step as those a scene's forecast has (saddle-forecast.js).
 * Metres, radians and seconds. Pure: no Three.js, no DOM.
 *
 * ```js
 * const horses = createLooseHorses();
 * const slowing = slowsFrom(9); // metres a second lost in a second
 * ```
 *
 * @level part
 * @need a horse led by the bridle, or running off without its rider
 * @module
 */
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { advanceHorsePath } from './horse-action.js';
import { HorseFall } from './horse-fall.js';
import { ACCELERATION, WHEEL_RATE } from './saddle-exit.js';

const LEAD_PACE = 1.65,
  LEAD_TURN = 2, // radians per second
  LEAD_ACCELERATION = 2.4,
  BEHIND_HAND = 1.45; // metres from the leader back to the horse's middle
/** Metres in which a horse that has lost its rider comes to a stand at the latest. */
export const RUNS_OUT = 12;

/** How hard a horse with nobody in the saddle slows from a speed: metres a second squared. */
export const slowsFrom = speed => Math.max(ACCELERATION, (speed * speed) / (2 * RUNS_OUT));

/**
 * Has a led horse follow for `dt` seconds.
 * @param {{ x: number, z: number, yaw: number, speed: number, across: number, leadYaw: number, toX: number, toZ: number, pace: number }} state -
 *   The horse, changed in place; `across` is how far to the leader's right it goes, `leadYaw` the way the leader last went.
 * @param {{ x: number, z: number, move: { x1: number, z1: number } | null }} leader
 * @param {number} dt
 */
export function followLeader(state, leader, dt) {
  const move = leader.move;
  if (move) {
    const dx = move.x1 - leader.x,
      dz = move.z1 - leader.z;
    if (Math.hypot(dx, dz) > 0.3) state.leadYaw = Math.atan2(dx, dz);
  }
  // Keep the line of travel while the leader pauses or looks back.
  const sin = Math.sin(state.leadYaw),
    cos = Math.cos(state.leadYaw);
  // The horse's muzzle follows the leader's near hand, the right one of a leader at its left shoulder. Keep the shoulders a step behind and clear of the leader's feet.
  state.toX = leader.x - BEHIND_HAND * sin - state.across * cos;
  state.toZ = leader.z - BEHIND_HAND * cos + state.across * sin;
  state.pace = LEAD_PACE;
  const room = (state.toX - state.x) * sin + (state.toZ - state.z) * cos;
  if (room <= 0.05) {
    // When the route doubles back, pivot while the handler steps clear of the shoulder.
    state.yaw += clamp(cycleDelta(state.yaw, state.leadYaw, TAU), -LEAD_TURN * dt, LEAD_TURN * dt);
    state.speed = Math.max(0, state.speed - LEAD_ACCELERATION * dt);
    state.x += Math.sin(state.yaw) * state.speed * dt;
    state.z += Math.cos(state.yaw) * state.speed * dt;
    return;
  }
  advanceHorsePath(state, dt, LEAD_ACCELERATION, LEAD_TURN);
}

/**
 * The horses of a scene's forecast that go without a rider; each stands in its rider's `beside`, a new place each time it moves.
 * @returns {{ lead: (rider: object, leader: object, across?: number) => void, goDown: (rider: object, how: { side: number, killed: boolean }) => void,
 *   goOn: (rider: object, goal: { toX: number, toZ: number, pace: number } | null) => void, hold: (rider: object) => void,
 *   step: (dt: number) => void }} `lead` has a leader take a rider's horse along; `goDown` and `goOn` are told of the horse of a rider
 *   who is leaving the saddle (`goal`: where the scene sends it); `hold` has it stand.
 */
export function createLooseHorses() {
  const loose = new Map(); // by rider

  function from(rider, more) {
    const { x, z, yaw } = rider.beside ?? rider,
      speed = rider.beside ? 0 : Math.max(0, rider.fwd);
    const state = { x, z, yaw, speed, ...more };
    loose.set(rider, state);
    rider.beside = { x, z, yaw };
    return state;
  }

  const ways = {
    led: (state, dt) => followLeader(state, state.leader, dt),
    falls(state, dt) {
      const went = state.fall.step(dt);
      state.x += Math.sin(state.yaw) * went;
      state.z += Math.cos(state.yaw) * went;
      return state.fall.resting;
    },
    goes(state, dt) {
      advanceHorsePath(state, dt, ACCELERATION, WHEEL_RATE);
      return state.speed === 0;
    },
    runs(state, dt) {
      state.speed = Math.max(0, state.speed - state.slows * dt);
      state.x += Math.sin(state.yaw) * state.speed * dt;
      state.z += Math.cos(state.yaw) * state.speed * dt;
      return state.speed === 0;
    },
  };

  return {
    lead: (rider, leader, across = 0.62) => from(rider, { way: 'led', leader, across, leadYaw: leader.yaw }),
    goDown(rider, { side, killed }) {
      const state = from(rider, { way: 'falls', fall: new HorseFall() });
      state.fall.begin({ speed: state.speed, side, killed });
    },
    goOn(rider, goal) {
      const state = from(rider, { way: goal ? 'goes' : 'runs', ...goal });
      state.slows = slowsFrom(state.speed);
    },
    hold: rider => loose.delete(rider),
    step(dt) {
      for (const [rider, state] of loose) {
        const over = !rider.beside || ways[state.way](state, dt);
        if (rider.beside && Math.hypot(state.x - rider.beside.x, state.z - rider.beside.z) + Math.abs(state.yaw - rider.beside.yaw) > 0.01)
          rider.beside = { x: state.x, z: state.z, yaw: state.yaw };
        if (over) loose.delete(rider);
      }
    },
  };
}
