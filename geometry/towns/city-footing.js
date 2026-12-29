/**
 * How a house of a town of today meets ground that is not level: how high the ground lies along a wall, the base of stone under a floor
 * that stands clear of it, the steps up to a door, and the windows that a front gains where its street falls away. Worker-safe.
 *
 * Heights are over the house's foot, which stands where the highest of its streets passes. A wall without `falls` stands on the level.
 *
 * @level part
 * @module
 */

import { SIDE, wearPart } from '../builder/city-surface.js';
import { buildSteps } from './city-doors.js';
import { pierceWall } from './city-walling.js';

const BURIED = 0.15; // metres that a wall goes on under the lowest ground before it
const STEP = 0.06; // metres of height under which a door needs no step
const ROW = { storey: 3, head: 0.5, high: 1.6, clear: 0.4, least: 0.5 }; // metres: a row of windows under a floor

/**
 * How high the ground lies before one place on a wall.
 *
 * @param {{ falls?: number[], length: number }} wall `falls`: the ground's heights along it, evenly spread from its left end to its right.
 * @param {number} u Metres from its left end.
 * @returns {number} Metres over the house's foot, below nought where the ground has fallen away.
 */
export function groundAt({ falls, length }, u) {
  if (!falls) return 0;
  const along = Math.max(0, Math.min(1, u / length)) * (falls.length - 1),
    i = Math.min(falls.length - 2, Math.floor(along));
  return falls[i] + (falls[i + 1] - falls[i]) * (along - i);
}

/**
 * The lowest and the highest ground before a stretch of a wall.
 *
 * @param {{ falls?: number[], length: number }} wall The wall.
 * @param {number[]} [across] The stretch's left and right, metres; the whole wall if not given.
 * @returns {{ low: number, high: number }}
 */
export function groundOver(wall, [u0, u1] = [0, wall.length]) {
  if (!wall.falls) return { low: 0, high: 0 };
  const last = wall.falls.length - 1,
    between = wall.falls.filter((_, i) => (i * wall.length) / last > u0 && (i * wall.length) / last < u1),
    all = [groundAt(wall, u0), groundAt(wall, u1), ...between];
  return { low: Math.min(...all), high: Math.max(...all) };
}

/**
 * The height at which a wall ends below: its foot on level ground, a little under the lowest ground on any other.
 *
 * @param {{ falls?: number[], length: number }} wall The wall.
 * @param {number[]} [across] A stretch of it, metres.
 * @returns {number}
 */
export const wallFoot = (wall, across) => (wall.falls ? Math.min(0, groundOver(wall, across).low - BURIED) : 0);

/**
 * Draws with the foot of the wall moved up or down, so that what is made for a floor at nought stands on another.
 *
 * @param {import('./city-window.js').HouseWork} work The house; the frames of its `walls` and its `glass` are moved.
 * @param {import('./city-facade.js').HouseWall} wall The wall: its frame, and the `view` from its panes. Both are set again after.
 * @param {number} floor The floor's height over the house's foot, metres.
 * @param {() => void} draw What draws.
 * @returns {void}
 */
export function onFloor({ walls, glass }, { frame, view }, floor, draw) {
  if (!floor) return draw();
  const moved = { ...frame, y: frame.y + floor },
    seen = { ...view, rise: view.rise - floor };
  walls.place(moved, seen);
  glass.place(moved, seen);
  draw();
  walls.place(frame, view);
  glass.place(frame, view);
}

/**
 * The base of stone between a floor and the ground under it.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {import('./city-facade.js').HouseWall} wall The wall.
 * @param {number[]} across The stretch's left and right, metres.
 * @param {number} floor The floor's height over the house's foot.
 * @param {number} [out=0.05] How far it stands out of the wall.
 */
export function buildBase(work, wall, across, floor, out = 0.05) {
  if (!wall.falls) return;
  wearPart(work, 'trim');
  const up = [wallFoot(wall, across), floor];
  // in under a door goes its top alone: its ends there would lie in the plane of the wall round the corner
  work.walls.slab(across, up, [0, out], SIDE.front + SIDE.left + SIDE.right);
  work.walls.slab(across, up, [-0.3, out], SIDE.top);
}

/**
 * Steps from the ground up to a door that stands over it; none where it is level with it.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {import('./city-facade.js').HouseWall} wall The wall.
 * @param {number[]} across The steps' left and right, metres.
 * @param {number} floor The door's height over the house's foot.
 */
export function climbTo(work, wall, across, floor) {
  const ground = groundOver(wall, across).low;
  if (floor - ground > STEP) onFloor(work, wall, ground, () => buildSteps(work, across, floor - ground));
}

/**
 * The windows that a column of a front has under a floor, where the ground lies far enough below: one for every storey there is room for,
 * the lowest cut short by the ground.
 *
 * @param {number[]} across The column's left and right, metres.
 * @param {number} floor The floor's height.
 * @param {number} ground The highest ground before the column, or whatever else the windows must stand clear of.
 * @returns {Array<{ u0: number, u1: number, v0: number, v1: number, row: number }>} From above down.
 */
export function windowsUnder([u0, u1], floor, ground) {
  const holes = [];
  for (let row = 0; ; row++) {
    const v1 = floor - ROW.storey * row - ROW.head,
      v0 = Math.max(v1 - ROW.high, ground + ROW.clear);
    if (v1 - v0 < ROW.least) return holes;
    holes.push({ u0, u1, v0, v1, row });
  }
}

/**
 * Where a wall under a floor is cut into strips, so that in each no hole stands over another (`pierceStrips`).
 *
 * @param {number} foot Where the wall ends below.
 * @param {number} floor The floor.
 * @returns {number[]} Heights from below up, `foot` and `floor` among them.
 */
export function stripsUnder(foot, floor) {
  const levels = [floor];
  while (levels[0] - ROW.storey > foot + 0.01) levels.unshift(levels[0] - ROW.storey);
  return foot < floor ? [foot, ...levels] : levels;
}

/**
 * A stretch of wall with holes in it that may stand over one another, or go through several strips as a door does.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to, its frame and material set.
 * @param {number[]} across The stretch's left and right, metres.
 * @param {number[]} levels Heights that cut it into strips, from below up; in no strip may a hole stand over another.
 * @param {Array<{ u0: number, u1: number, v0: number, v1: number }>} holes In any order.
 * @param {number} [drip=0] How dirty the wall is under each hole, 0 to 1.
 */
export function pierceStrips(walls, across, levels, holes, drip = 0) {
  for (let i = 0; i + 1 < levels.length; i++) {
    const [v0, v1] = [levels[i], levels[i + 1]],
      cut = holes
        .filter(hole => hole.v0 < v1 && hole.v1 > v0)
        .map(hole => ({ ...hole, v0: Math.max(v0, hole.v0), v1: Math.min(v1, hole.v1) }))
        .sort((one, other) => one.u0 - other.u0);
    pierceWall(walls, across, [v0, v1], cut, drip);
  }
}

/**
 * How high a shop's floor or a house's door stands: at the ground before the door, unless the ground rises so far beside it that it
 * would hide the foot of the panes.
 *
 * @param {import('./city-facade.js').HouseWall} wall The wall.
 * @param {number[]} across The shop's left and right, metres.
 * @param {number[]} door Its door's.
 * @param {number} [hidden=0.35] How much ground may stand against the shop over its floor, metres.
 * @returns {number} Metres over the house's foot.
 */
export function floorOf(wall, across, door, hidden = 0.35) {
  return Math.max(groundOver(wall, door).high, groundOver(wall, across).high - hidden);
}
