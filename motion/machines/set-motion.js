/**
 * Moves the parts of a stage set (doors, lifts, wheels) along a few given places.
 *
 * ```js
 * const bridge = new THREE.Group();
 * const motion = createSetMotion(1, pose => (bridge.rotation.x = pose[0]));
 * motion.play([[0, -1.4], [4, 0]]); // from up to down in four seconds
 * motion.tick(dt); // each frame
 * ```
 *
 * @level part
 * @need a door, a lift or a drawbridge that moves through set places
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

// Fills `pose` with what lies between two rows: how they ease into each other the second one says.
function between(from, to, seconds, pose) {
  const channels = pose.length,
    share = (seconds - from[0]) / (to[0] - from[0]),
    ease = to[channels + 1],
    amount = ease ? ease(share) : sstep(0, 1, share);
  for (let i = 0; i < channels; i++) pose[i] = lerp(from[i + 1], to[i + 1], amount);
}

/**
 * The pose of a set piece at a moment of its rows, whichever moment was asked before: for one that is wound back or looked at out of turn.
 * @param {Array<Array<number | Function>>} rows As `createSetMotion` plays them.
 * @param {number} seconds From the cue; before the first row it is that row's pose, after the last that one's.
 * @param {Float64Array} pose Filled, one place for each channel.
 * @returns {Float64Array} `pose`.
 */
export function poseAmong(rows, seconds, pose) {
  let index = 0;
  while (index + 1 < rows.length && seconds >= rows[index + 1][0]) index++;
  const from = rows[index],
    to = rows[index + 1];
  if (to && seconds > from[0]) between(from, to, seconds, pose);
  else for (let i = 0; i < pose.length; i++) pose[i] = from[i + 1];
  return pose;
}

/**
 * Moves a set piece through a cue's keyed poses. Each row starts with seconds
 * from the cue, followed by numeric channels. A destination row may end with
 * an easing function from [0, 1] to [0, 1]. The output buffer is reused.
 * @param {number} channels Number of transform channels.
 * @param {(pose: Float64Array) => void} apply Poses the set piece.
 * @returns {{play: (rows: Array<Array<number | Function>>) => void, tick: (seconds: number) => void, reset: () => void}}
 */
export function createSetMotion(channels, apply) {
  const pose = new Float64Array(channels);
  let rows = null;
  let time = 0;
  let index = 0;

  function reset() {
    rows = null;
    pose.fill(0);
    apply(pose);
  }

  function copy(row) {
    for (let i = 0; i < channels; i++) pose[i] = row[i + 1];
    apply(pose);
  }

  function play(track) {
    rows = track;
    time = index = 0;
    copy(rows[0]);
  }

  function tick(seconds) {
    if (!rows) return;
    time += seconds;
    while (index + 1 < rows.length && time >= rows[index + 1][0]) index++;
    const from = rows[index],
      to = rows[index + 1];
    if (!to) {
      copy(from);
      rows = null;
      return;
    }
    between(from, to, time, pose);
    apply(pose);
  }

  return { play, tick, reset };
}
