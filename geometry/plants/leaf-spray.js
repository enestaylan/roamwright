/**
 * A spray of leaves as one flat patch of two triangles, out of which the shader of the small plants cuts its leaves (`MASS_PART` of
 * `geometry/plants/plant-parts.js`): how a crown, and what covers a wall, bear thousands of leaves for the price of a few faces. Worker-safe.
 *
 * ```js
 * const shape = createPlantShape();
 * laySpray(shape, { at: [0, 1, 0], across: [1, 0, 0], over: [0, 1, 0], radius: 3, leafLong: 0.1, number: 1, outward: [0, 0, 1], colour: [0.05, 0.12, 0.03], light: 0.6 });
 * ```
 *
 * @level matter
 * @need many leaves on a plant of my own for a few faces
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { MASS_PART, SPRAY_APART } from './plant-parts.js';

const CORNERS = Object.freeze([
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]),
  LOOSE = 0.2; // of its breadth, how far a spray of leaves swings by itself

/**
 * How many leaves lie from the middle of a spray to its rim, a whole number.
 * @param {number} size - Its radius, metres.
 * @param {number} leafLong - Of a leaf, metres.
 * @returns {number}
 */
export const leavesOut = (size, leafLong) => clamp(Math.round(size / leafLong), 2, SPRAY_APART / 2 - 2);

/**
 * Lays one.
 * @param {ReturnType<typeof import('./plant-parts.js').createPlantShape>} shape - What it is written into.
 * @param {object} o
 * @param {number[]} o.at - Its middle.
 * @param {number[]} o.across - A unit way within it, and
 * @param {number[]} o.over - the other, across that.
 * @param {number} o.radius - Leaves from its middle to its rim ({@link leavesOut}).
 * @param {number} o.leafLong - Of a leaf, metres.
 * @param {number} [o.long=1] - How often as long as broad it is, along `over`.
 * @param {number} o.number - A number of its own, 1 to 97, by which its leaves lie otherwise than its neighbours'. Under nought its leaves are sprigs of needles.
 * @param {number[]} o.outward - The way the plant faces there, by which it is lit.
 * @param {number[]} o.colour - Linear.
 * @param {number} [o.tint=1] - How much of its colour its place tints.
 * @param {number} o.light - At its middle, 0 to 1.
 */
export function laySpray(shape, { at, across, over, radius, leafLong, long = 1, number, outward, colour, tint = 1, light }) {
  const half = radius * leafLong,
    corner = CORNERS.map(([x, y]) =>
      shape.vertex(
        at.map((v, i) => v + (across[i] * x + over[i] * y * long) * half),
        unit([outward[0] + across[0] * x * 0.3, outward[1] + 0.25, outward[2] + across[2] * x * 0.3]),
        colour,
        {
          tint,
          part: MASS_PART,
          off: [x * radius + number * SPRAY_APART, y * radius + radius * SPRAY_APART],
          light: clamp(light + over[1] * y * 0.12, 0.05, 0.98),
          loose: LOOSE * half,
        },
      ),
    );
  shape.triangle(corner[0], corner[1], corner[2]);
  shape.triangle(corner[0], corner[2], corner[3]);
}
