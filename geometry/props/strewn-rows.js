/**
 * Rows for `standThings` out of one line of data: so many of a thing strewn round a place, set in a ring or laid along a line, each turned and
 * sized by its own chance. The same seed lays the same rows. What country grows and sheds by itself, built straight into a kit: `strewThings` of `strewn-things.js`. Worker-safe.
 *
 * ```js
 * import { strewnRows } from 'roamwright/geometry/props/strewn-rows.js';
 *
 * // twenty skulls in a ring that look out, and graves over the slope beyond them
 * const rows = [
 *   ...strewnRows({ kind: 'skull', count: 20, from: 8, to: 10, even: true, faces: 'out', seed: 3 }),
 *   ...strewnRows({ kind: 'grassyGrave', count: 46, from: 11, to: 50, seed: 4, between: { long: [1.9, 2.5] }, among: { earth: [0x7c7a4a, 0x6e7046] } }),
 * ];
 * ```
 *
 * @level place
 * @need many of one thing strewn about, in a ring or along a line, from one row of data
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';

/**
 * What is strewn, and how.
 *
 * @typedef {object} Strewn
 * @property {string | string[]} kind Which thing; of several, one after another.
 * @property {number} count
 * @property {number} [x=0] The middle, metres from the set's origin; `z` likewise.
 * @property {number} [z=0]
 * @property {number} [from=0] How near the middle, metres.
 * @property {number} [to=1] How far from it.
 * @property {boolean} [even=false] In a ring at even steps, each a little out of its place; or anywhere between, as thick near as far.
 * @property {number} [towards] A share from 0: how much thicker they lie near `from`. 0, as thick everywhere; 1, most of them close in.
 * @property {[number, number][]} [along] In place of a ring: a line of `[x, z]` they lie along, `to` metres to either side at most, `from` at
 *   least.
 * @property {'any' | 'out' | 'in' | number} [faces='any'] Which way each looks: any way, away from the middle, towards it, or a turn of its own.
 *   Along a line, `out` is away from the line.
 * @property {number} [strays=0.1] Radians a look or a step strays from what was said.
 * @property {number} [up] Metres over the ground, as a row of `standThings` has it; sunk, where it is under nought.
 * @property {(x: number, z: number) => number} [over] What lies on the ground there, metres from the set's origin: how high over the ground each is
 *   put, `up` with it, on the side of a bank for one (`rowsHeight` of `earth-forms.js`).
 * @property {[number, number]} [stops]
 * @property {boolean} [onGround]
 * @property {object} [told] What each is told.
 * @property {Object<string, [number, number]>} [between] Words each is told a number of its own for, between the two.
 * @property {Object<string, any[]>} [among] Words each is told one of these for.
 * @property {(x: number, z: number) => boolean} [keeps] Whether one may lie there, metres from the set's origin; none is laid in its place.
 * @property {{ line: [number, number][], wide: number }[]} [clear] Ways and places kept free of them, metres from the middle: a line of `[x, z]`,
 *   or one place alone, and how wide.
 * @property {number} [seed=1]
 */

/**
 * One line of data as the rows `standThings` takes: a place, a way to look and words of its own for each of so many.
 *
 * @param {Strewn} strewn
 * @returns {import('./things-on-set.js').ThingRow[]} The rows, in the order of its kinds.
 */
export function strewnRows({
  kind,
  count,
  x = 0,
  z = 0,
  from = 0,
  to = 1,
  even = false,
  towards = 0,
  along,
  faces = 'any',
  strays = 0.1,
  up = 0,
  over,
  told,
  between = {},
  among = {},
  keeps = () => true,
  clear = [],
  seed = 1,
  ...row
}) {
  const chance = mulberry32(seed),
    kinds = [kind].flat(),
    way = along && lengths(along),
    rows = [];
  for (let i = 0; i < count; i++) {
    const place = along
        ? beside(along, way, even ? (i + 0.5) / count : chance(), (chance() < 0.5 ? -1 : 1) * lerp(from, to, chance() ** (1 + towards)))
        : around(even ? (i / count) * TAU + (chance() - 0.5) * 2 * strays : chance() * TAU, out(chance(), { from, to, even, towards })),
      looks = typeof faces === 'number' ? faces : faces === 'any' ? chance() * TAU : place.out + (faces === 'in' ? Math.PI : 0),
      own = { ...told };
    // each draws as many numbers as the next, so that leaving one out moves no other
    for (const [word, [least, most]] of Object.entries(between)) own[word] = lerp(least, most, chance());
    for (const [word, list] of Object.entries(among)) own[word] = list[Math.floor(chance() * list.length)];
    const turn = looks + (faces === 'any' ? 0 : (chance() - 0.5) * 2 * strays),
      at = { x: x + place.x, z: z + place.z };
    if (keeps(at.x, at.z) && !clear.some(way => fromLine(way.line, place) < way.wide / 2))
      rows.push({
        ...row,
        ...((up || over) && { up: up + (over?.(at.x, at.z) ?? 0) }),
        kind: kinds[i % kinds.length],
        ...at,
        turn,
        told: own,
      });
  }
  return rows;
}

// How far out one lies: in a ring evenly between the two, over a plot so that no part of it is thicker than another.
function out(chance, { from, to, even, towards }) {
  if (even) return lerp(from, to, chance);
  return Math.sqrt(lerp(from * from, to * to, chance ** (1 + towards)));
}

const around = (angle, far) => ({ x: Math.sin(angle) * far, z: Math.cos(angle) * far, out: angle });

function lengths(line) {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return far;
}

// A place by the share of a line's way and how far to its side, and which way is off the line there.
function beside(line, far, share, off) {
  const gone = share * far.at(-1);
  let i = 1;
  while (i < line.length - 1 && far[i] < gone) i++;
  const [ax, az] = line[i - 1],
    [bx, bz] = line[i],
    t = (gone - far[i - 1]) / (far[i] - far[i - 1] || 1),
    side = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
  return { x: lerp(ax, bx, t) + Math.sin(side) * off, z: lerp(az, bz, t) + Math.cos(side) * off, out: off < 0 ? side + Math.PI : side };
}

// How far a place is from the nearest of a line.
function fromLine(line, { x, z }) {
  let least = Math.hypot(x - line[0][0], z - line[0][1]);
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      [dx, dz] = [bx - ax, bz - az],
      t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return least;
}
