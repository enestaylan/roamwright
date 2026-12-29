/**
 * How a lift runs: it comes where it is called, draws its doors apart, waits, shuts them behind whoever went in and carries them on, to the storey they choose, or from one to the next if they choose
 * none. Pure: no meshes, no world.
 *
 * ```js
 * import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';
 *
 * const lift = createLiftRun({ stops: [0, 3.6, 7.2] }); // metres
 * lift.call(2);
 * for (let i = 0; i < 1200; i++) lift.step(1 / 60);
 * console.log(lift.y); // 7.2
 * ```
 *
 * @level part
 * @need a lift that comes when it is called and carries whoever stands in it
 * @module
 */

/** The pace and care of a lift. */
export const LIFT_RUN = Object.freeze({
  speed: 1.2, // metres a second
  gathers: 0.7, // metres a second, each second, as it sets off and as it stops
  opens: 0.7, // shares of its doors' way in a second
  closes: 0.55,
  waits: 2.8, // seconds they stand open when nobody is in them
});

const SOON = 0.6; // seconds the doors still stand once one within has chosen
const LEVEL = 0.001; // metres from a stop at which it stands there

/**
 * Makes one.
 *
 * @param {{ stops: number[], at?: number }} lift `stops`, the heights of its storeys, metres, from the lowest; `at`, at which it stands first.
 * @param {Partial<typeof LIFT_RUN>} [tuning]
 * @returns {{ y: number, speed: number, open: number, at: number, goal: number | null, calls: Set<number>, call: (stop: number, o?: { isAboard?: boolean }) => void, step: (dt: number, who?: { aboard?: boolean, inWay?: boolean }) => boolean }}
 *   `y` is the height of its floor now, `open` the share its doors stand apart, 0 to 1, and `at` the stop it stands at or left last; `goal` is the one it goes to. `call` has it come to a stop, or go to it for one who `isAboard`. `step` is told whether somebody is
 *   `aboard` and whether somebody stands in the doors, and says whether anything moved.
 */
export function createLiftRun({ stops, at = 0 }, tuning) {
  const { speed: fastest, gathers, opens, closes, waits } = { ...LIFT_RUN, ...tuning },
    calls = new Set(),
    run = { y: stops[at], speed: 0, open: 0, at, goal: null, calls, call, step };
  let left = 0, // seconds its doors still stand open
    way = 1; // up, or down

  function call(stop, { isAboard = false } = {}) {
    if (!(stop in stops)) throw new RangeError(`A lift with ${stops.length} stops has none numbered ${stop}`);
    if (run.goal === null && stop === run.at) {
      left = Math.max(left, waits);
      return;
    }
    calls.add(stop);
    if (isAboard) left = Math.min(left, SOON);
    // on its way it stops there too, if it still can
    const ahead = (stops[stop] - run.y) * way;
    if (run.goal !== null && ahead > run.speed ** 2 / (2 * gathers) + LEVEL && ahead < Math.abs(stops[run.goal] - run.y)) run.goal = stop;
  }
  // The nearest call on the way it goes, or else the nearest the other way; with nobody calling, the next storey for one who stands in it.
  function next(isAboard) {
    const asked = [...calls].sort((a, b) => Math.abs(a - run.at) - Math.abs(b - run.at)),
      called = asked.find(stop => (stop - run.at) * way > 0) ?? asked[0];
    if (called !== undefined) return called;
    if (!isAboard) return null;
    return run.at + way in stops ? run.at + way : run.at - way;
  }
  function step(dt, { aboard = false, inWay = false } = {}) {
    if (run.goal !== null) {
      const far = Math.abs(stops[run.goal] - run.y);
      run.speed = Math.min(fastest, run.speed + gathers * dt, Math.sqrt(2 * gathers * far) + LEVEL);
      if (far > run.speed * dt + LEVEL) {
        run.y += way * run.speed * dt;
        return true;
      }
      Object.assign(run, { y: stops[run.goal], at: run.goal, goal: null, speed: 0 });
      calls.delete(run.at);
      left = waits;
      return true;
    }
    const before = run.open;
    if (inWay && before > 0) left = Math.max(left, 1);
    if (left > 0) {
      run.open = Math.min(1, before + opens * dt);
      if (run.open === 1) left -= dt;
      return run.open !== before;
    }
    if (before > 0) {
      run.open = Math.max(0, before - closes * dt);
      return true;
    }
    const goal = next(aboard);
    if (goal === null || goal === run.at) return false;
    run.goal = goal;
    way = Math.sign(goal - run.at);
    return true;
  }
  return run;
}
