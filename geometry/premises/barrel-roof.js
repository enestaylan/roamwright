/**
 * A roof that goes over a house from one long side to the other, its ends closed over the walls: a low vault of sheets, or with a ridge two slopes of tiles. Told in a plan as
 * `roof: { kind: 'barrel', rise: 1.6, eave: 0.8 }` or `{ kind: 'gable', ... }` (docs/walk-in-buildings.md); over each four-sided piece of the top storey it runs along the longer side, or the way it is
 * told. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * faces.use(SURFACE.metal, [0.05, 0.05, 0.05], 0.3);
 * layBarrelRoof(faces, [[0, 0], [0, 9], [30, 9], [30, 0]], { top: 12, rise: 1.4, eave: 0.7, ends: { surface: SURFACE.render, colour: [0.7, 0.7, 0.68] } });
 * layBarrelRoof(faces, [[0, 0], [0, 9], [6, 9], [6, 0]], { top: 12, rise: 1.4, ridged: true, along: [1, 0] }); // two slopes, the ridge across the shorter house
 * ```
 *
 * @level part
 * @need a low curved roof over a hall, a school, a dormitory or a station, or a gabled one with a ridge
 * @module
 */
import { OPEN_SKY, SIDE, wallFrame } from '../builder/city-surface.js';

const STRIPS = 14, // faces from eave to eave
  EDGE = 0.18; // metres its edge is high

/**
 * How high it is over the walls' top at a place across it.
 *
 * @param {number} off Metres from the wall it begins at, inward. @param {number} wide From wall to wall. @param {number} rise Its height in the middle.
 * @param {boolean} [ridged=false] Two slopes that meet in a ridge, and no curve.
 * @returns {number} Metres; under nought beyond the walls, over an eave.
 */
export function barrelHeight(off, wide, rise, ridged = false) {
  if (ridged) return rise * (1 - Math.abs(off / (wide / 2) - 1));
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
 * @param {boolean} [o.ridged=false] As {@link barrelHeight} has it. @param {number[] | null} [o.along=null] Which way it runs, `[x, z]`; along the longer side unless told.
 * @param {{ surface: number, colour: number[], wear?: number, seed?: number } | null} [o.ends=null] What the walls under its curved ends are made of, as `CityFaces.use` takes it; open unless given.
 */
export function layBarrelRoof(faces, piece, { top, rise = 1.5, eave = 0.6, over = 0.4, ridged = false, along: way = null, ends = null }) {
  if (piece.length !== 4) throw new RangeError(`a barrel roof lies over four corners, not ${piece.length}: tell the roof its \`parts\``);
  const sides = piece.map((from, i) => wallFrame(from, piece[(i + 1) % 4], 0)),
    runs = ({ frame, length }) => (way ? Math.abs(frame.ax * way[0] + frame.az * way[1]) : length),
    first = runs(sides[0]) + runs(sides[2]) >= runs(sides[1]) + runs(sides[3]) ? 0 : 1,
    { frame, length } = sides[first],
    wide = sides[first + 1].length,
    strips = ridged ? 2 : STRIPS,
    at = off => top + barrelHeight(off, wide, rise, ridged),
    offs = Array.from({ length: strips + 1 }, (_, i) => -eave + ((wide + 2 * eave) * i) / strips), // inward from the first wall
    [u0, u1] = [-over, length + over],
    round = (wide * wide) / 8 / rise + rise / 2,
    leans = Math.hypot(1, (2 * rise) / wide),
    looksAt = (off, middle) =>
      ridged
        ? [0, 1 / leans, ((middle < wide / 2 ? 1 : -1) * 2 * rise) / wide / leans]
        : [0, Math.sqrt(Math.max(0, 1 - ((off - wide / 2) / round) ** 2)), -(off - wide / 2) / round];
  faces.place(frame, OPEN_SKY);
  let along = 0;
  for (let i = 0; i < strips; i++) {
    const [a, b] = [offs[i], offs[i + 1]],
      [low, high] = [at(a), at(b)],
      next = along + Math.hypot(b - a, high - low),
      [la, lb] = [looksAt(a, (a + b) / 2), looksAt(b, (a + b) / 2)];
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
  for (let i = 0; i < strips; i++) {
    const [a, b] = [(wide * i) / strips, (wide * (i + 1)) / strips];
    faces.face([[0, top, -b], [0, top, -a], [0, at(b), -b], [0, at(a), -a]]); // prettier-ignore
    faces.face([[length, top, -a], [length, top, -b], [length, at(a), -a], [length, at(b), -b]]); // prettier-ignore
  }
}
