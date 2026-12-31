/**
 * Where along a wall a door has floor before it on both sides. Where the room behind narrows, a part of the wall lies before the thickness of the next one: a
 * doorway there would open into that wall, and one would see out of the house through it. Worker-safe.
 *
 * @level part
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxOf, isBeside } from '../../math/plane/shared-edges.js';

const STEP = 0.05, // metres between two places that are tried
  BEFORE = 0.12, // metres before the face of its wall at which there must be floor
  SPARE = 0.01;

const insetOf = ({ kind, thick = 0 }) => (kind === 'outer' ? thick : thick / 2);

/**
 * The place nearest to the one asked for where a doorway is clear.
 *
 * @param {object} wall Of `readBuilding`: `from`, `to`, `length`, `kind`, `thick`.
 * @param {{ round: number[][][], id: number }[]} rooms The one or two it parts.
 * @param {{ walls: object[], wide: number, asked: number, least: number }} o All walls of the storey, how wide the doorway is, where along the wall its middle is asked for, and how near to an end of the wall it may be.
 * @returns {number | null} Metres along the wall; null where it is clear nowhere.
 */
export function clearPlace(wall, rooms, { walls, wide, asked, least }) {
  const [ax, az] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length],
    out = insetOf(wall) + BEFORE,
    tried = boxRound(wall, out),
    sides = rooms.map(room => ({
      room,
      beside: walls
        .filter(each => each !== wall && each.length > 0.01 && (each.a === room.id || each.b === room.id) && !isInLine(each, wall))
        .filter(each => isBeside(tried, boxRound(each, insetOf(each) * 2))) // the others are far from every place that is tried
        .map(lineOf),
    })),
    isClearAt = u =>
      sides.every(({ room, beside }) =>
        // the side the room is on: the one of the two that lies in it
        [out, -out].some(off => {
          const [x, z] = [wall.from[0] + ax * u - az * off, wall.from[1] + az * u + ax * off];
          return isIn(room, x, z) && beside.every(line => farFromLine(line, x, z) > line.inset - SPARE);
        }),
      ),
    known = new Map(),
    isClear = i => {
      if (!known.has(i)) known.set(i, isClearAt(asked + i * STEP));
      return known.get(i);
    },
    half = Math.ceil((wide / 2 - SPARE) / STEP),
    fits = middle => {
      for (let i = middle - half; i <= middle + half; i++) if (!isClear(i)) return false;
      return true;
    };
  for (let i = 0; i * STEP < wall.length; i++)
    for (const middle of i ? [i, -i] : [0]) {
      const u = asked + middle * STEP;
      if (u >= least - SPARE && u <= wall.length - least + SPARE && fits(middle)) return u;
    }
  return null;
}

function boxRound({ from, to }, by) {
  const { x0, z0, x1, z1 } = boxOf([from, to]);
  return { x0: x0 - by, z0: z0 - by, x1: x1 + by, z1: z1 + by };
}

const isIn = ({ round }, x, z) => round.filter(loop => insidePolygon(loop, x, z)).length % 2 === 1;

const isInLine = (a, b) => {
  const [ax, az] = [(b.to[0] - b.from[0]) / b.length, (b.to[1] - b.from[1]) / b.length];
  return [a.from, a.to].every(([x, z]) => Math.abs((x - b.from[0]) * az - (z - b.from[1]) * ax) < 0.03);
};

// A wall as what `farFromLine` asks of it, for it is asked at every place that is tried.
function lineOf({ from: [x0, z0], to, length, kind, thick }) {
  return { x0, z0, ax: (to[0] - x0) / length, az: (to[1] - z0) / length, length, inset: insetOf({ kind, thick }) };
}

// How far a place is from a wall's line, which at a corner that stands into the room goes on by its thickness.
function farFromLine({ x0, z0, ax, az, length, inset }, x, z) {
  const dx = x - x0,
    dz = z - z0,
    along = dx * ax + dz * az,
    beyond = Math.max(0, -inset - along, along - length - inset);
  return Math.hypot(dx * az - dz * ax, beyond);
}
