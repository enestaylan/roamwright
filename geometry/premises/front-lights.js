/**
 * The panes of a window that are not all alike, told column by column: a broad fixed light beside a narrow one that opens, a door beside its window, a transom over a sash.
 * And what makes one glazing of several windows: the panels between a window and the one under it, the posts before the inner walls that part one, as deep in the wall as the glass. Worker-safe.
 *
 * ```js
 * import { lightsOf } from 'roamwright/geometry/premises/front-lights.js';
 *
 * // a fixed light two thirds of the breadth, and beside it three panes over one another, the middle one in a sash of its own
 * const lights = [{ wide: 2 }, { wide: 1, rows: [1, 1, 1], sash: 1 }];
 * lightsOf(lights, { u0: 0, u1: 3, v0: 1, v1: 2.5 }).length; // 4 panes
 * ```
 *
 * @level part
 * @need a window with a casement, a transom or a glass door beside a fixed pane, and a glazed strip over many storeys with panels between
 * @module
 */
import { SIDE } from '../builder/city-surface.js';

/**
 * @typedef {object} FrontLight One column of a window's panes, from left to right as seen from outside.
 * @property {number} [wide=1] Its share of the breadth.
 * @property {number[]} [rows=[1]] The shares of its panes in the height, the lowest first.
 * @property {number | number[]} [sash] Which of them open, the lowest 0: each has a frame of its own, a little before the window's.
 */

const SASH = Object.freeze({ bar: 0.075, front: 0.075, back: 0.03 }); // metres: its breadth, and how far before the glass it begins and ends

const LEAST = 0.02, // metres: a piece of a pane narrower than this is none
  LEAST_SASH = 0.3;

const sharesOf = (shares, from, to) => {
  const whole = shares.reduce((sum, share) => sum + share, 0);
  let past = 0;
  return [from, ...shares.map(share => from + ((to - from) * (past += share)) / whole)];
};

/**
 * The panes of such a window.
 *
 * @param {FrontLight[]} lights
 * @param {{ u0: number, u1: number, v0: number, v1: number, whole?: number[] }} hole Metres along the wall and up; `whole`, from where to where it goes, if an inner wall parts it and this is a piece.
 * @returns {{ u0: number, u1: number, v0: number, v1: number, column: number, row: number, isSash: boolean }[]} By columns, from the lowest up, from the middle of one bar to the next.
 */
export function lightsOf(lights, { u0, u1, v0, v1, whole = [u0, u1] }) {
  const across = sharesOf(
    lights.map(({ wide = 1 }) => wide),
    ...whole,
  );
  return lights.flatMap(({ rows = [1], sash = [] }, column) => {
    const up = sharesOf(rows, v0, v1),
      [left, right] = [Math.max(u0, across[column]), Math.min(u1, across[column + 1])];
    if (right - left < LEAST) return [];
    return rows.map((_, row) => ({
      ...{ u0: left, u1: right, v0: up[row], v1: up[row + 1], column, row },
      isSash: right - left > LEAST_SASH && [].concat(sash).includes(row),
    }));
  });
}

/**
 * The bars between them and the frames of those that open; the caller has set the frame's stuff.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {FrontLight[]} lights
 * @param {{ u0: number, u1: number, v0: number, v1: number, whole?: number[] }} hole
 * @param {{ bar: number, deep: number[], sunk: number }} make The breadth of the bars, the back and the front of the frame, and how deep the pane lies.
 */
export function buildLights(faces, lights, hole, { bar, deep, sunk }) {
  const half = bar / 2;
  for (const { u0, u1, v0, v1, row, isSash } of lightsOf(lights, hole)) {
    if (!row && u0 > hole.u0) faces.slab([u0 - half, u0 + half], [hole.v0, hole.v1], deep, SIDE.all - SIDE.top - SIDE.bottom);
    if (row) faces.slab([u0, u1], [v0 - half, v0 + half], deep, SIDE.front + SIDE.back + SIDE.top + SIDE.bottom);
    if (!isSash) continue;
    const { bar: broad, front, back } = SASH,
      // the window's own frame goes round its edge, the bars lie half to either side
      inset = (at, edge) => (Math.abs(at - edge) < 1e-6 ? bar : half),
      [left, right] = [u0 + inset(u0, hole.u0), u1 - inset(u1, hole.u1)],
      [low, high] = [v0 + inset(v0, hole.v0), v1 - inset(v1, hole.v1)],
      before = [back - sunk, front - sunk];
    for (const across of [
      [left, left + broad],
      [right - broad, right],
    ])
      faces.slab(across, [low, high], before, SIDE.all);
    for (const up of [
      [low, low + broad],
      [high - broad, high],
    ])
      faces.slab([left + broad, right - broad], up, before, SIDE.front + SIDE.back + SIDE.top + SIDE.bottom);
  }
}

