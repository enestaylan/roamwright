/**
 * The footprints of a town's buildings for the sheet of its land (`paintLandSheet`'s `plots`), read from the parts the town was built of.
 *
 * ```js
 * const house = { x: 4, z: 8, sx: 9, sy: 6, sz: 7, col: [0.6, 0.5, 0.4] }; // a part of a town that createTowns built
 * const plots = townPlots({ items: { box: [house] } }); // for paintLandSheet
 * ```
 *
 * @level page
 * @need the houses of a town on a map
 * @module
 */

/**
 * @param {{ items: Record<string, Array<{ x: number, z: number, sx: number, sy: number, sz: number, ry?: number, col: number[] }>> }} town A town
 *   as `createTowns` builds it.
 * @param {object} [options]
 * @param {number} [options.height=2.2] Metres: what is lower than this is no building, but a stall, a post, a step;
 * @param {number} [options.width=1.6] and what is narrower.
 * @param {Array<[number, number]>} [options.shade] How red, green and blue of a wall become the sheet's: the least, and how much of the wall's.
 * @returns {Array<{ x: number, z: number, w: number, d: number, r: number, c: boolean, f: string }>}
 */
export function townPlots(
  { items },
  {
    height = 2.2,
    width = 1.6,
    shade = [
      [52, 150],
      [44, 140],
      [36, 120],
    ],
  } = {},
) {
  const paper = colour => `rgb(${shade.map(([least, share], i) => (least + colour[i] * share) | 0).join(',')})`;
  return ['box', 'cyl', 'cyl16'].flatMap(shape =>
    (items[shape] ?? [])
      .filter(part => part.sy > height && Math.min(part.sx, part.sz) > width)
      .map(({ x, z, sx, sz, ry = 0, col }) => ({ x, z, w: sx, d: sz, r: ry, c: shape !== 'box', f: paper(col) })),
  );
}
