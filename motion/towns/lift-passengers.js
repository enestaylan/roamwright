/**
 * One passenger walking between two places on different floors by the same lift a visitor uses.
 *
 * ```js
 * import { createLiftPassenger } from 'roamwright/motion/towns/lift-passengers.js';
 *
 * const plan = { name: 'Library', at: [0, 0], y: 0, storeys: [{ height: 3.6 }, { height: 3.6 }],
 *   lifts: [{ area: [0, 0, 2, 2], door: '+x' }] };
 * const mover = createLiftPassenger(plan, { lift: 'lift1', from: [0, 5, 1], to: [1, 5, 2] });
 * ```
 *
 * @level place
 * @need a passenger who walks to a lift, rides it, then steps out and continues walking
 * @module
 */
import { placesOf } from './chair-parties.js';
import { stepOver, turnInto } from './foot-steps.js';
import { shareAt } from './place-hours.js';
import { createGaze, lookBeside } from './street-gaze.js';

const BOARD = 0.94, // fraction of the doorway that must be clear before the first step
  BEFORE = 1.1, // metres before the threshold, centred on the open leaves
  PACE = 1.16; // metres per second

/**
 * @param {object} plan The house's plan in the world.
 * @param {object} row
 * @param {string} row.lift The shaft name, counted from lift1.
 * @param {number[]} row.from [storey index from the lowest, x, z] in the plan. Give a clear path to the place 1.1 m before the door.
 * @param {number[]} row.to The other endpoint in the same form. One traveller per car.
 * @param {number | number[][]} [row.hours] The part of the day for new trips, as for shareAt.
 * @param {number} [row.pause=32] Seconds spent at either end between trips.
 * @param {object[]} [figures=[]] Shared list to append to when the passenger moves as part of a crowd.
 * @returns {object} A mover. Give its bodies to the house's update. Only the actual car advances the journey.
 */
export function createLiftPassenger(plan, { lift, from, to, hours = 1, pause = 32 }, figures = []) {
  const put = placesOf(plan),
    [x, z] = put(from[1], from[2]),
    ends = [from, to].map(([floor, px, pz]) => ({ floor, at: put(px, pz) })),
    index = figures.length;
  figures.push({
    ...{ ax: x, az: z, ground: 0, onGround: false, inRoom: true, travel: 0, yaw: 0, speed: 0 },
    ...{ gaze: createGaze(), s: 1, ph: 0.7, role: 'wait', home: -1, out: 0 },
  });
  const body = {
      ...{ x, z, vx: 0, vz: 0, radius: 0.28, ride: { house: plan.name, lift, step } },
      get y() {
        return figures[index].ground;
      },
      set y(height) {
        figures[index].ground = height;
      },
    },
    level = () => figures[index].ground;
  let before,
    inside,
    goal,
    origin,
    now = 0,
    left = 0,
    open = true,
    stage = 'approach';

  function begin({ stops, way, middle, cabin, sill }) {
    const figure = figures[index];
    for (const end of ends) end.stop = stops.findIndex(stop => stop.storey === end.floor);
    if (ends[0].stop === ends[1].stop || ends.some(end => end.stop < 0))
      throw new RangeError(`${plan.name}, ${lift}: the passenger needs two different stops on its run`);
    [origin, goal] = ends;
    const place = along => put(middle[0] + way[0] * along, middle[1] + way[1] * along);
    before = place(sill + BEFORE);
    inside = place(cabin.back);
    figure.ground = (plan.y ?? 0) + stops[origin.stop].y;
    figure.yaw = Math.atan2(before[0] - body.x, before[1] - body.z);
  }

  // Turn on the landing before entering, and in the car before leaving. Lift travel adds no walking steps.
  function walk([x, z], dt) {
    const figure = figures[index],
      dx = x - body.x,
      dz = z - body.z,
      left = Math.hypot(dx, dz);
    if (left < 0.001) return true;
    const pace = turnInto(figure, dx, dz, dt) * Math.min(PACE, 0.38 + left * 2),
      distance = Math.min(left, pace * dt);
    figure.ax = body.x += (dx * distance) / left;
    figure.az = body.z += (dz * distance) / left;
    figure.role = 'walk';
    figure.speed = pace;
    stepOver(figure, distance, level);
    return false;
  }

  function step(dt, shaft, run) {
    const figure = figures[index];
    if (!before) begin(shaft);
    if (!open && (!now || stage === 'rest')) {
      figure.home = -1;
      return;
    }
    if (!now) figure.out = 1;
    figure.home = 1;
    now += dt;
    const x = body.x,
      z = body.z;
    figure.speed = 0;
    figure.role = 'wait';
    switch (stage) {
      case 'approach':
        if (walk(before, dt)) stage = 'call';
        break;
      case 'call':
        run.call(origin.stop);
        turnInto(figure, inside[0] - x, inside[1] - z, dt);
        if (run.at === origin.stop && run.open >= BOARD) stage = 'board';
        break;
      case 'board':
        if (walk(inside, dt)) {
          run.call(goal.stop, { isAboard: true });
          stage = 'ride';
        }
        break;
      case 'ride':
        turnInto(figure, before[0] - x, before[1] - z, dt);
        if (run.at === goal.stop && run.open >= BOARD) stage = 'exit';
        break;
      case 'exit':
        if (walk(before, dt)) stage = 'continue';
        break;
      case 'continue':
        if (walk(goal.at, dt)) {
          [origin, goal] = [goal, origin];
          left = pause;
          stage = 'rest';
        }
        break;
      case 'rest':
        left -= dt;
        if (left <= 0) stage = 'approach';
        break;
    }
    body.vx = dt ? (body.x - x) / dt : 0;
    body.vz = dt ? (body.z - z) / dt : 0;
    lookBeside(figure.gaze, 0, now, 0, dt);
  }

  return {
    figures,
    bodies: [body],
    middle: { x, z },
    reach: Math.hypot(x - ends[1].at[0], z - ends[1].at[1]) + 5,
    update(_dt, hour = 12) {
      open = shareAt(hours, hour) > 0;
    },
  };
}
