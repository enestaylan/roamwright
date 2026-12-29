/**
 * What a visitor bumps into and what they stand on, gathered from the joints of a whole: a part of a building gives back a joint for each
 * block that stops a walker (`solids`) and for each level that carries one (`treads`), and a world hands them to its own colliders. A part
 * touches no collider itself.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
 * import { doorSteps } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const steps = doorSteps(houses.site(houses.kitNew()), { count: 5 });
 * for (const { x, y, z, halfWide, halfDeep } of standingGround(steps).treads) console.log(x, y, z, halfWide, halfDeep); // to the world's floors
 * ```
 *
 * @level whole
 * @need to stop a visitor at the walls and pillars of a building and let them up its steps
 * @module
 */

/**
 * A level rectangle on the ground of a whole.
 *
 * @typedef {object} Standing
 * @property {number} x Its middle, metres, in the frame the whole was built in; `y` the height of its joint, and `z` likewise.
 * @property {number} y
 * @property {number} z
 * @property {number} halfWide Metres.
 * @property {number} halfDeep Metres.
 * @property {number} turn Radians about the upright, from +z towards +x.
 * @property {boolean} round Whether it is round, `halfWide` its radius.
 * @property {number} [high] How far it goes up from `y`, metres, and `down` how far down, where the part says so: what hides what is behind it.
 * @property {number} [down]
 * @property {number} slope How much a floor rises for each metre towards its own front; 0 for one that is level.
 */

function standing({ at, wide, deep = wide, round = false, slope = 0, high, down }) {
  const e = at.elements;
  return {
    x: e[12],
    y: e[13],
    z: e[14],
    halfWide: wide / 2,
    halfDeep: deep / 2,
    turn: Math.atan2(e[8], e[10]),
    round,
    slope,
    ...(high && { high, down }),
  };
}

/**
 * @param {object | object[]} made What `assemble`, or a part by itself, gave back.
 * @returns {{ solids: Standing[], treads: Standing[] }} In the order they were built.
 */
export function standingGround(made) {
  const solids = [],
    treads = [];
  const gather = joints => {
    if (Array.isArray(joints)) return joints.forEach(gather);
    solids.push(...(joints.solids ?? []).map(standing));
    treads.push(...(joints.treads ?? []).map(standing));
  };
  // a whole may have a part called `solids` or `treads`: its joints are not places themselves
  const lists = list => Array.isArray(list) && list.every(joint => joint.at),
    isPart = Array.isArray(made) || lists(made.solids) || lists(made.treads);
  if (isPart) gather(made);
  else Object.values(made).forEach(gather);
  return { solids, treads };
}

/**
 * The block under or over a level rectangle, as `addHouses` and `solidUnder` (motion/solids) take one: a storey over its foot, a chimney under its mouth.
 *
 * @param {{ at: import('three').Matrix4, wide: number, deep?: number }} joint The rectangle.
 * @param {number[]} up From where to where it goes, metres over the joint.
 * @returns {{ points: number[][], y0: number, y1: number }}
 */
export function standingBlock(joint, [from, to]) {
  const { x, y, z, halfWide, halfDeep, turn } = standing(joint),
    [sin, cos] = [Math.sin(turn), Math.cos(turn)],
    corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
  return {
    points: corners.map(([u, v]) => [x + cos * u * halfWide + sin * v * halfDeep, z - sin * u * halfWide + cos * v * halfDeep]),
    y0: y + from,
    y1: y + to,
  };
}
