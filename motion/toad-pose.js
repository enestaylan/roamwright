const states = new WeakMap();

/**
 * Places a small toad's weight for this frame: a low breathing body at rest and short, eased hops when it moves. The caller
 * still supplies world movement; this only returns body rise and pitch.
 *
 * @param {object} actor A figure from `createToadFigure`, with `group`, `x`, `z`, `speed` and `seed`.
 * @param {object} out Pose output; `bob` is metres and `pitch` radians.
 * @param {number} dt Seconds since the last call.
 * @param {number} time Elapsed seconds.
 */
export function toadPose(actor, out, dt, time) {
  let state = states.get(actor.group);
  if (!state) states.set(actor.group, (state = { x: null, z: 0, phase: 0 }));
  const moved = state.x === null ? 0 : Math.hypot(actor.x - state.x, actor.z - state.z);
  state.x = actor.x;
  state.z = actor.z;
  state.phase = (state.phase + dt * (1.2 + actor.speed * 2.4)) % 1;
  const hop = Math.min(1, moved / 0.08),
    arc = Math.max(0, Math.sin(state.phase * Math.PI * 2));
  out.bob = arc * hop * 0.045 + Math.sin(time * 2.1 + actor.seed * 7) * 0.0015;
  out.pitch = hop * (0.08 - arc * 0.16);
}
