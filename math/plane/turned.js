/**
 * Places told from another place: a point of a frame turned about a spot of the ground, and the ground read from a spot of its own.
 * Pure and worker-safe.
 *
 * ```js
 * const ofHouse = turnedAbout(40, -12, 0.6);
 * const [x, z] = ofHouse(2, 4); // two metres along its front and four out
 * ```
 *
 * @level matter
 * @need the place of a door or a chair told from the house it belongs to, however that is turned
 * @module
 */

/**
 * A frame turned about a spot, as an object with `rotation.y = turn` stands there: at turn 0 its first measure runs along +x and its
 * second along +z.
 *
 * @param {number} x The spot, metres.
 * @param {number} z
 * @param {number} turn Radians.
 * @returns {(along: number, across: number) => [number, number]} Where a point of the frame lies, `[x, z]`.
 */
export function turnedAbout(x, z, turn) {
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  return (along, across) => [x + along * cos + across * sin, z - along * sin + across * cos];
}

/**
 * Reflect positions and headings across a line parallel to z, keeping each pair together for rows laid out from the centre.
 *
 * @param {number[][]} places Rows of `[x, z, yaw]` in metres and radians, facing +z when yaw is omitted.
 * @param {object} [options]
 * @param {number} [options.axis=0] The x coordinate of the line of symmetry.
 * @param {boolean} [options.paired=true] Include the original before its reflection. Set false to furnish only the opposite side.
 * @returns {number[][]} New rows in the same frame.
 */
export function mirrorPlaces(places, { axis = 0, paired = true } = {}) {
  const rows = [];
  for (const [x, z, yaw = 0] of places) {
    if (paired) rows.push([x, z, yaw]);
    rows.push([2 * axis - x, z, -yaw]);
  }
  return rows;
}

/**
 * A height told about a place's own middle, read at the world's coordinates.
 *
 * @param {{ x: number, z: number }} origin Where the place stands in the world, metres.
 * @param {(x: number, z: number) => number} heightAt The height at (x, z) metres from it.
 * @returns {(x: number, z: number) => number} The height at the world's (x, z).
 */
export function heightsFrom(origin, heightAt) {
  const { x: originX, z: originZ } = origin;
  return (x, z) => heightAt(x - originX, z - originZ);
}
