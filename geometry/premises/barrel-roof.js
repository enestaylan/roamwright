/**
 * A roof that curves over a house from one long side to the other: a low vault of sheets on eaves, its ends closed over the walls. Told in a plan as
 * `roof: { kind: 'barrel', rise: 1.6, eave: 0.8 }` (docs/walk-in-buildings.md); over each four-sided piece of the top storey it runs along the longer side. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.use(SURFACE.metal, [0.05, 0.05, 0.05], 0.3);
 * layBarrelRoof(faces, [[0, 0], [0, 9], [30, 9], [30, 0]], { top: 12, rise: 1.4, eave: 0.7, ends: { surface: SURFACE.render, colour: [0.7, 0.7, 0.68] } });
 * ```
 *
 * @level part
 * @need a low curved roof over a hall, a school, a dormitory or a station
 * @module
 */
import { OPEN_SKY, SIDE, wallFrame } from '../builder/city-surface.js';

const STRIPS = 14, // faces from eave to eave
  EDGE = 0.18; // metres its edge is high

/**
 * How high it is over the walls' top at a place across it.
 *
 * @param {number} off Metres from the wall it begins at, inward. @param {number} wide From wall to wall. @param {number} rise Its height in the middle.
 * @returns {number} Metres; under nought beyond the walls, over an eave.
 */
export function barrelHeight(off, wide, rise) {
  const round = (wide * wide) / 8 / rise + rise / 2,
    aside = off - wide / 2;
  return Math.sqrt(Math.max(0, round * round - aside * aside)) - round + rise;
}

/**
 * Lays it over one piece.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is made of set.
 * @param {number[][]} piece Four corners `[x, z]`, counter-clockwise from above, its sides about square to one another.
 * @param {object} o
 * @param {number} o.top The height of the walls under it, metres. @param {number} [o.rise=1.5] How much higher its middle is.
 * @param {number} [o.eave=0.6] Metres it stands out over the long walls. @param {number} [o.over=0.4] And over the ends.
 * @param {{ surface: number, colour: number[], wear?: number, seed?: number } | null} [o.ends=null] What the walls under its curved ends are made of, as `CityFaces.use` takes it; open unless given.
 */
export function layBarrelRoof(faces, piece, { top, rise = 1.5, eave = 0.6, over = 0.4, ends = null }) {
  if (piece.length !== 4) throw new RangeError(`a barrel roof lies over four corners, not ${piece.length}: tell the roof its \`parts\``);
  const sides = piece.map((from, i) => wallFrame(from, piece[(i + 1) % 4], 0)),
    first = sides[0].length + sides[2].length >= sides[1].length + sides[3].length ? 0 : 1,
    { frame, length } = sides[first],
    wide = sides[first + 1].length,
    at = off => top + barrelHeight(off, wide, rise),
    offs = Array.from({ length: STRIPS + 1 }, (_, i) => -eave + ((wide + 2 * eave) * i) / STRIPS), // inward from the first wall
    [u0, u1] = [-over, length + over],
    round = (wide * wide) / 8 / rise + rise / 2,
    looksAt = off => [0, Math.sqrt(Math.max(0, 1 - ((off - wide / 2) / round) ** 2)), -(off - wide / 2) / round];
  faces.place(frame, OPEN_SKY);
  let along = 0;
  for (let i = 0; i < STRIPS; i++) {
    const [a, b] = [offs[i], offs[i + 1]],
      [low, high] = [at(a), at(b)],
      next = along + Math.hypot(b - a, high - low),
      [la, lb] = [looksAt(a), looksAt(b)];
    faces.face([[u0, low, -a], [u1, low, -a], [u0, high, -b], [u1, high, -b]], [[u0, along], [u1, along], [u0, next], [u1, next]], [la, la, lb, lb]); // prettier-ignore
    faces.face([[u0, high - EDGE, -b], [u1, high - EDGE, -b], [u0, low - EDGE, -a], [u1, low - EDGE, -a]]); // prettier-ignore
    along = next;
    // its edge over the ends
    faces.face([[u0, high - EDGE, -b], [u0, low - EDGE, -a], [u0, high, -b], [u0, low, -a]]); // prettier-ignore
    faces.face([[u1, low - EDGE, -a], [u1, high - EDGE, -b], [u1, low, -a], [u1, high, -b]]); // prettier-ignore
  }
  const low = at(-eave);
  faces.slab([u0, u1], [low - EDGE, low], [eave - 0.02, eave + 0.02], SIDE.all);
  faces.slab([u0, u1], [low - EDGE, low], [-wide - eave - 0.02, -wide - eave + 0.02], SIDE.all);
  if (!ends) return;
  faces.use(ends.surface, ends.colour, ends.wear, ends.seed);
  for (let i = 0; i < STRIPS; i++) {
    const [a, b] = [(wide * i) / STRIPS, (wide * (i + 1)) / STRIPS];
    faces.face([[0, top, -b], [0, top, -a], [0, at(b), -b], [0, at(a), -a]]); // prettier-ignore
    faces.face([[length, top, -a], [length, top, -b], [length, at(a), -a], [length, at(b), -b]]); // prettier-ignore
  }
}
