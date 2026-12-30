/**
 * A playing court where a map draws one: from the outline of its whole floor, how `playCourt` lays it there. Worker-safe.
 *
 * ```js
 * import { courtOnOutline } from 'roamwright/geometry/towns/court-on-outline.js';
 * import { playCourt } from 'roamwright/geometry/towns/play-court.js';
 *
 * const court = playCourt({ ...courtOnOutline([[0, 0], [17, 0], [17, 36], [0, 36]], 'tennis'), floor: 0x64639a }); // prettier-ignore
 * ```
 *
 * @level part
 * @need a tennis or basketball court from the outline a map has of it
 * @module
 */
import { COURTS } from '../props/court-lines.js';

const LEAST = 0.4; // metres from a line to the floor's edge
const smaller = (court, size) =>
  JSON.parse(JSON.stringify(court), (key, value) =>
    typeof value === 'number' && !['line', 'start', 'end'].includes(key) ? value * size : value,
  );

/**
 * @param {number[][]} points The floor's outline, `[x, z]` metres: an oblong, its corners about square.
 * @param {string | object} [game='tennis'] One of `COURTS` (geometry/props/court-lines.js), or one told in the same words; where the floor has no room for it, it is given smaller, as many a yard's is.
 * @returns {{ game: string | object, at: number[], turn: number, ends: number, sides: number }} Options of `playCourt`: the court lies in the middle, along the way in which the floor reaches farthest.
 */
export function courtOnOutline(points, game = 'tennis') {
  const told = typeof game === 'string' ? COURTS[game] : game;
  if (!told)
    throw new RangeError(
      `courtOnOutline: there is no court "${game}". It is one of ${Object.keys(COURTS).join(', ')}, or { long, wide, lines }.`,
    );
  const [dx, dz, far] = points
      .map(([x, z], i) => {
        const [bx, bz] = points[(i + 1) % points.length];
        return [bx - x, bz - z, Math.hypot(bx - x, bz - z)];
      })
      .reduce((longest, side) => (side[2] > longest[2] ? side : longest)),
    [ux, uz] = [dx / far, dz / far],
    [us, vs] = [points.map(([x, z]) => x * ux + z * uz), points.map(([x, z]) => z * ux - x * uz)],
    [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)],
    isAcross = v1 - v0 > u1 - u0,
    [long, wide] = isAcross ? [v1 - v0, u1 - u0] : [u1 - u0, v1 - v0],
    size = Math.min(1, (long - LEAST * 2) / told.long, (wide - LEAST * 2) / told.wide),
    [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
  if (size <= 0)
    throw new RangeError(`courtOnOutline: the outline is ${long.toFixed(1)} by ${wide.toFixed(1)} metres, no floor for a court`);
  return {
    game: size < 1 ? smaller(told, size) : game,
    at: [u * ux - v * uz, u * uz + v * ux],
    turn: Math.atan2(uz, ux) + (isAcross ? Math.PI / 2 : 0),
    ends: (long - told.long * size) / 2,
    sides: (wide - told.wide * size) / 2,
  };
}
