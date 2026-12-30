/**
 * The end of a land that nobody runs against: whoever goes on toward it grows slower and slower and stands before it, walking or flying, and turns back as freely as ever. It is a square or a
 * circle about a middle, or runs beside all ways and places one may visit, as far from each (`borderBeside`).
 *
 * ```js
 * const player = { x: 460, z: 0, vx: 5, vz: 1 };
 * slackenAtBorder(player, { cx: 0, cz: 0, bx: 470, bz: 470 }, 40, 5); // vx is 1.25, vz as it was
 * const border = borderBeside({ lines: [[[0, 0], [900, 0], [900, 700]]], reach: 100 });
 * border.away(300, 80); // 80
 * ```
 *
 * @level matter
 * @need an end of the world without a wall
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';

/**
 * A border that follows what may be visited: a town, the road out of it, the village at its end.
 *
 * @param {object} o Give a line or an outline at least.
 * @param {number[][][]} [o.lines=[]] The ways, `[x, z]` points in metres. @param {number[][][]} [o.outlines=[]] The places, within which one goes as one likes.
 * @param {number} o.reach How far past them the border runs, metres.
 * @returns {{ reach: number, extent: { cx: number, cz: number, bx: number, bz: number }, away: (x: number, z: number, out?: { x: number, z: number }) => number }} `away`: metres from a
 *   spot to the nearest of them, 0 within an outline; `out` then holds the nearest point. `extent`: the oblong all of the land within the border lies in.
 */
export function borderBeside({ lines = [], outlines = [], reach }) {
  if (!(reach > 0)) throw new RangeError('borderBeside: reach is missing: give the metres one gets past the ways');
  const sides = [...lines, ...outlines.map(points => [...points, points[0]])].flatMap(line =>
    line.length > 1 ? line.slice(1).map(([x, z], i) => [...line[i], x, z]) : [[...line[0], ...line[0]]],
  );
  if (!sides.length) throw new RangeError('borderBeside: give a line or an outline');
  const [x0, z0, x1, z1] = [Math.min, Math.min, Math.max, Math.max].map((most, k) => most(...sides.flatMap(side => [side[k % 2], side[(k % 2) + 2]]))); // prettier-ignore
  const packed = Float64Array.from(sides.flat());
  function away(x, z, out) {
    if (out) [out.x, out.z] = [x, z];
    for (const points of outlines) if (insidePolygon(points, x, z)) return 0;
    let least = Infinity;
    for (let i = 0; i < packed.length; i += 4) {
      const ax = packed[i],
        az = packed[i + 1],
        dx = packed[i + 2] - ax,
        dz = packed[i + 3] - az,
        along = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        px = ax + dx * along,
        pz = az + dz * along,
        far = Math.hypot(x - px, z - pz);
      if (far >= least) continue;
      least = far;
      if (out) {
        out.x = px;
        out.z = pz;
      }
    }
    return least;
  }
  return {
    reach,
    extent: { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, bx: (x1 - x0) / 2 + reach, bz: (z1 - z0) / 2 + reach },
    away,
  };
}

// No faster outward than what is left of the way allows: the same whatever a frame lasts.
function outward(speed, off, reach, soft, pace) {
  if (speed * off <= 0) return speed;
  const most = pace * clamp((reach - Math.abs(off)) / soft, 0, 1);
  return Math.sign(speed) * Math.min(Math.abs(speed), most);
}

// The same all round a point.
function slackenRound(traveller, x, z, reach, soft, pace) {
  const dx = traveller.x - x,
    dz = traveller.z - z,
    far = Math.hypot(dx, dz);
  if (far < 1e-6) return;
  const out = (traveller.vx * dx + traveller.vz * dz) / far,
    less = outward(out, far, reach, soft, pace) - out;
  traveller.vx += (less * dx) / far;
  traveller.vz += (less * dz) / far;
}

const nearest = { x: 0, z: 0 };

/**
 * Takes from a traveller's speed what of it leads out, the more the nearer the border is.
 *
 * @param {{ x: number, z: number, vx: number, vz: number }} traveller Metres and metres a second; changed in place.
 * @param {{ cx: number, cz: number, bx: number, bz: number, round?: boolean } | ReturnType<typeof borderBeside>} border Its middle and how far from it the land goes east and south; `round`:
 *   `bx` metres to all sides. Or one beside ways.
 * @param {number} soft Metres before the border at which it begins; 0 changes nothing. @param {number} pace How fast they go where nothing holds them, metres a second.
 */
export function slackenAtBorder(traveller, border, soft, pace) {
  if (!(soft > 0)) return;
  if (border.away) {
    if (border.away(traveller.x, traveller.z, nearest) > border.reach - soft)
      slackenRound(traveller, nearest.x, nearest.z, border.reach, soft, pace);
    return;
  }
  const { cx, cz, bx, bz, round = false } = border;
  if (round) {
    slackenRound(traveller, cx, cz, bx, soft, pace);
    return;
  }
  traveller.vx = outward(traveller.vx, traveller.x - cx, bx, soft, pace);
  traveller.vz = outward(traveller.vz, traveller.z - cz, bz, soft, pace);
}

/**
 * Sets whoever is past a border back on it.
 *
 * @param {{ x: number, z: number }} traveller Changed in place. @param {ReturnType<typeof borderBeside>} border
 */
export function keepInBorder(traveller, border) {
  const far = border.away(traveller.x, traveller.z, nearest);
  if (far <= border.reach) return;
  traveller.x = nearest.x + ((traveller.x - nearest.x) / far) * border.reach;
  traveller.z = nearest.z + ((traveller.z - nearest.z) / far) * border.reach;
}
