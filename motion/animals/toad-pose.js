/**
 * How a toad sits, breathes and leaps.
 *
 * ```js
 * const toad = createToadFigure({ h: 0.08 }, material);
 * const hopper = { ...toad, x: 0, z: 0, yaw: 0, speed: 0.3, seed: 0.2 };
 * toadPose(hopper, {}, dt, seconds); // each frame
 * ```
 *
 * @level part
 * @need a frog or toad that sits, breathes and hops off
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const HOP = 1.35, // body lengths to a hop
  HIGH = 0.3; // and how high it goes

const states = new WeakMap();
/** A turn and its shares over a hop: [share of the hop, value] in order, eased from one to the next. */
const through = (keys, u) => {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < u) i++;
  const [a, x] = keys[i - 1],
    [b, y] = keys[i];
  return lerp(x, y, sstep(a, b, u));
};
// a hop: it sinks, throws itself off its long legs, flies with them trailed and its arms before it, lands on its hands and gathers its legs
const HOPS = {
  on: [
    [0, 0],
    [0.16, 0.02],
    [0.3, 0.2],
    [0.66, 0.86],
    [0.8, 0.97],
    [1, 1],
  ],
  up: [
    [0, 0],
    [0.12, -0.08],
    [0.28, 0.42],
    [0.45, 1],
    [0.66, 0.2],
    [0.8, 0],
    [1, 0],
  ],
  pitch: [
    [0, 0],
    [0.24, -0.42],
    [0.45, -0.16],
    [0.64, 0.1],
    [0.8, 0.02],
    [1, 0],
  ],
  legs: [
    [0, 0],
    [0.13, -0.1],
    [0.3, 1],
    [0.5, 0.9],
    [0.8, 0.12],
    [1, 0],
  ],
  arms: [
    [0, 0],
    [0.22, 0.2],
    [0.42, -0.6],
    [0.66, -0.9],
    [0.8, 0.15],
    [1, 0],
  ],
};

/**
 * Moves a toad for this frame. It sits and breathes with its throat, turns its weight now and then and shuts its eyes; when the caller
 * moves it, it goes in hops: still on the ground while it gathers itself, through the air for the rest, and always ends where it is put.
 * @param {object} actor A figure from `createToadFigure`, with `rig`, `x`, `z`, `yaw`, `speed` and `seed`.
 * @param {object} out Pose output; `bob` is metres and `pitch` radians, both left at rest: the skeleton carries them.
 * @param {number} dt Seconds since the last call.
 * @param {number} time Elapsed seconds.
 */
export function toadPose(actor, out, dt, time) {
  out.bob = 0;
  out.pitch = 0;
  const { rig } = actor;
  if (!rig) return;
  let state = states.get(rig);
  if (!state) states.set(rig, (state = { x: actor.x, z: actor.z, hop: 0 }));
  const { bones, rest, length } = rig,
    moved = Math.hypot(actor.x - state.x, actor.z - state.z) / length;
  state.x = actor.x;
  state.z = actor.z;
  const way = moved < 3 ? moved : 0,
    stopping = actor.speed < 0.02 * length;
  // a hop once begun is ended, whether or not it is moved on
  state.hop += way / HOP + (stopping && state.hop > 0 ? dt * 1.8 : 0);
  if (state.hop >= 1) state.hop = stopping ? 0 : state.hop % 1;
  const u = state.hop,
    seed = (actor.seed ?? 0) * 7,
    breath = Math.sin(time * 9 + seed) * (0.6 + 0.4 * Math.sin(time * 0.7 + seed)),
    on = (through(HOPS.on, u) - u) * HOP * (stopping ? 1 - u : 1),
    up = through(HOPS.up, u) * (u ? HIGH : 0),
    legs = through(HOPS.legs, u),
    arms = through(HOPS.arms, u),
    pitch = through(HOPS.pitch, u),
    shift = 0.012 * Math.sin(time * 0.31 + seed);
  bones.body.position.set(rest.body.x + shift, rest.body.y + Math.max(up, -0.08) + 0.004 * breath, rest.body.z + on);
  bones.body.rotation.set(pitch, 0, 0);
  bones.head.rotation.set(-pitch * 0.4 + 0.02 * Math.sin(time * 0.5 + seed), 0.05 * Math.sin(time * 0.23 + seed), 0);
  bones.throat.position.set(rest.throat.x, rest.throat.y - 0.012 * Math.max(0, breath), rest.throat.z);
  bones.throat.scale.setScalar(1 + 0.07 * Math.max(0, breath));
  // on the ground hands and feet stay down as the body shifts and sinks over them
  const down = clamp(-up, 0, 0.12);
  for (const [name, side] of [
    ['R', 1],
    ['L', -1],
  ]) {
    bones['thigh' + name].rotation.set(0, side * 2.2 * legs, 0);
    bones['shin' + name].rotation.set(0, side * -2.46 * legs, 0);
    bones['foot' + name].rotation.set(0, side * 2.9 * legs, 0);
    bones['arm' + name].rotation.set(0.9 * arms - down * 2, side * -0.35 * arms, side * (0.5 * Math.min(0, arms) - 2 * down));
    bones['hand' + name].rotation.set(-0.5 * arms, 0, side * 2.6 * down);
  }
}
