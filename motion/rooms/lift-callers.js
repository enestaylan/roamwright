/**
 * Who calls a lift, and where to, with no key to press: whoever comes to its doors or waits before them calls it, and one within chooses a storey by looking at its button. Pure: no
 * meshes, no world.
 *
 * ```js
 * import { createLiftCallers } from 'roamwright/motion/rooms/lift-callers.js';
 * import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';
 *
 * const stops = [0, 3.6],
 *   run = createLiftRun({ stops }),
 *   callers = createLiftCallers({ run, stops, wide: 1.4, deep: 1.4, front: 0.95, door: 0.9 });
 * callers.step(1 / 60, [{ off: 0, out: 2, up: 3.6, comes: 1.2 }]); // somebody walks towards its door on the upper floor
 * console.log(run.calls.has(1)); // true
 * ```
 *
 * @level part
 * @need a lift called by whoever comes to it, on a phone as with keys, and told its storey by a look at the button
 * @module
 */

/** How near is near. */
export const LIFT_CALLERS = Object.freeze({
  knows: 2.4, // metres before its doors at which one who comes is meant
  stands: 1.6, // and one who stands there
  waits: 0.35, // seconds they stand before they are
  gazes: 0.65, // seconds a button is looked at
  within: 0.036, // metres from a button's middle at which a look is on it
  sees: 1.8, // metres from which one reads it
});

const SLOW = 0.35, // metres a second: one who goes no faster stands
  LEVEL = 0.6; // metres from a floor at which one is on it

/**
 * Makes them.
 *
 * @param {object} lift
 * @param {ReturnType<import('./lift-run.js').createLiftRun>} lift.run
 * @param {number[]} lift.stops The heights of its storeys, metres.
 * @param {number} lift.wide Within the cabin, metres.
 * @param {number} lift.deep
 * @param {number} lift.front From the cabin's middle to the line of the landings' doors, metres.
 * @param {number} lift.door The breadth of the doorway, metres.
 * @param {{ at: number[], out: number[] }[]} [lift.buttons] The middle of each storey's button in the cabin, `[across, up, out]` metres from the middle of its floor, and the way it faces.
 * @param {Partial<typeof LIFT_CALLERS>} [tuning]
 * @returns {{ gazed: number | null, share: number, step: (dt: number, people: object[], gaze?: { from: number[], way: number[] } | null) => { aboard: object[], inWay: boolean } }} `step` takes each of
 *   the people about as `off` and `out`, metres across from the cabin's middle and out from it through its door, `up`, the height of their feet, and `comes`, metres a second towards it; and the
 *   `gaze` of one within as a ray in the same frame, from the cabin's floor. `gazed` is the button looked at now, `share` how much of the time it takes has gone.
 */
export function createLiftCallers({ run, stops, wide, deep, front, door, buttons = [] }, tuning) {
  const { knows, stands, waits, gazes, within, sees } = { ...LIFT_CALLERS, ...tuning },
    callers = { gazed: null, share: 0, step },
    waited = stops.map(() => 0);
  let hasChosen = false;

  function lookAt(dt, gaze) {
    let nearest = within,
      found = null;
    if (gaze)
      buttons.forEach(({ at, out }, stop) => {
        const to = at.map((value, axis) => value - gaze.from[axis]),
          far = to.reduce((sum, value, axis) => sum + value * gaze.way[axis], 0);
        if (far <= 0 || far > sees || gaze.way.reduce((sum, value, axis) => sum + value * out[axis], 0) >= 0) return;
        const off = Math.sqrt(Math.max(0, to.reduce((sum, value) => sum + value * value, 0) - far * far));
        if (off < nearest) [nearest, found] = [off, stop];
      });
    if (found !== callers.gazed) {
      Object.assign(callers, { gazed: found, share: 0 });
      hasChosen = false;
    }
    if (found === null) return;
    callers.share = Math.min(1, callers.share + dt / gazes);
    if (callers.share < 1 || hasChosen) return;
    hasChosen = true;
    run.call(found, { isAboard: true });
  }

  function step(dt, people, gaze = null) {
    const isBefore = stops.map(() => false),
      aboard = [];
    let inWay = false;
    for (const person of people) {
      const { off, out, up, comes, radius = 0.3 } = person;
      if (Math.abs(off) < wide / 2 + 0.05 && out > -deep / 2 - 0.05 && out < deep / 2 && Math.abs(up - run.y) < LEVEL) {
        aboard.push(person);
        continue;
      }
      const stop = stops.findIndex(y => Math.abs(up - y) < LEVEL),
        far = out - front;
      if (stop < 0 || Math.abs(off) > door / 2 + radius + 0.35) continue;
      if (far > -0.4 && far < radius + 0.1 && stop === run.at && Math.abs(off) < door / 2 + radius) inWay = true;
      if (far > -0.4 && ((far < knows && comes > SLOW) || (far < stands && Math.abs(comes) < SLOW && waited[stop] > waits))) run.call(stop);
      if (far > -0.4 && far < stands && Math.abs(comes) < SLOW) isBefore[stop] = true;
    }
    isBefore.forEach((is, stop) => (waited[stop] = is ? waited[stop] + dt : 0));
    lookAt(dt, aboard.length ? gaze : null);
    return { aboard, inWay };
  }
  return callers;
}
