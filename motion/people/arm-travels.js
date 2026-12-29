/**
 * An arm that goes from one thing it does to the next: the angles of its joints leave with the speed they have, whatever they were at, and come to rest at the new ones, the
 * elbow a little after the shoulder and the wrist after the elbow. What it goes to may itself move, as an arm does that hangs.
 *
 * ```js
 * import { createArmTravel } from 'roamwright/motion/people/arm-travels.js';
 *
 * const arm = createArmTravel([0, 0, 0.1, -0.2, 0, 0, 0]); // the row it hangs by
 * arm.goTo([-0.3, -0.2, 0.2, -1.5, 0, 0, 0], 0.7);
 * arm.step(1 / 60); // arm.row: its angles now
 * ```
 *
 * @level matter
 * @need an arm that never jumps nor stops short when it is told to do something else
 * @module
 */
const ANGLES = 7,
  // how much of the whole time each joint waits before it sets out: upper arm x, y, z, the elbow, the wrist's bend, the turns of forearm and wrist
  WAITS = [0, 0.02, 0, 0.06, 0.2, 0.1, 0.16],
  LONGEST = 0.05; // seconds: a longer frame counts as this long

/**
 * @param {ArrayLike<number>} from The row it begins at.
 * @returns {{ row: Float64Array, target: ?ArrayLike<number>, left: number, goTo: (row: ArrayLike<number>, seconds: number) => void, step: (dt: number) => Float64Array, put: (row: ArrayLike<number>) => void }}
 *   `goTo` sets it on its way, `step` moves it on and gives its row, `put` has it there at once; `left` are the seconds until it is there.
 */
export function createArmTravel(from) {
  const row = Float64Array.from({ length: ANGLES }, (_, k) => from[k] ?? 0),
    speed = new Float64Array(ANGLES),
    began = Float64Array.from(row),
    leaves = new Float64Array(ANGLES);
  let to = from,
    takes = 0,
    gone = 0;
  const arm = {
    row,
    target: from,
    left: 0,
    goTo(next, seconds) {
      if (next === to) return;
      to = arm.target = next;
      began.set(row);
      leaves.set(speed);
      takes = arm.left = Math.max(seconds, LONGEST);
      gone = 0;
    },
    put(next) {
      to = arm.target = next;
      takes = gone = arm.left = 0;
      for (let k = 0; k < ANGLES; k++) row[k] = next[k] ?? 0;
      speed.fill(0);
    },
    step(seconds) {
      const dt = Math.min(LONGEST, Math.max(0, seconds));
      gone += dt;
      arm.left = Math.max(0, takes - gone);
      for (let k = 0; k < ANGLES; k++) {
        const long = takes * (1 - WAITS[k]),
          at = takes > 0 ? Math.min(1, Math.max(0, gone - takes * WAITS[k]) / long) : 1,
          // the least jerky way from where it was to where it goes, which leaves with the speed it had
          share = at * at * at * (10 + at * (6 * at - 15)),
          // (while it waits it runs on as it was, slower and slower)
          coasts = takes > 0 ? leaves[k] * run(Math.min(1, gone / takes)) * takes : 0,
          next = began[k] + coasts + ((to[k] ?? 0) - began[k] - coasts) * share;
        if (dt > 0) speed[k] = (next - row[k]) / dt;
        row[k] = next;
      }
      return row;
    },
  };
  return arm;
}

// How far something runs on that leaves with a speed of 1 and has lost it at 1.
const run = u => u * (1 - u) ** 3;
