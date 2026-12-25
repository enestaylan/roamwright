/**
 * Moves the parts of a stage set (doors, lifts, wheels) along a few given places.
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';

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
    const share = (time - from[0]) / (to[0] - from[0]),
      ease = to[channels + 1],
      amount = ease ? ease(share) : sstep(0, 1, share);
    for (let i = 0; i < channels; i++) pose[i] = lerp(from[i + 1], to[i + 1], amount);
    apply(pose);
  }

  return { play, tick, reset };
}
