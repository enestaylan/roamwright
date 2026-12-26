/**
 * Places told from another place: a point of a frame turned about a spot of the ground, and the ground read from a spot of its own.
 * Pure and worker-safe.
 *
 * @level matter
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
