/**
 * Level floors over a ground: a landing stage, a deck on posts, the planks of a bridge. Whoever asks how high the ground is gets the floor where there is one,
 * so that people, beasts and the visitor walk out on it. `createWorldLand` takes them as its `floors`.
 *
 * ```js
 * const groundAt = floorsOver((x, z) => -0.1 * z, [{ x: 0, z: 4, y: 1.2, turn: 0, wide: 3, long: 16 }]);
 * groundAt(1, 12); // 1.2, on the planks
 * ```
 *
 * @level matter
 * @need people and a visitor who walk out on a jetty or a deck
 * @module
 */

/**
 * One floor.
 * @typedef {object} FloorOver
 * @property {number} x The middle of the end it begins at, metres; `z` likewise.
 * @property {number} z
 * @property {number} y How high it lies.
 * @property {number} [turn=0] The way it runs out from there, radians from +z towards +x.
 * @property {number} wide Metres.
 * @property {number} long Metres.
 */

/**
 * @param {(x: number, z: number) => number} groundAt The ground without them, metres.
 * @param {FloorOver[]} floors
 * @returns {(x: number, z: number) => number} The higher of the ground and what floor lies there.
 */
export function floorsOver(groundAt, floors) {
  if (!floors.length) return groundAt;
  const rows = floors.map(({ x, z, y, turn = 0, wide, long }) => ({
      x,
      z,
      y,
      sin: Math.sin(turn),
      cos: Math.cos(turn),
      half: wide / 2,
      long,
    })),
    [west, east, north, south] = [
      Math.min(...rows.map(({ x, long, half }) => x - long - half)),
      Math.max(...rows.map(({ x, long, half }) => x + long + half)),
      Math.min(...rows.map(({ z, long, half }) => z - long - half)),
      Math.max(...rows.map(({ z, long, half }) => z + long + half)),
    ];
  return (x, z) => {
    let top = groundAt(x, z);
    if (x < west || x > east || z < north || z > south) return top;
    for (const { x: fromX, z: fromZ, y, sin, cos, half, long } of rows) {
      const [dx, dz] = [x - fromX, z - fromZ],
        ahead = dx * sin + dz * cos;
      if (y > top && ahead >= 0 && ahead <= long && Math.abs(dx * cos - dz * sin) <= half) top = y;
    }
    return top;
  };
}
