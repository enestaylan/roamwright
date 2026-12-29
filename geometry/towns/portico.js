/**
 * Columns and porticoes: a column as a stack of drums (a base, a shaft, a capital) and a square abacus, and a colonnade, a row
 * of such columns along one axis of a frame with the beams it carries laid over their tops (an entablature, a cornice, the
 * portico's roof back to its hall). The stylobate or podium under them, and the stairs up to it, stay the caller's: they differ
 * by building. Built into any builder with `add(geometry, color, matrix)` and `box(x, y, z, w, h, d, color)` (y the bottom),
 * in a frame of `u` across, `y` up and `v` along, placed at (u, y, -v). Worker-safe (no DOM or WebGL).
 *
 * ```js
 * const parts = plainColumn(0.7, 5);
 * columnStack(into, 0, 0, 0, { parts, color: [0.6, 0.56, 0.48] });
 * ```
 *
 * @level part
 * @need a row of columns before a temple or a palace
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';

/**
 * One drum of a column, from the foot up.
 * @typedef {object} ColumnPart
 * @property {number} width Across, metres.
 * @property {number} height Metres.
 * @property {string} [shape='cyl16'] The unit shape's key (`createUnitShapes`), round by default.
 * @property {boolean} [box=false] A square block (an abacus or a plinth) rather than a unit shape.
 * @property {number|((index: number) => number)} [shade] The stone's colour darkened or lightened (`dim`), for the column's
 *   index in its row; the colour as it is when left out.
 */

/**
 * A plain column's drums for a shaft `height` high and `width` across: a base, the shaft, a capital and its abacus.
 *
 * @returns {object[]} The drums, from the foot up.
 */
export function plainColumn(width, height) {
  return [
    { width: width * 1.44, height: 0.32, shade: 1.02 },
    { width, height, shade: 1.04 },
    { width: width * 1.22, height: 0.24, shade: 1.05 },
    { width: width * 1.5, height: 0.3, box: true, shade: 1.06 },
  ];
}

/**
 * A column at (u, v) standing on `y`: its drums stacked from the foot up.
 * @param {{ add: Function, box: Function }} B The builder.
 * @param {number} u
 * @param {number} y The floor it stands on.
 * @param {number} v
 * @param {object} [options]
 * @param {ColumnPart[]} options.parts From the foot up.
 * @param {number[]} options.color The stone's colour, `[r, g, b]` (`C`).
 * @param {number} [options.index=0] Its place in its row, for a shade that alternates.
 * @param {object} [options.shapes] The unit shapes.
 * @param {Function} [options.transform] `TRS`.
 * @returns {number} The height of its top.
 */
export function columnStack(B, u, y, v, { parts, color, index = 0, shapes = defaultUnitShapes(), transform = defaultTransform }) {
  let at = y;
  for (const part of parts) {
    const shade = typeof part.shade === 'function' ? part.shade(index) : part.shade,
      c = shade === undefined ? color : dim(color, shade);
    if (part.box) B.box(u, at, -v, part.width, part.height, part.width, c);
    else B.add(shapes[part.shape ?? 'cyl16'], c, transform(u, at, -v, part.width, part.height, part.width));
    at += part.height;
  }
  return at;
}

/**
 * A beam laid over a colonnade's tops, along its row.
 * @typedef {object} PorticoBeam
 * @property {number} length Along the row, metres.
 * @property {number} height Metres.
 * @property {number} depth Across the row, metres.
 * @property {number} [at] The line across the row its middle lies on; the columns' line when left out.
 * @property {number} [up=0] Above the columns' tops.
 * @property {number} [shade] The stone's colour darkened or lightened.
 */

/**
 * A row of columns along `u` or `v` and the beams over them.
 * @param {{ add: Function, box: Function }} builder The builder.
 * @param {object} o
 * @param {'u'|'v'} [o.along='u'] The axis the row runs along.
 * @param {number} o.line The columns' line on the other axis.
 * @param {number} o.center The row's middle along its axis.
 * @param {number} o.count Columns.
 * @param {number} o.spacing Metres from one column's middle to the next.
 * @param {number} o.y The floor they stand on.
 * @param {ColumnPart[]} o.parts Each column's drums (`plainColumn` for a plain one).
 * @param {PorticoBeam[]} [o.beams] Laid over the tops in order.
 * @param {number[]} o.color The stone's colour, `[r, g, b]` (`C`).
 * @param {(u: number, v: number, index: number) => void} [o.solid] Told of each column's middle, to stand solid.
 * @param {object} [o.shapes] The unit shapes.
 * @param {Function} [o.transform] `TRS`.
 * @returns {number} The height of the columns' tops (where the beams start).
 */
export function colonnade(builder, { along = 'u', line, center, count, spacing, y, parts, beams = [], color, solid, shapes, transform }) {
  const first = center - (spacing * (count - 1)) / 2;
  let top = y;
  for (let i = 0; i < count; i++) {
    const at = first + i * spacing,
      [u, v] = along === 'u' ? [at, line] : [line, at];
    top = columnStack(builder, u, y, v, { parts, color, index: i, shapes, transform });
    solid?.(u, v, i);
  }
  for (const beam of beams) {
    const across = beam.at ?? line,
      c = beam.shade === undefined ? color : dim(color, beam.shade),
      y0 = top + (beam.up ?? 0);
    if (along === 'u') builder.box(center, y0, -across, beam.length, beam.height, beam.depth, c);
    else builder.box(across, y0, -center, beam.depth, beam.height, beam.length, c);
  }
  return top;
}
