/**
 * A line as a hand draws it: a finger in the sand, a dagger's point on a wall, chalk on a floor, a pen on a page. It is one shape whose corners
 * follow the hand, so that the first of them are the line half drawn (`createDrawnLine`, rendering/land/laid-marks.js, shows it so).
 *
 * ```js
 * import { Mesh, MeshBasicMaterial } from 'three';
 * import { drawnLine } from 'roamwright/geometry/shapes/drawn-line.js';
 *
 * const strokes = [[[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], [[0, 0, 0.1], [0, 0, -0.2]]]; // a hull, then its mast
 * const line = new Mesh(drawnLine(strokes, { thick: 0.02, color: [0.2, 0.13, 0.06] }), new MeshBasicMaterial({ vertexColors: true }));
 * ```
 *
 * @level part
 * @need the shape of a line drawn by hand in sand, on a wall or on a page, with what the point pushed up beside it
 * @module
 */
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { cross, unit } from '../../math/numbers/vectors.js';

/**
 * A stroke with points set in between, so that it grows evenly as it is drawn and bends where it is told to.
 *
 * @param {number[][]} points `[x, y, z]` metres.
 * @param {number} most The longest stretch between two of them, metres.
 * @returns {number[][]} The same way, in more points.
 */
export function finerStroke(points, most) {
  const finer = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      many = Math.max(1, Math.ceil(Math.hypot(...b.map((v, k) => v - a[k])) / most));
    for (let n = 1; n <= many; n++) finer.push(a.map((value, k) => value + ((b[k] - value) * n) / many));
  }
  return finer;
}

/**
 * Draws the strokes, one after another. A stroke is a ribbon on the face it is drawn on; with a `ridge` what the point has pushed up stands along both its sides.
 *
 * @param {number[][][]} strokes Each its points `[x, y, z]`, metres, in the order they are drawn.
 * @param {object} [options]
 * @param {number} [options.thick=0.02] How broad, metres.
 * @param {number[]} [options.color=[0, 0, 0]] Linear colour.
 * @param {number[]} [options.faces=[0, 1, 0]] The way the face looks it is drawn on, a unit vector.
 * @param {number[]} [options.ledge=[0, 1, 0]] And the way a ledge or a step looks that the line crosses, where it runs into or out of that face.
 * @param {number} [options.over=0.003] How far over the face it lies, metres.
 * @param {{ color: number[], broad?: number, high?: number }} [options.ridge] What stands along its sides: its colour, how broad (a share of the line's
 *   breadth, 0.4) and how high (metres, 0.004).
 * @returns {BufferGeometry} With places, normals and colours.
 */
export function drawnLine(strokes, { thick = 0.02, color = [0, 0, 0], faces = [0, 1, 0], ledge = [0, 1, 0], over = 0.003, ridge } = {}) {
  const places = [],
    normals = [],
    colors = [],
    index = [],
    half = thick / 2,
    // across the line: how far from its middle, how high over the face, its colour
    rows = ridge
      ? [
          [-1 - 2 * (ridge.broad ?? 0.4), 0, ridge.color],
          [-1 - (ridge.broad ?? 0.4) * 0.8, ridge.high ?? 0.004, ridge.color],
          [-0.9, 0, color],
          [0.9, 0, color],
          [1 + (ridge.broad ?? 0.4) * 0.8, ridge.high ?? 0.004, ridge.color],
          [1 + 2 * (ridge.broad ?? 0.4), 0, ridge.color],
        ]
      : [
          [-1, 0, color],
          [1, 0, color],
        ];
  for (const points of strokes)
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]],
        way = unit(b.map((value, k) => value - a[k])),
        out = way.reduce((sum, value, k) => sum + value * faces[k], 0),
        looks = Math.abs(out) > 0.7 ? ledge : faces,
        aside = unit(cross(looks, way)),
        from = places.length / 3;
      // each stretch goes on by half its breadth, so that two meet in a corner
      for (const [end, on] of [
        [a, -1],
        [b, 1],
      ])
        for (const [off, high, tone] of rows) {
          places.push(...end.map((value, k) => value + way[k] * on * half + aside[k] * off * half + looks[k] * (over + high)));
          normals.push(...looks);
          colors.push(...tone);
        }
      const many = rows.length;
      for (let k = 0; k + 1 < many; k++) {
        const [p, q, r, s] = [from + k, from + k + 1, from + many + k, from + many + k + 1];
        index.push(p, r, s, p, s, q);
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}
