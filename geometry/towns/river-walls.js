/**
 * Where a river's walls stand: the feet of the two walls of a river laid out by {@link geometry/land/land-waters!createLandWaters createLandWaters}, either side
 * of its line, for a world to stand a rock face on each where its terrain's cells are too coarse for a sheer face (a gorge).
 *
 * ```js
 * const [left, right] = riverWalls({ line: [[0, -100], [10, 0], [0, 100]], mouthT: 1 }, 14);
 * ```
 *
 * @level part
 * @need walls along both sides of a river through a town
 * @module
 */

/**
 * The feet of a river's two walls, `off` metres either side of its line from its source to its mouth, each running with the
 * river's water on its left (as {@link geometry/land/shore-cliff!buildShoreCliff buildShoreCliff} takes a shore: the sea on the line's
 * left looking down with x east and z south). A world stands a rock face on each, reading the river's level along it
 * (the land waters' `levelAt`).
 * @param {{ line: [number, number][], mouthT: number }} channel - A river laid out (the land waters' `channels`).
 * @param {number} off - Metres from the river's line to each wall's foot.
 * @returns {[number, number][][]} The two walls' feet.
 */
export function riverWalls(channel, off) {
  const { line } = channel,
    last = Math.round(channel.mouthT * (line.length - 1)), // the mouth: the cut on past it into the sea has no walls
    side = [],
    across = [];
  for (let i = 0; i <= last; i++) {
    const [ax, az] = line[Math.max(0, i - 1)],
      [bx, bz] = line[Math.min(last, i + 1)],
      len = Math.hypot(bx - ax, bz - az) || 1;
    across.push([-(bz - az) / len, (bx - ax) / len]); // the way to the wall on the line's right, whose water lies on its left
  }
  for (const sign of [1, -1]) {
    const wall = [];
    for (let i = 0; i <= last; i++) wall.push([line[i][0] + across[i][0] * off * sign, line[i][1] + across[i][1] * off * sign]);
    side.push(sign > 0 ? wall : wall.reverse()); // the far wall runs back upstream, so its water too is on its left
  }
  return side;
}
