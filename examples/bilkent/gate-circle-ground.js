/**
 * The ground of the monument's island inside the main gate and the lamps on it, from the rows of `data/gate-circle.js`.
 * @module
 */
import { ringWalk } from 'roamwright/geometry/ground/ring-walk.js';
import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
import { GATE_CIRCLE, LAMPS, RAISED, RING } from './data/gate-circle.js';

const { x, z, y, yaw } = GATE_CIRCLE,
  ahead = [Math.sin(yaw), Math.cos(yaw)];

/**
 * @param {number} u Metres from the island's middle the way the man looks. @param {number} v And across it, to his right.
 * @returns {{ x: number, z: number }} The place on the map.
 */
export const placeOnIsland = (u, v) => ({ x: x + u * ahead[0] - v * ahead[1], z: z + u * ahead[1] + v * ahead[0] });

/** The island's ground, as areas over the land. */
export const islandAreas = [
  ...ringWalk({ x, z, ...RING }),
  ...RAISED.map(({ box: [u0, u1, v0, v1], up, ...look }) => {
    const middle = placeOnIsland((u0 + u1) / 2, (v0 + v1) / 2);
    return { ...look, y: y + up, points: rectangleCorners(middle.x, middle.z, u1 - u0, v1 - v0, yaw - Math.PI / 2) };
  }),
];

/** The short lamps on its lawn, as street fittings. */
export const islandLamps = LAMPS.map(([u, v]) => ({
  kind: 'dishLamp',
  ...placeOnIsland(u, v),
  ax: ahead[0],
  az: ahead[1],
  up: 1.9,
  colour: 0x26292b,
}));
