/**
 * The way from a mark on a great map to the place it stands for: a mark that has a small chart of its own, of an island or a town, opens that place
 * once there is one to go to. The marks given are left as they are, so one survey may serve several books or eras.
 *
 * ```js
 * import { linkCharts } from 'roamwright/runtime/maps/chart-links.js';
 *
 * const { marks, sites } = linkCharts([{ n: 'The skerry', x: 12, y: 40, chart: { id: 'skerry' } }], {
 *   placeOf: ({ chart }) => ({ id: chart.id, space: 'skerryLand', off: [0, 0], fly: true }),
 *   isLand: space => space === 'mainland',
 *   standsAlone: space => space === 'skerryLand',
 * });
 * // marks[0].go is 'skerry', its chart's space 'skerryLand', and sites.skerryLand is [12, 40]
 * ```
 *
 * @level matter
 * @need a mark on the world's map that opens a map of its own, or takes the visitor there
 * @module
 */

/**
 * Links them.
 *
 * @param {object[]} marks The map's marks: `x` and `y` on its sheet, and a `chart` (`{ id }`) where one has it.
 * @param {object} world
 * @param {(mark: object) => { id: string, space: string, off?: number[], fly?: boolean } | undefined} world.placeOf The place a mark's chart is of,
 *   if there is one yet.
 * @param {(space: string) => boolean} world.isLand Whether a space is one of the world's lands, which the map itself shows.
 * @param {(space: string, mark: object) => boolean} world.standsAlone Whether it is a place of its own with a page.
 * @returns {{ marks: object[], sites: Object<string, [number, number]> }} The marks, with `go` where one leads to a place, and where on the sheet each
 *   place of its own stands.
 */
export function linkCharts(marks, { placeOf, isLand, standsAlone }) {
  const sites = {};
  const linked = marks.map(given => {
    const place = given.chart && placeOf(given);
    if (!place) return given;
    if (isLand(place.space)) return { ...given, go: place.id };
    if (!place.off || !place.fly || !standsAlone(place.space, given)) return given;
    sites[place.space] = [given.x, given.y];
    return { ...given, go: place.id, chart: { ...given.chart, space: place.space } };
  });
  return { marks: linked, sites };
}
