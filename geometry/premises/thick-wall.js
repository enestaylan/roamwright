/**
 * A wall that stands free with holes one sees through and doors one goes through: both its faces, its top, its ends and the sides of its holes, and what of it bars the way. Worker-safe.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { thickWall } from 'roamwright/geometry/premises/thick-wall.js';
 *
 * const faces = new CityFaces().use(SURFACE.stone, [0.6, 0.55, 0.45], 0.4),
 *   solids = thickWall(faces, { from: [0, 0], to: [12, 0], up: [0, 6], thick: 0.6, through: 1.2, holes: [{ u0: 2, u1: 4, v0: 0, v1: 2.4 }, { u0: 6, u1: 7.5, v0: 3, v1: 4.2 }] });
 * ```
 *
 * @level part
 * @need a garden wall with a gate, a screen of stone with square openings, a loggia's back wall
 * @module
 */
import { OPEN_SKY, wallFrame } from '../builder/city-surface.js';
import { wallRound } from './wall-round.js';

const STEP = 0.4; // metres over its foot, or over `floor`, up to which a hole begins that one walks through

/**
 * Builds it, its stuff set.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} o
 * @param {number[]} o.from `[x, z]`, the middle of its thickness. @param {number[]} o.to
 * @param {number[]} o.up Its foot and top, metres.
 * @param {number} [o.thick=0.5]
 * @param {{ u0: number, u1: number, v0: number, v1: number }[]} [o.holes=[]] Metres from `from`, and up.
 * @param {number} [o.floor=o.up[0]] The level one walks at beside it: a hole that begins there is a door.
 * @param {number} [o.through=Infinity] Metres: whoever flies goes through a hole as wide and as high as this, though it begins over the floor; none unless told.
 * @returns {{ points: number[][], y0: number, y1: number, floor: boolean }[]} For `createPrismField`.
 */
export function thickWall(faces, { from, to, up: [low, top], thick = 0.5, holes = [], floor = low, through = Infinity }) {
  const { frame, length } = wallFrame(from, to, 0),
    { ax, az, nx, nz } = frame,
    half = thick / 2;
  faces.place(frame, OPEN_SKY);
  wallRound(faces, { across: [0, length], up: [low, top], holes, out: half });
  for (const { u0, u1, v0, v1 } of holes) faces.recess([u0, u1], [v0, v1], [-half, half]);
  faces.face([[0, top, half], [length, top, half], [0, top, -half], [length, top, -half]]); // prettier-ignore
  faces.face([[0, low, -half], [0, low, half], [0, top, -half], [0, top, half]]); // prettier-ignore
  faces.face([[length, low, half], [length, low, -half], [length, top, half], [length, top, -half]]); // prettier-ignore
  if (low > floor) faces.face([[0, low, -half], [length, low, -half], [0, low, half], [length, low, half]]); // prettier-ignore
  faces.place(wallFrame(to, from, 0).frame, OPEN_SKY);
  const across = holes.map(({ u0, u1, ...hole }) => ({ ...hole, u0: length - u1, u1: length - u0 }));
  wallRound(faces, { across: [0, length], up: [low, top], holes: across, out: half });

  const piece = (u0, u1, y0, y1) => ({
      points: [[u0, half], [u1, half], [u1, -half], [u0, -half]].map(([u, out]) => [from[0] + ax * u + nx * out, from[1] + az * u + nz * out]), // prettier-ignore
      ...{ y0, y1, floor: true },
    }),
    solids = [],
    open = holes.filter(({ u0, u1, v0, v1 }) => v0 <= floor + STEP || Math.min(u1 - u0, v1 - v0) >= through),
    edges = [...new Set([0, length, ...open.flatMap(({ u0, u1 }) => [u0, u1])])].sort((a, b) => a - b);
  // upright strips from one hole's edge to the next: in each the wall stands under, between and over its holes
  for (let i = 1; i < edges.length; i++) {
    const [u0, u1] = [edges[i - 1], edges[i]],
      within = open.filter(hole => hole.u0 < u1 && hole.u1 > u0).sort((a, b) => a.v0 - b.v0);
    let y = low;
    for (const { v0, v1 } of within) {
      if (v0 > y) solids.push(piece(u0, u1, y, v0));
      y = Math.max(y, v1);
    }
    if (y < top) solids.push(piece(u0, u1, y, top));
  }
  return solids;
}
