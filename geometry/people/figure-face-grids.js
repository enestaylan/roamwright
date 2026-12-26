/**
 * The grids a face is sculpted on: its rows from the chin up and its columns across, near and far, and where a point of the
 * face lies on them.
 *
 * ```js
 * const net = withSkullDetail(FACE); // that of a face near by, with the back of the head as fine
 * faceSculpt(headFn(HEAD_PRESETS.skull), net); // its points, their normals and its triangles
 * ```
 *
 * @level part
 * @need the net a face is sculpted on, near or far
 * @module
 */
import { faceGrid } from './face-grid.js';
import { FURROWS, LID_ABOVE, LID_BELOW, LID_LOW, LID_TOP, SEAM } from './head-lines.js';

// The rows of a face from the chin up. Those named for the lips' seam, the lids and an aged brow's furrows are where the
// head's shape has an edge or a crease to lay a row along (head-shape.js).
const CHIN_TO_LIP = [-116, -113, -109.5, -105, -100, -95, -90.5, -87, -84.5, -82, -79.5, -77.6, -76, -74.4, -72.8, -71.2, -69.6, -68.3],
  LIP_TO_EYE = [
    -65.8, -64.5, -63, -61.5, -60, -58.4, -56.4, -54.2, -52, -50, -48.4, -46.8, -45.2, -43.6, -42, -40.2, -38.2, -36, -33.5, -30, -26.5,
    -23, -19.5,
  ],
  UNDER_EYE = [-14, -11.5, -9, -7.2],
  OVER_EYE = [4.1, 5.4, 7.4, 9.6, 12, 14.5],
  BROW = [19, 21.5, 24.5, 28, 33],
  FOREHEAD = [42, 53],
  CROWN = [64, 75, 84, 93, 101, 108, 113.5, 116.8],
  SEAM_ROWS = [SEAM - 0.2, SEAM, SEAM + 0.2],
  LID_ROWS = [LID_LOW, LID_LOW + 0.35, LID_LOW + 1.8, -1.4, LID_TOP - 1.8, LID_TOP - 0.35, LID_TOP],
  FURROW_ROWS = FURROWS.flatMap(y => [y - 4.5, y - 0.8, y, y + 0.8]),
  ACROSS = [
    0, 2.3, 4.6, 7, 9.5, 12, 14.5, 17, 19.4, 21.8, 24.2, 26.6, 29, 31.5, 34, 36.5, 39, 41.4, 43.6, 45.5, 48, 51.5, 55.5, 60, 64.5, 68.5,
    71.5,
  ],
  BEHIND = [84, 96, 109, 124, 141, 160, 180],
  BACK_ROWS = [-109.5, -100, -90.5, -82, -72.8, SEAM, -54.2, -42, -30, LID_BELOW, -1.4, 14.5, 28, 64, 84, 101, 113.5],
  faceRows = forehead =>
    [
      ...CHIN_TO_LIP,
      ...SEAM_ROWS,
      ...LIP_TO_EYE,
      LID_BELOW,
      ...UNDER_EYE,
      ...LID_ROWS,
      ...OVER_EYE,
      LID_ABOVE,
      ...BROW,
      ...forehead,
      ...CROWN,
    ].sort((a, b) => a - b);
/**
 * The grids faces are sculpted on ({@link faceGrid}): `FACE` for a near one, `FACE_OLD` with rows for the furrows of age, `FACE_ONE`
 * for a face with one eye, `FACE_COARSE` for one a few metres off and `FACE_LIGHT` for a face in a crowd.
 */
const FACE = faceGrid(faceRows(FOREHEAD), ACROSS, BEHIND, [...BACK_ROWS, 42]),
  FACE_OLD = faceGrid(faceRows(FURROW_ROWS), ACROSS, BEHIND, [...BACK_ROWS, FURROWS[0]]), // with rows for the furrows of the brow
  FACE_ONE = faceGrid(faceRows([2, 26, 30.5, 36, 39, 42, 47, 53]), ACROSS, BEHIND, [...BACK_ROWS, 42]), // with rows for one eye in the brow
  FACE_COARSE = faceGrid(
    [-115.5, -110, -102, -92, -82, -72.5, SEAM, -63, -56, -48, -42, -36, -31, -24, -14, -5, 2.5, 13, 22, 30, 44, 64, 84, 100, 113],
    [0, 6.5, 13, 19, 31.5, 45.5, 56, 66],
    [80, 100, 125, 152, 180],
    [-102, -82, SEAM, -48, -31, -14, 13, 30, 64, 100],
  ),
  // the light figure's face (lod 2), a few pixels high where it is drawn: the head's outline and its lips' seam
  FACE_LIGHT = faceGrid(
    [-115.5, -102, -82, SEAM, -56, -42, -24, -5, 13, 30, 64, 100, 113],
    [0, 13, 31.5, 56, 66],
    [100, 152, 180],
    [-102, SEAM, -24, 13, 64, 100],
  );

const SKULL_COLUMNS = [80, 89, 98, 107, 116, 125, 134, 143, 152, 161, 170, 180], // degrees around the back of the head
  detailedSkulls = new WeakMap();

/**
 * Keep the frontal anatomy and fill in the back and crown where the cut exposes the skull.
 *
 * @param {object} grid A grid of {@link faceGrid}.
 * @returns {object} The finer grid, made once.
 */
function withSkullDetail(grid) {
  let detail = detailedSkulls.get(grid);
  if (!detail) {
    const backRows = grid.rows.filter((_, i) => grid.used[i * grid.nc]);
    detail = faceGrid(grid.rows, ACROSS, SKULL_COLUMNS, [...backRows, 53, ...CROWN]);
    detailedSkulls.set(grid, detail);
  }
  return detail;
}

export { FACE, FACE_LIGHT, FACE_COARSE, FACE_OLD, FACE_ONE, withSkullDetail };
