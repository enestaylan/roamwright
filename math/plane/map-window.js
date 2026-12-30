/**
 * A window of a map, laid out as a square of ground: what turns the map's own units into that land's metres, so that a coast, a road or a
 * mountain is written down as it is read off the map. North is -z, and up on the map.
 *
 * ```js
 * import { createMapWindow } from 'roamwright/math/plane/map-window.js';
 *
 * const { at, anchor, path, metres } = createMapWindow({ x: 100, y: 40, span: 200 }, { size: 4000, centre: { x: 0, z: 0 } });
 * at(200, 140); // [0, 0], the middle
 * metres(5); // 100
 * ```
 *
 * @level matter
 * @need put a printed map's coast, roads and mountains into a land's metres
 * @module
 */

/**
 * @typedef {object} MapWindow
 * @property {(mapX: number, mapY: number) => [number, number]} at A point of the map, as [x, z].
 * @property {(mapX: number, mapY: number) => { x: number, z: number }} anchor The same as { x, z }.
 * @property {(points: number[][]) => [number, number][]} path A line of points.
 * @property {(units: number) => number} metres A length.
 * @property {(row: Array<number | object>) => object} upland Higher ground as `createMountainRanges` (math/land/mountain-ranges.js) takes it, from
 *   [x, y, rx, ry, height in metres, how broken it is (0 a smooth swell, 1 a range of bare rock), its shape if it needs one of its own], an
 *   ellipse whose crest runs along its longer radius. A shape: `axis`, the bearing of the crest (0 east, clockwise seen from above), with rx then
 *   along it and ry across it; `face`, the bearing an escarpment's steep face looks toward, its other side a long dip slope; `hills`, how many
 *   small ranges the ellipse holds in place of one.
 * @property {(wide: number, height: number, rough: number, ...crest: number[][]) => object} range The same along a line: its half-width in the map's
 *   units, height in metres and how broken it is, then its crest's points [x, y, the share of the height it stands at there (1 if left out)].
 */

/**
 * Makes it.
 *
 * @param {{ x: number, y: number, span: number }} window The part of the map: its north-west corner and its side, in the map's units.
 * @param {{ size: number, centre: { x: number, z: number } }} ground The square of ground it is laid out on: its side, metres, and its middle.
 * @returns {MapWindow}
 */
export function createMapWindow(window, { size, centre }) {
  const unit = size / window.span, // metres to a unit of the map
    at = (mapX, mapY) => [centre.x - size / 2 + (mapX - window.x) * unit, centre.z - size / 2 + (mapY - window.y) * unit],
    anchor = (mapX, mapY) => {
      const [x, z] = at(mapX, mapY);
      return { x, z };
    };
  return {
    at,
    anchor,
    path: points => points.map(([mapX, mapY]) => at(mapX, mapY)),
    metres: units => units * unit,
    upland: ([mapX, mapY, rx, ry, h, rough, shape]) => ({ ...anchor(mapX, mapY), rx: rx * unit, rz: ry * unit, h, rough, ...shape }),
    range: (wide, h, rough, ...crest) => ({
      crest: crest.map(([mapX, mapY, share = 1]) => [...at(mapX, mapY), share]),
      wide: wide * unit,
      h,
      rough,
    }),
  };
}

/**
 * How far along a ray from the centre of a map a sight can be marked without crossing its rim.
 * A point on the sheet stays where it is. For example, `sightFraction(500, 200, 250, 150)` gives 0.5.
 *
 * @param {number} dx Horizontal offset of the sight from the centre.
 * @param {number} dy Vertical offset, in the same units.
 * @param {number} halfWidth Half the usable width, inside the margin.
 * @param {number} halfHeight Half the usable height.
 * @param {boolean} [round=false] Whether the rim is an ellipse.
 * @returns {number} The fraction to multiply both offsets by.
 */
export function sightFraction(dx, dy, halfWidth, halfHeight, round = false) {
  const x = Math.abs(dx) / halfWidth,
    y = Math.abs(dy) / halfHeight;
  return 1 / Math.max(1, round ? Math.hypot(x, y) : Math.max(x, y));
}
