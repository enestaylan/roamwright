/**
 * The city round a quarter, seen over its roofs and at the end of its streets: blocks of towers on a grid, turned as the city's is, thinner
 * the farther out they lie, with the known towers of its skyline each in its place. The houses are descriptions for `buildHouse`, which
 * `createCityQuarterView` draws in their plainest form as its `beyond`. (`skylineHouses` in `city-skyline.js` is for a quarter with a quay: rows on the far bank.) Worker-safe.
 *
 * ```js
 * import { planSkyline } from 'roamwright/geometry/towns/skyline.js';
 *
 * // a dense grid of towers, with one far above the others
 * const beyond = planSkyline({ seed: 4, turn: 0.5, block: [240, 60], streets: [28, 20], reach: 900, inner: 300, towers: [{ x: 380, z: -930, height: 470, wide: 30 }] });
 * // a low old city of small blocks, one house in twenty a tower
 * planSkyline({ seed: 4, block: [70, 45], streets: [12, 10], reach: 500, inner: 150, heights: [9, 22], tall: { share: 0.05, heights: [50, 80] } });
 * // only the known towers, over a plain
 * planSkyline({ reach: 0, towers: [{ x: -900, z: 200, height: 250, wide: 45, age: 8 }] });
 * ```
 *
 * @level place
 * @need the city beyond a quarter: a skyline of towers on a grid, with the known ones in their places
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const YOUNG = 45, // years under which a house is of glass
  LOW = 26, // metres under which a house is a low one
  banded = (stuff, ...colours) => ({ like: 'ribbon', walls: [[stuff, colours]], trim: [stuff, colours] });

/**
 * How the houses of a skyline are built, by age and height. All are of few faces, their windows drawn in bands: nobody comes near enough to count them.
 */
export const SKYLINE_STYLES = Object.freeze({
  old: [banded('stone', 0xb8ae9a, 0xa79c88), banded('brick', 0x9b7d63, 0xb39271, 0x7d5848), banded('brick', 0xb79f82, 0xa9907a)],
  young: ['glass', 'glass', 'ribbon'],
  low: ['works', banded('brick', 0x8a5a48, 0x9b7d63)],
});

const between = (random, [least, most]) => least + (most - least) * random();

/**
 * @param {object} o
 * @param {number} [o.seed=0] The same seed gives the same skyline.
 * @param {number} [o.x=0] A crossing of the grid, metres. @param {number} [o.z=0]
 * @param {number} [o.turn=0] How far the grid is turned, radians: its long side then runs that far from +x towards -z.
 * @param {number[]} [o.block=[180, 60]] A block's long and short side. @param {number[]} [o.streets=[24, 16]] The gaps between their short ends and between their long sides.
 * @param {number} [o.reach=900] How far out it goes, metres; 0 for none but the known towers. @param {number} [o.inner=0] Within how many metres nothing is put.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether a house may stand there; asked at the corners and the middle of each.
 * @param {number[]} [o.heights=[24, 90]] How high most of its houses are. @param {{ share: number, heights: number[] }} [o.tall] How many are taller, 0 to 1, and how tall.
 * @param {number[]} [o.lots=[34, 70]] How long a house is along its block.
 * @param {{ x: number, z: number, height: number, wide?: number, deep?: number, age?: number, style?: string }[]} [o.towers=[]] The known ones.
 * @param {Partial<typeof SKYLINE_STYLES>} [o.styles] Other ways of building for its `old`, its `young` and its `low` houses.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height.
 * @returns {import('./city-building.js').HouseSpec[]} The houses, the known towers first.
 */
export function planSkyline({
  seed = 0,
  x = 0,
  z = 0,
  turn = 0,
  block = [180, 60],
  streets = [24, 16],
  reach = 900,
  inner = 0,
  isFree = () => true,
  heights = [24, 90],
  tall = { share: 0.2, heights: [100, 190] },
  lots = [34, 70],
  towers = [],
  styles = {},
  heightAt = () => 0,
}) {
  const ways = { ...SKYLINE_STYLES, ...styles },
    random = mulberry32(seed + 77),
    [cos, sin] = [Math.cos(turn), -Math.sin(turn)],
    at = (u, v) => [x + u * cos - v * sin, z + u * sin + v * cos],
    // counter-clockwise seen from above, its first side towards +v
    outlineOf = (u0, u1, v0, v1) => [at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0)],
    houses = [];
  function stand(footprint, height, age, style) {
    const [px, pz] = [0, 1].map(axis => footprint.reduce((sum, point) => sum + point[axis], 0) / footprint.length),
      rows = height < LOW ? ways.low : age < YOUNG ? ways.young : ways.old,
      own = style ?? rows[Math.floor(random() * rows.length)];
    houses.push({
      ...{ footprint, height, age, style: own, x: px, z: pz, y: heightAt(px, pz) },
      ...{ use: 'office', seed: Math.floor(random() * 2 ** 31), sides: footprint.map(() => 'street') },
    });
  }
  for (const { x: tx, z: tz, height, wide = 34, deep = wide, age = 30, style } of towers) {
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([u, v]) => [tx + (u * wide * cos - v * deep * sin) / 2, tz + (u * wide * sin + v * deep * cos) / 2]);
    stand(corners, height, age, style);
  }
  const known = houses.map(({ footprint }) => footprint),
    pitch = [block[0] + streets[0], block[1] + streets[1]],
    [most, rows] = pitch.map(side => Math.ceil(reach / side));
  for (let i = -most; i <= most; i++)
    for (let j = -rows; j <= rows; j++)
      for (const half of [0, 1])
        for (let u = 0; u < block[0] - lots[0] / 2; ) {
          let long = between(random, lots);
          if (block[0] - u - long < lots[0]) long = block[0] - u; // what is left over goes with the last
          const [u0, v0] = [i * pitch[0] + streets[0] / 2 + u, j * pitch[1] + streets[1] / 2 + (half * block[1]) / 2],
            footprint = outlineOf(u0, u0 + long, v0, v0 + block[1] / 2),
            middle = at(u0 + long / 2, v0 + block[1] / 4),
            isTall = random() < tall.share,
            height = between(random, isTall ? tall.heights : heights),
            age = isTall ? between(random, [5, 60]) : between(random, [30, 110]),
            away = Math.hypot(middle[0] - x, middle[1] - z);
          u += long;
          if (away > reach || away < inner) continue;
          if (![middle, ...footprint].every(([px, pz]) => isFree(px, pz) && !known.some(outline => insidePolygon(outline, px, pz))))
            continue;
          if (known.some(outline => outline.some(([px, pz]) => insidePolygon(footprint, px, pz)))) continue;
          stand(footprint, height, age);
        }
  return houses;
}
