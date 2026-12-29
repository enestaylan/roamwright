/**
 * What is drawn on a face and the old scars across it, as one small image that a near head's skin is coloured by
 * (rendering/materials/person-skin.js): a line's edge is finer than the net of the skin, whose points alone would leave it a smear.
 * The image lies on the face's own coordinates (person-head.js, `aFace`): round the head from the one ear to the other, and up it.
 * Plain numbers, so that a worker can draw it.
 *
 * ```js
 * const marks = faceMarks({ scars: [[-30, 20, -12, -18, 2.4]] }); // from here to there, and how wide: millimetres
 * ```
 *
 * @level matter
 * @need war paint, a tattoo or a scar across a face
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { headForm } from './head-form.js';

/** How the pictures drawn on a face are laid on it: `ROUND` millimetres of the picture to each radian round the head. */
const ROUND = 80, // millimetres of the face's coordinate for each radian round the head
  BYTE = 255,
  STEPS = [24, 16], // the sculpted head's outline is read at so many places round and up, and evened between them
  FARTHEST = 150;
/** The image, all the way round the head and over it: its texels across and up, how far round it reaches either way, and between which heights (millimetres). */
const MARKS = { across: 896, up: 384, wide: Math.PI * ROUND, low: -128, high: 130 };
let outline = null;
// How far from its axis the sculpted head's skin lies, at each bearing and height of a coarse grid.
function radii() {
  if (outline) return outline;
  const [round, up] = STEPS;
  outline = new Float32Array((round + 1) * (up + 1));
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= round; i++) {
      const a = ((i / round) * MARKS.wide) / ROUND,
        y = lerp(MARKS.low, MARKS.high, j / up);
      let r = FARTHEST;
      for (let k = 0; k < 40; k++) r -= Math.max(0, headForm.distance(Math.sin(a) * r, y, Math.cos(a) * r)) * 0.8;
      outline[j * (round + 1) + i] = r;
    }
  return outline;
}

/**
 * How strongly a scar shows at a place of a face.
 * @param {number[][]} scars - From x, y to x, y, and how wide.
 * @param {number} x
 * @param {number} y
 * @param {number} soft - How far its edge runs out (millimetres).
 * @returns {number}
 */
function scarAt(scars, x, y, soft) {
  let most = 0;
  for (const [ax, ay, bx, by, wide] of scars) {
    const [dx, dy] = [bx - ax, by - ay],
      t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1),
      off = Math.hypot(x - ax - dx * t + 1.6 * Math.sin(t * 7), y - ay - dy * t);
    most = Math.max(most, 0.85 * sstep(wide + soft, wide * 0.4, off));
  }
  return most;
}

/**
 * How strongly a face is painted at a place: a design ends at the ears, unless it goes `around` the head.
 * @param {{ at: function(number, number, number): number, around?: boolean }} paint
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
const paintedAt = (paint, x, y, z) => (z > 0 || paint.around ? clamp(paint.at(Math.abs(x), y, z), 0, 1) : 0);

/**
 * @param {{ paint?: { colour: number[], at: function(number, number, number): number }, scars?: number[][], raw?: boolean }} look - `raw`: its
 *   cuts are open.
 * @returns {?{ data: Uint8Array, colour: number[], raw: boolean }} Two bytes to a texel, how strongly it is painted and how strongly scarred, and
 *   the paint's colour; nothing for a face with neither.
 */
function faceMarks({ paint, scars = [], raw = false }) {
  if (!paint && !scars.length) return null;
  const { across, up, wide, low, high } = MARKS,
    [round, rows] = STEPS,
    radius = radii(),
    data = new Uint8Array(across * up * 2);
  for (let j = 0; j < up; j++) {
    const v = (j + 0.5) / up,
      y = lerp(low, high, v),
      row = Math.min(rows - 1, Math.floor(v * rows)),
      dv = v * rows - row;
    for (let i = 0; i < across; i++) {
      const u = ((i + 0.5) / across) * 2 - 1,
        side = Math.abs(u) * round,
        column = Math.min(round - 1, Math.floor(side)),
        du = side - column,
        at = row * (round + 1) + column,
        r = lerp(lerp(radius[at], radius[at + 1], du), lerp(radius[at + round + 1], radius[at + round + 2], du), dv),
        a = (u * wide) / ROUND,
        [x, z] = [Math.sin(a) * r, Math.cos(a) * r],
        o = (j * across + i) * 2;
      if (paint) data[o] = Math.round(paintedAt(paint, x, y, z) * BYTE);
      if (scars.length && z > 20) data[o + 1] = Math.round(scarAt(scars, x, y, 0.7) * BYTE);
    }
  }
  return { data, colour: paint?.colour ?? [0, 0, 0], raw };
}

export { MARKS, ROUND, faceMarks, paintedAt, scarAt };
