/**
 * How a closed house stands on ground that is laid later: its walls as one sees them from outside, a handful of places before them and before its door at which the finished ground is worked out once,
 * and from those heights the ground anywhere beside it and how far its steps go down. A world keeps the heights in a table, so that its workers build the house without laying the land. Worker-safe.
 *
 * ```js
 * import { groundBySpots, groundSpots, onWall, outerWalls, stepsDrop } from 'roamwright/geometry/premises/house-ground.js';
 *
 * const heightAt = (x, z) => -0.12 * z, // the finished ground, as `layCountry(...).heightAt` gives it
 *   walls = outerWalls([[0, 0], [12, 0], [12, 8], [0, 8]]), // prettier-ignore
 *   door = { wall: walls.find(({ az, ax }) => ax > 0.9 && az === 0), u: 6 },
 *   heights = groundSpots(walls, door).map(([x, z]) => heightAt(x, z)), // kept in a table
 *   { groundAt, before } = groundBySpots(heights, walls),
 *   floor = groundAt(...onWall(door.wall, door.u, 0.6)) + 0.6;
 * console.log(stepsDrop(before, floor, 1.5)); // metres from the door down to where its steps end
 * ```
 *
 * @level part
 * @need a house on uneven ground whose door is neither buried nor in the air
 * @module
 */
import { polygonArea } from '../../math/plane/polygon.js';
import { flightLength } from '../towns/house-fittings.js';

/** How the places are set. */
export const HOUSE_GROUND = Object.freeze({
  every: 1.6, // metres between two places before a wall at the most,
  before: 0.6, // and how far before it they are
  ahead: 0.3, // metres between two of those on the way out of the door,
  count: 16, // and how many of these there are
});

/**
 * @param {number[][]} outline `[x, z]` corners, either way round.
 * @returns {{ from: number[], to: number[], far: number, ax: number, az: number }[]} The walls as one sees them from outside: each `from` its left end `to` its right one, `ax` and `az` the way along it, `far` its
 *   length.
 */
export function outerWalls(outline) {
  const isTurned = polygonArea(outline) < 0;
  return outline.map((point, i) => {
    const next = outline[(i + 1) % outline.length],
      [from, to] = isTurned ? [next, point] : [point, next],
      far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return { from, to, far, ax: (to[0] - from[0]) / far, az: (to[1] - from[1]) / far };
  });
}

/**
 * @param {ReturnType<typeof outerWalls>[number]} wall
 * @param {number} u Metres along it from its left end.
 * @param {number} [out=0] Metres out from it.
 * @returns {number[]} `[x, z]`
 */
export const onWall = ({ from, ax, az }, u, out = 0) => [from[0] + ax * u - az * out, from[1] + az * u + ax * out];

const piecesOf = ({ far }) => Math.ceil(far / HOUSE_GROUND.every);

/**
 * The places round a house and before its door at which the finished ground is worked out.
 *
 * @param {ReturnType<typeof outerWalls>} walls
 * @param {{ wall: ReturnType<typeof outerWalls>[number], u: number }} door The wall its door is in, and how far along it.
 * @returns {number[][]} `[x, z]`, the last {@link HOUSE_GROUND}`.count` of them those before the door.
 */
export const groundSpots = (walls, door) => [
  ...walls.flatMap(wall =>
    Array.from({ length: piecesOf(wall) + 1 }, (_, i) => onWall(wall, (wall.far * i) / piecesOf(wall), HOUSE_GROUND.before)),
  ),
  ...Array.from({ length: HOUSE_GROUND.count }, (_, i) => onWall(door.wall, door.u, (i + 1) * HOUSE_GROUND.ahead)),
];

/**
 * The ground by what is known of it at those places.
 *
 * @param {number[]} heights The finished ground at each of {@link groundSpots}, metres.
 * @param {ReturnType<typeof outerWalls>} walls The walls these were laid along.
 * @returns {{ groundAt: (x: number, z: number) => number, before: (out: number) => number, lowest: number }} `groundAt` beside the nearest wall, `before` the door by the metres from it, `lowest` along the walls.
 */
export function groundBySpots(heights, walls) {
  const { ahead, count } = HOUSE_GROUND,
    between = (from, pieces, share) => {
      const at = Math.max(0, Math.min(pieces, share)),
        i = Math.min(pieces - 1, Math.floor(at));
      return heights[from + i] + (heights[from + i + 1] - heights[from + i]) * (at - i);
    },
    starts = [];
  let from = 0;
  for (const wall of walls) {
    starts.push(from);
    from += piecesOf(wall) + 1;
  }
  return {
    groundAt(x, z) {
      let [best, least] = [null, Infinity];
      walls.forEach((wall, i) => {
        const [dx, dz] = [x - wall.from[0], z - wall.from[1]],
          along = Math.max(0, Math.min(wall.far, dx * wall.ax + dz * wall.az)),
          away = Math.hypot(dx - along * wall.ax, dz - along * wall.az);
        if (away < least) [best, least] = [[starts[i], piecesOf(wall), (along / wall.far) * piecesOf(wall)], away];
      });
      return between(...best);
    },
    before: out => between(from, count - 1, out / ahead - 1),
    lowest: Math.min(...heights.slice(0, from)),
  };
}

/**
 * How far down it is from a door to the ground where its steps end: the lower that lies, the more of them there are, and the farther out they end.
 *
 * @param {(out: number) => number} groundAhead The ground's height by the metres from the door the way the steps go.
 * @param {number} floor The door's floor, metres.
 * @param {number} landing How far the landing before the first step reaches, metres.
 * @param {number[]} [within=[0.12, 2.4]] The least and the most it may be.
 * @returns {number} Metres, as `drop` of the fitting `doorSteps`.
 */
export function stepsDrop(groundAhead, floor, landing, [least, most] = [0.12, 2.4]) {
  let drop = floor - groundAhead(landing);
  for (let i = 0; i < 6; i++) drop = Math.max(least, Math.min(most, floor - groundAhead(landing + flightLength(drop))));
  return drop;
}
