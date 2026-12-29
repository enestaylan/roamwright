/**
 * The houses of a town as bare bodies: every part of each as its walls and its flat top, nothing more. For a shadow of a whole city, or a picture of it so small that nobody sees a
 * window. Worker-safe.
 *
 * ```js
 * import { prismsOf } from 'roamwright/geometry/towns/city-prisms.js';
 *
 * const corners = prismsOf([{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], height: 90, age: 90, seed: 4 }]);
 * corners.length / 9; // triangles, three corners of x, y and z each
 * ```
 *
 * @level whole
 * @need the bodies of a city's houses, for a shadow or a small model
 * @module
 */
import { trianglesOf } from '../../math/plane/polygon-cut.js';
import { housePartsOf } from './city-building.js';

/**
 * @param {import('./city-building.js').HouseSpec[]} houses The houses.
 * @returns {Float32Array} Triangles, `x, y, z` of each corner, metres; they look outward.
 */
export function prismsOf(houses) {
  const corners = [];
  for (const spec of houses) {
    const { y = 0 } = spec;
    for (const { outline, foot, top } of housePartsOf(spec)) {
      outline.forEach(([ax, az], i) => {
        const [bx, bz] = outline[(i + 1) % outline.length],
          [low, high] = [y + foot, y + top];
        corners.push(ax, low, az, bx, low, bz, bx, high, bz, ax, low, az, bx, high, bz, ax, high, az);
      });
      for (const three of trianglesOf(outline)) for (const [x, z] of three) corners.push(x, y + top, z);
    }
  }
  return new Float32Array(corners);
}