/**
 * What closes the wall between two windows as deep in it as the glass, so that they are one: the panel under a window (`under: { sunk: true }`), down to the one beneath it or to the floor,
 * and the post before the end of an inner wall that parts one (`post`).
 *
 * @param {object[]} holes Of a front, from left to right.
 * @param {number[]} levels
 * @returns {{ u0: number, u1: number, v0: number, v1: number, deep: number, front: number, stuff: object, sides: number }[]} `deep`, how far back its reveal goes, and `front`, where its face
 *   stands; `sides`, which of the reveal's faces it has (`SIDE`).
 */
export function infillsOf(holes, levels) {
  const windows = holes.filter(({ kind }) => kind === 'window'),
    panels = windows
      .filter(({ under }) => under?.sunk)
      .map(({ u0, u1, v0, storey, sunk = 0.18, under }) => {
        const beneath = windows.filter(other => other.u0 < u1 && other.u1 > u0 && other.v1 < v0 + 1e-6),
          low = beneath.length ? Math.max(...beneath.map(({ v1 }) => v1)) : levels[storey],
          jambs = SIDE.left + SIDE.right;
        return {
          u0,
          u1,
          v0: low,
          v1: v0,
          deep: sunk,
          front: 0.02 - sunk,
          stuff: under,
          sides: beneath.length ? jambs : jambs + SIDE.bottom,
        };
      }),
    posts = windows
      .filter(({ post, whole }) => post && whole)
      .flatMap((piece, i, parted) => {
        const { whole, storey, v0, v1, sunk = 0.18, frame, post } = piece,
          its = other => other.storey === storey && other.v0 === v0 && other.whole[0] === whole[0],
          next = parted.find(other => its(other) && other.u0 > piece.u1),
          isFirst = !parted.some(other => its(other) && other.u0 < piece.u0),
          stuff = { surface: 'paint', colour: frame, wear: 0.2, ...(post === true ? null : post) },
          // a piece too narrow to stay is closed too, up to the jamb
          gaps = [...(isFirst ? [[whole[0], piece.u0, SIDE.left]] : []), next ? [piece.u1, next.u0, 0] : [piece.u1, whole[1], SIDE.right]];
        return gaps
          .filter(([from, to]) => to - from > 1e-4)
          .map(([u0, u1, jamb]) => ({ u0, u1, v0, v1, deep: sunk, front: 0.045 - sunk, stuff, sides: SIDE.top + SIDE.bottom + jamb }));
      });
  return [...panels, ...posts].filter(({ v0, v1 }) => v1 - v0 > 1e-4);
}

/**
 * Which faces the reveal of a window has: none where such an infill goes on from it.
 *
 * @param {{ u0: number, u1: number, v0: number, v1: number }} hole
 * @param {ReturnType<typeof infillsOf>} infills
 * @returns {number} Of `SIDE`.
 */
export function revealSides({ u0, u1, v0, v1 }, infills) {
  const beside = infills.filter(other => other.v0 < v1 && other.v1 > v0),
    inLine = infills.filter(other => other.u0 < u1 && other.u1 > u0),
    open = [
      [beside.some(other => other.u1 === u0), SIDE.left],
      [beside.some(other => other.u0 === u1), SIDE.right],
      [inLine.some(other => other.v0 === v1), SIDE.top],
      [inLine.some(other => other.v1 === v0), SIDE.bottom],
    ];
  return open.reduce((sides, [isOpen, side]) => (isOpen ? sides - side : sides), SIDE.left + SIDE.right + SIDE.top + SIDE.bottom);
}
