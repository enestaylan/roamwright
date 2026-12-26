/**
 * Where the skin of a sculpted beast is, and which bone of its trunk it follows there: what is set on a body (blades, scars, plates) asks this.
 *
 * @level part
 * @module
 */
import { SAURIAN as S } from './saurian-landmarks.js';

/**
 * Finds the skin from within: goes out along a line until the body's field is nothing.
 *
 * @param {{ at: (x: number, y: number, z: number) => number }} field The body's field in hip heights: below 0 within, above 0 outside.
 * @param {number[]} from A point within the body, [x, y, z].
 * @param {number[]} way The unit way to go.
 * @param {number} guess About how far off the skin is: where the search begins. A good one saves steps, and keeps it from the skin of another part.
 * @returns {number[]} The point of the skin [x, y, z], to about a ten-thousandth of a hip height.
 */
function onSkin(field, from, way, guess) {
  let d = guess;
  for (let i = 0; i < 12; i++) {
    const off = field.at(from[0] + way[0] * d, from[1] + way[1] * d, from[2] + way[2] * d);
    d -= off;
    if (Math.abs(off) < 1e-4) break;
  }
  return from.map((v, i) => v + way[i] * d);
}
/**
 * The bone of the trunk at a place along it.
 *
 * @param {{ trunk: number[][] }} build A beast whose trunk is told in stations, each with the name of the bone it follows.
 * @param {number} z How far along the body, in hip heights, the nose to +z.
 * @param {string[]} [bones] The names of the build's bones in its skin's order, for one that has more of them than a saurian.
 * @returns {number} The number of the bone of the nearest station.
 */
function boneOf(build, z, bones) {
  const rows = build.trunk;
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][1] < z) i++;
  const name = rows[z - rows[i][1] < rows[i + 1][1] - z ? i : i + 1][7];
  return S[name] ?? bones.indexOf(name);
}

export { boneOf, onSkin };
