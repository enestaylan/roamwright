/**
 * Turned rectangles on the ground plan: how far a point is from one, where its corners are, and whether two overlap. For houses, carts
 * and anything else that is placed as a box seen from above.
 *
 * ```js
 * const corners = rectangleCorners(4, -2, 8, 6, 0.4); // its middle, its breadth and depth, its turn
 * ```
 *
 * @level matter
 * @need to know whether two houses or carts, turned as they stand, overlap
 * @module
 */

/**
 * Distance in world units from a point to a yawed rectangle, zero inside.
 * Supply the centre, half width and depth, yaw in radians, and the query point.
 *
 * @param {number} centerX Its middle, metres.
 * @param {number} centerZ Its middle, metres.
 * @param {number} halfWidth Half its size along its own x.
 * @param {number} halfDepth Half its size along its own z.
 * @param {number} rotation Its yaw, radians.
 * @param {number} pointX The point asked about.
 * @param {number} pointZ The point asked about.
 * @returns {number} Metres to its nearest side, 0 inside it.
 */
export function distanceToRectangle(centerX, centerZ, halfWidth, halfDepth, rotation, pointX, pointZ) {
  const dx = pointX - centerX,
    dz = pointZ - centerZ,
    cosRotation = Math.cos(rotation),
    sinRotation = Math.sin(rotation);
  return Math.hypot(
    Math.max(Math.abs(dx * cosRotation - dz * sinRotation) - halfWidth, 0),
    Math.max(Math.abs(dx * sinRotation + dz * cosRotation) - halfDepth, 0),
  );
}

/**
 * Four x-z perimeter corners, using full dimensions and a yaw in radians.
 *
 * @param {number} centerX Its middle, metres.
 * @param {number} centerZ Its middle, metres.
 * @param {number} width Its whole size along its own x.
 * @param {number} depth Its whole size along its own z.
 * @param {number} rotation Its yaw, radians.
 * @returns {Array<[number, number]>} The corners as [x, z], in order round it.
 */
export function rectangleCorners(centerX, centerZ, width, depth, rotation) {
  const cosRotation = Math.cos(rotation),
    sinRotation = Math.sin(rotation),
    corners = [];
  for (const [u, v] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ])
    corners.push([
      centerX + (u * width * cosRotation + v * depth * sinRotation) / 2,
      centerZ + (-u * width * sinRotation + v * depth * cosRotation) / 2,
    ]);
  return corners;
}

/**
 * Strict overlap of two nondegenerate rectangles given four perimeter corners each. Touching edges have no area in common.
 *
 * @param {Array<[number, number]>} firstCorners The first one's corners in order ({@link rectangleCorners}).
 * @param {Array<[number, number]>} secondCorners The other's.
 * @returns {boolean} Whether they share any area.
 */
export function rectanglesOverlap(firstCorners, secondCorners) {
  for (const [corners, others] of [
    [firstCorners, secondCorners],
    [secondCorners, firstCorners],
  ])
    for (let i = 0; i < 2; i++) {
      const ax = corners[i + 1][0] - corners[i][0],
        az = corners[i + 1][1] - corners[i][1];
      let lowest = Infinity,
        highest = -Infinity,
        otherLowest = Infinity,
        otherHighest = -Infinity;
      for (const p of corners) {
        const t = p[0] * ax + p[1] * az;
        lowest = Math.min(lowest, t);
        highest = Math.max(highest, t);
      }
      for (const p of others) {
        const t = p[0] * ax + p[1] * az;
        otherLowest = Math.min(otherLowest, t);
        otherHighest = Math.max(otherHighest, t);
      }
      if (highest <= otherLowest || otherHighest <= lowest) return false;
    }
  return true;
}

// Half the extent of a turned rectangle `{ au, av, hw, hd }` measured along the unit axis (xu, xv).
const halfAlong = (r, xu, xv) => r.hw * Math.abs(r.au * xu + r.av * xv) + r.hd * Math.abs(r.au * xv - r.av * xu);

/**
 * How deep two turned rectangles press into each other: the least overlap of their projections over the four edge axes, in
 * world units (zero or less when they are apart or only touch). Each rectangle is `{ u, v, au, av, hw, hd }`: its centre, the
 * unit direction of its width, and its half width and half depth (its depth runs at right angles, `(-av, au)`).
 * @param {{ u: number, v: number, au: number, av: number, hw: number, hd: number }} a - First rectangle.
 * @param {{ u: number, v: number, au: number, av: number, hw: number, hd: number }} b - Second rectangle.
 * @returns {number} Penetration depth.
 */
export function rectanglePenetration(a, b) {
  const du = b.u - a.u,
    dv = b.v - a.v;
  let least = Infinity;
  for (let k = 0; k < 4; k++) {
    const r = k < 2 ? a : b,
      // the width axis, then the depth axis, of each rectangle
      xu = k % 2 ? -r.av : r.au,
      xv = k % 2 ? r.au : r.av;
    least = Math.min(least, halfAlong(a, xu, xv) + halfAlong(b, xu, xv) - Math.abs(du * xu + dv * xv));
  }
  return least;
}
