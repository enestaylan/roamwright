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
import { createOutlineField } from '../../math/plane/outline-field.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { TOWER_STYLES, towerStyle } from './tower-styles.js';

// The least and the most years of each time a city was built in, and how much of it is of that time.
const AGES = [
  [100, 128, 5],
  [66, 100, 4],
  [38, 66, 4],
  [0, 38, 4],
];

// What stands opposite a side, metres: over the street, over the yard.
const VIEWS = { street: { gap: 20, rise: 34 }, court: { gap: 9, rise: 22 }, party: { gap: 60, rise: 0 } };

/** The height, metres, from which a house of a skyline stands free on all sides, with windows all round. */
export const TOWER = 58;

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
 * @param {number[]} [o.lots=[34, 70]] How long a tower is along its block; what is lower than {@link TOWER} stands on lots as much shorter as it is low, wall to wall.
 * @param {number} [o.finest=9] How short a lot is at least: a city seen from far off needs no house of ten metres.
 * @param {number} [o.through=0.6] How often one house fills the whole depth of a block at its end, 0 to 1; elsewhere two stand back to back.
 * @param {(x: number, z: number) => number} [o.rise] How high the city is at a place, as a share of `heights` and `tall`: a centre with a low town round it.
 * @param {{ x: number, z: number, height: number, wide?: number, deep?: number, age?: number, style?: string }[]} [o.towers=[]] The known ones.
 * @param {typeof TOWER_STYLES} [o.styles] The kinds of tower it is built of, each chosen by age and height (`towerStyle`).
 * @param {number[][]} [o.ages=[[100, 128, 5], [66, 100, 4], [38, 66, 4], [0, 38, 4]]] When it was built: the least and the most years of each time, and how much of the city is of it.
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
  finest = 9,
  through = 0.6,
  rise = () => 1,
  towers = [],
  styles = TOWER_STYLES,
  ages = AGES,
  heightAt = () => 0,
}) {
  const random = mulberry32(seed + 77),
    [cos, sin] = [Math.cos(turn), -Math.sin(turn)],
    at = (u, v) => [x + u * cos - v * sin, z + u * sin + v * cos],
    // counter-clockwise seen from above, its first side towards +v
    outlineOf = (u0, u1, v0, v1) => [at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0)],
    houses = [];
  function stand(footprint, height, age, style, sides = footprint.map(() => 'street')) {
    const [px, pz] = [0, 1].map(axis => footprint.reduce((sum, point) => sum + point[axis], 0) / footprint.length),
      own = style ?? towerStyle({ height, age }, random, styles);
    houses.push({
      ...{ footprint, height, age, style: own, x: px, z: pz, y: heightAt(px, pz) },
      ...{ use: 'office', seed: Math.floor(random() * 2 ** 31), sides, views: sides.map(side => VIEWS[side]) },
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
    knownAt = createOutlineField(known, { cell: 64 }),
    pitch = [block[0] + streets[0], block[1] + streets[1]],
    [most, rows] = pitch.map(side => Math.ceil(reach / side)),
    often = ages.reduce((sum, [, , share]) => sum + share, 0);
  function ageOf() {
    let left = random() * often;
    return between(random, ages.find(([, , share]) => (left -= share) <= 0) ?? ages.at(-1));
  }
  // Puts a house on a lot, if the lot is free, else two smaller ones where they find room: `depth` tells which part of the block's depth it takes.
  function build(corner, long, [v0, v1], height, back) {
    const [u0, foot] = corner,
      footprint = outlineOf(u0, u0 + long, foot + v0, foot + v1),
      middle = at(u0 + long / 2, foot + (v0 + v1) / 2),
      away = Math.hypot(middle[0] - x, middle[1] - z);
    if (away > reach || away < inner) return;
    const halves = () => {
      if (long < finest * 2) return;
      build(corner, long / 2, [v0, v1], Math.min(height, TOWER * 0.7), back);
      build([u0 + long / 2, foot], long / 2, [v0, v1], Math.min(height, TOWER * 0.7), back);
    };
    if (![middle, ...footprint].every(([px, pz]) => knownAt(px, pz) < 0 && isFree(px, pz))) return halves();
    const round = long + block[1],
      isNear = ([px, pz]) => Math.abs(px - middle[0]) < round && Math.abs(pz - middle[1]) < round && insidePolygon(footprint, px, pz);
    if (known.some(outline => outline.some(isNear))) return halves();
    if (height > TOWER || back === null) return stand(footprint, height, ageOf());
    // wall to wall with its neighbours, its first side on the street
    return stand(back ? footprint : [...footprint.slice(2), ...footprint.slice(0, 2)], height, ageOf(), undefined, [
      'street',
      'party',
      'court',
      'party',
    ]);
  }
  function heightAtPlace(u, v, ends) {
    const isTall = random() < tall.share * (ends ? 1.7 : 0.6);
    return Math.max(9, between(random, isTall ? tall.heights : heights) * (ends ? 1 : 0.85) * rise(...at(u, v)));
  }
  const lotFor = height => Math.max(finest, between(random, lots) * Math.min(1, Math.max(0.16, height / TOWER)));
  for (let i = -most; i <= most; i++)
    for (let j = -rows; j <= rows; j++) {
      const corner = [i * pitch[0] + streets[0] / 2, j * pitch[1] + streets[1] / 2],
        begins = [0, 0],
        ends = [block[0], block[0]];
      if (Math.hypot(...at(corner[0] + block[0] / 2, corner[1] + block[1] / 2).map((p, axis) => p - [x, z][axis])) > reach + block[0])
        continue;
      // at the avenues one house often takes the whole depth
      for (const end of [0, 1]) {
        if (random() > through) continue;
        const height = heightAtPlace(corner[0] + end * block[0], corner[1] + block[1] / 2, true),
          long = Math.min(block[0] * 0.4, Math.max(lots[0] * 0.7, lotFor(height)));
        build([corner[0] + end * (block[0] - long), corner[1]], long, [0, block[1]], height, null);
        for (const half of [0, 1]) if (end) ends[half] -= long; else begins[half] += long; // prettier-ignore
      }
      for (const half of [0, 1])
        for (let u = begins[half]; u < ends[half] - 4; ) {
          const height = heightAtPlace(corner[0] + u, corner[1] + block[1] * half, false);
          let long = lotFor(height);
          if (ends[half] - u - long < finest) long = ends[half] - u; // what is left over goes with the last
          const yard = height < TOWER ? Math.min(block[1] * 0.12, 7) * random() : 0;
          build([corner[0] + u, corner[1]], long, half ? [block[1] / 2 + yard, block[1]] : [0, block[1] / 2 - yard], height, half === 1);
          u += long;
        }
    }
  return houses;
}
