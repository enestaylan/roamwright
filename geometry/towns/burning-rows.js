/**
 * A fire gone through a town that is laid out in rows (street-rows.js): which of its houses are gutted, which of those still burn, and the soot on what
 * stands near them; each gutted one as four broken walls with fallen rafters; the bed of embers where its floors were; and the fire and the smoke over it,
 * as rows for the world's fires.
 *
 * ```js
 * import { GeometryBuilder, mulberry32 } from 'roamwright';
 * import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
 * import { burnRows, fireOver, guttedHouse } from 'roamwright/geometry/towns/burning-rows.js';
 * import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';
 * import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';
 *
 * const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
 *   quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6, burns: true },
 *   houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) }), // as street-rows.js lays them
 *   random = mulberry32(9);
 * burnRows(houses, { blazes: [[-58, 104], [18, 118]], random }); // then raiseStreetRows raises the others, and each learns its height
 * raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) });
 * const burnt = houses.filter(house => house.burnt),
 *   stone = new GeometryBuilder(), // the town's builder of stone
 *   beds = burnt.map(house => guttedHouse(stone, house, { random })), // for `emberBeds`
 *   fires = fireOver(burnt, { random }); // rows: { type, x, y, z, rate, size, ... }
 * ```
 *
 * @level place
 * @need a quarter of a town on fire, seen from above it
 * @module
 */
import { seedFrom } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { turnedAbout } from '../../math/plane/turned.js';
import { standOnGround } from '../props/on-ground.js';

/** How a fire spreads from its hottest points, metres: gutted `within`, some of them out to `reach`, still `alight` nearest it, soot out to `soot`. */
export const ROW_FIRE = Object.freeze({ within: 9, reach: 15, odds: [0.85, 0.5], alight: 10, most: 30, soot: [14, 34], sooted: 0.45 });

/**
 * Says which houses burnt: each such learns `burnt`, 'alight' or 'cold'; the others, their share of clean wall, `soot`.
 *
 * @param {object[]} houses `planStreetRows`' own. Only those of a quarter that `burns` are touched, where any quarter does.
 * @param {object} told
 * @param {number[][]} told.blazes The hottest points: `[x, z]`.
 * @param {() => number} told.random
 * @param {object} [told.fire] Other measures than ROW_FIRE.
 */
export function burnRows(houses, { blazes, random, fire = {} }) {
  const { within, reach, odds, alight, most, soot, sooted } = { ...ROW_FIRE, ...fire },
    some = houses.some(({ quarter }) => quarter.burns);
  let burning = 0;
  for (const house of houses) {
    if (some && !house.quarter.burns) continue;
    const far = Math.min(...blazes.map(([x, z]) => Math.hypot(house.x - x, house.z - z)));
    house.soot = 1 - sooted * sstep(soot[1], soot[0], far);
    if (far >= reach || random() >= odds[far < within ? 0 : 1]) continue;
    house.burnt = far < alight && burning < most ? 'alight' : 'cold';
    if (house.burnt === 'alight') burning++;
  }
}

/**
 * What stands of a gutted house. It is seen by the hundred, over the roofs and down the lanes: few and large blocks.
 *
 * @param {object} stone The builder of stone.
 * @param {object} house Its `x`, `y`, `z`, `yaw`, `wide`, `deep`, `high` and `burnt`; it learns the height of its tallest wall, `top`.
 * @param {object} told
 * @param {() => number} told.random
 * @param {number} [told.color=0x5a5048] The stone's, sRGB hex.
 * @returns {{ corners: number[][], y: number, phase: number, heat: number }} The bed of embers between its walls, for `emberBeds`.
 */
export function guttedHouse(stone, house, { random, color = 0x5a5048 }) {
  const { x, y, z, yaw, wide, deep, high, burnt } = house,
    lit = burnt === 'alight',
    thick = 0.42,
    beams = { count: 3, long: Math.max(wide, deep) * 0.9, wide: Math.min(wide, deep) * 0.5, raised: high * 0.4, charred: 1 },
    spot = turnedAbout(x, z, yaw),
    [halfWide, halfDeep] = [wide / 2 - thick, deep / 2 - thick];
  house.top = high * (0.8 + 0.2 * random());
  standOnGround(stone, 'houseShell', {
    ...{ x, y, z, yaw, wide, deep, thick, beams, seed: seedFrom(random), high: house.top, stone: color, charred: lit ? 0.75 : 0.9 },
    ...{ fallen: 0.7, course: 0.55, block: 1.3, founded: 1.5, windows: 3, rubble: null, detail: 2, shade: false },
  });
  return {
    corners: [spot(-halfWide, -halfDeep), spot(halfWide, -halfDeep), spot(halfWide, halfDeep), spot(-halfWide, halfDeep)],
    y: y + (lit ? high * 0.3 : 0.35),
    phase: random(),
    heat: lit ? 1 : 0.22,
  };
}

/**
 * The fire over the houses that still burn, now and then with a column of smoke, and the thin smoke of some that are out.
 *
 * @param {object[]} houses The gutted ones, each with its `top`.
 * @param {object} told
 * @param {() => number} told.random
 * @param {[number, number]} [told.columns=[15, 24]] The most columns of smoke over the burning ones, and in all.
 * @returns {object[]} The rows: `{ type: 'fire' | 'smoke', x, y, z, rate, size }` and how hot or dark each is.
 */
export function fireOver(houses, { random, columns = [15, 24] }) {
  const rows = [];
  let smoke = 0;
  for (const { x, y, z, wide, deep, top, burnt } of houses)
    if (burnt === 'alight') {
      rows.push({ type: 'fire', x, y: y + top * 0.55, z, rate: 13, size: 2.2 + random() * 2.8, hot: 1, soot: 0.4 });
      if (random() < 0.5) {
        const aside = { x: x + (random() - 0.5) * wide, y: y + top * 0.3, z: z + (random() - 0.5) * deep };
        rows.push({ type: 'fire', ...aside, rate: 9, size: 1.4 + random() * 1.4, hot: 1, soot: 0.12 });
      }
      if (smoke < columns[0] && random() < 0.6) {
        smoke++;
        rows.push({ type: 'smoke', x, y: y + top + 3, z, rate: 5.5, size: 10 + random() * 6, heat: 1, dark: 0.5 });
      }
    } else if (smoke < columns[1] && random() < 0.22) {
      smoke++;
      rows.push({ type: 'smoke', x, y: y + 2, z, rate: 1.6, size: 5 + random() * 3, heat: 0.15, dark: 0.9 });
    }
  return rows;
}
