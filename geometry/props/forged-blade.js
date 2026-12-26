/**
 * A blade forged along a line: ridged down the middle and ground to an edge on either side. A sword, straight or curved, a spear's head, an
 * axe's bit; and whatever else is thin and runs along a line, a feather's vane or a pennon.
 *
 * ```js
 * const into = new GeometryBuilder();
 * forgeBlade(into, [[0, 0, 0, 0.04], [0, 0.02, 0.5, 0.05], [0, 0.06, 0.8, 0.004]], { steel: [0.6, 0.6, 0.62], flat: [1, 0, 0] });
 * ```
 *
 * @level part
 * @need a blade along a line of my own
 * @module
 */

const EDGE = 1.15; // how much lighter the ground edge is than the ridge

/**
 * A line through points without a corner at any.
 *
 * @param {number[][]} points Each a row of numbers, all as long.
 * @param {number} steps How many places there are between each and the next.
 * @returns {number[][]} The rows.
 */
export function curveThrough(points, steps) {
  const at = i => points[Math.max(0, Math.min(points.length - 1, i))],
    line = [];
  for (let i = 0; i + 1 < points.length; i++)
    for (let s = 0; s < steps; s++) {
      const t = s / steps,
        [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      line.push(
        b.map((v, k) => v + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k])))),
      );
    }
  return [...line, at(points.length - 1)];
}

/**
 * Forges a blade along a line, each side two slopes from the ridge down to its edges.
 *
 * @param {import('../builder/builder.js').GB} builder The builder; the blade follows the bone set in it.
 * @param {number[][]} points The line, each `[x, y, z, how broad]`, from the hilt to the point.
 * @param {object} options
 * @param {number[]} options.steel Its linear colour. A body's builder may know it as a stuff (`tags`), and the ground edge is then of the same.
 * @param {number[]} options.flat The way its flats face, a unit vector.
 * @param {number} [options.thick=0.01] How thick it is at the ridge, metres.
 * @param {number} [options.steps=4] Into how many pieces it is cut from one point of the line to the next.
 */
export function forgeBlade(builder, points, { steel, flat, thick = 0.01, steps = 4 }) {
  const line = curveThrough(points, steps),
    first = builder.count / 3,
    [kept, bone] = [builder.tv, builder.bone],
    bright = steel.map(v => Math.min(1, v * EDGE)),
    rows = line.map(([x, y, z, broad], i) => {
      const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
        along = [0, 1, 2].map(k => after[k] - before[k]),
        long = Math.hypot(...along) || 1,
        across = [
          flat[1] * along[2] - flat[2] * along[1],
          flat[2] * along[0] - flat[0] * along[2],
          flat[0] * along[1] - flat[1] * along[0],
        ],
        ridge = Math.min(thick / 2, broad * 0.4);
      return { middle: [x, y, z], across: across.map(v => v / long), half: broad / 2, ridge };
    });
  builder.tv = builder.tags?.get(steel) ?? kept;
  for (let i = 0; i + 1 < rows.length; i++)
    for (const side of [1, -1])
      for (const edge of [1, -1]) {
        const corner = (row, onEdge) => ({
            place: row.middle.map((v, k) => v + (onEdge ? row.across[k] * row.half * edge : flat[k] * row.ridge * side)),
            facing: row.across.map((v, k) => flat[k] * side * 0.92 + v * edge * 0.39),
            colour: onEdge ? bright : steel,
          }),
          [a, b, c, d] = [corner(rows[i], false), corner(rows[i], true), corner(rows[i + 1], true), corner(rows[i + 1], false)];
        for (const { place, facing, colour } of side * edge > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d])
          builder.raw(...place, ...facing, ...colour, bone, bone, 1);
      }
  builder.triangles(
    first,
    Array.from({ length: builder.count / 3 - first }, (_, k) => k),
  );
  builder.tv = kept;
}
