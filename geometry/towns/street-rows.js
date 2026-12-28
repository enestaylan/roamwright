/**
 * A town seen from over its roofs, laid out in rows: blocks of houses back to back between streets that all run one way, bent by a formula so that none is
 * straight, each house after the quarter it falls in (its breadth, its height, its walls and its roof). It is the plainest way to a whole city that is
 * looked down on from a wall or a hill and not walked in; one that is walked in is a settlement (`createTownPlan`). What a fire does to it is
 * burning-rows.js.
 *
 * ```js
 * import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
 * import { mulberry32 } from 'roamwright';
 * import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';
 * import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';
 *
 * const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
 *   quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6 };
 * const houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) });
 * raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) }); // then `town.build(group)`
 * ```
 *
 * @level place
 * @need a whole city below a wall or a hill, looked down on and never walked in
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { turnedAbout } from '../../math/plane/turned.js';
import { C, TRS, createUnitShapes } from '../builder/primitives.js';

const STACK = 0x5a4e44; // a chimney's plaster, before its soot
/** How the blocks lie, metres, each `[least, up to so much more]`: the two rows of a block, the yard between them, the lane behind it. */
export const STREET_ROWS = Object.freeze({
  front: [6.2, 2.2],
  yard: [0, 2.5],
  back: [6.2, 2.2],
  lane: [3.2, 2.4],
  /** Every so many blocks the lane is a street, so wide. */
  street: { every: 4, wide: 7.5 },
  /** So many houses stand side by side before an alley, and how wide it is. */
  run: [2, 7],
  alley: [2.6, 2.8],
});

/**
 * Lays the houses out.
 *
 * @param {object} told
 * @param {[number, number]} told.across From where to where the streets run, metres along them.
 * @param {[number, number]} told.down From where to where the blocks follow each other, metres.
 * @param {(along: number, down: number) => [number, number]} [told.bend] Where a point of the rows lies on the ground; there, if not said.
 * @param {(x: number, z: number) => object} told.quarterAt The quarter a place belongs to: `wide: [least, more]` of its houses; `whole`, one house taking
 *   the block's full depth; `gap: [odds, least, more]` between two; `stray`, metres a house may stand out of its row; `turn`, radians it may be askew.
 * @param {(spot: object) => number} [told.standsAt] The odds that a house stands there, 0 to 1, of `{ x, z, along, wide, deep, quarter }`.
 * @param {object} [told.rows] Other measures than STREET_ROWS.
 * @param {() => number} told.random
 * @returns {object[]} The houses: `{ x, z, yaw, wide, deep, quarter }`, metres and radians.
 */
export function planStreetRows({ across, down, bend = (along, back) => [along, back], quarterAt, standsAt = () => 1, rows = {}, random }) {
  const { front, yard, back, lane, street, run, alley } = { ...STREET_ROWS, ...rows },
    some = ([least, more]) => least + random() * more,
    houses = [];
  for (let from = down[0], block = 0; from < down[1]; block++) {
    const behind = block % street.every === street.every >> 1 ? street.wide : some(lane),
      deeps = [some(front), some(yard), some(back)],
      whole = deeps[0] + deeps[1] + deeps[2];
    for (const row of [0, 1]) {
      const deep = deeps[row * 2],
        middle = from + (row ? deeps[0] + deeps[1] : 0) + deep / 2;
      let along = across[0] + random() * 9,
        left = Math.floor(some(run));
      while (along < across[1]) {
        const quarter = quarterAt(...bend(along + 3.5, middle)),
          { gap = [0.14, 1.5, 3], stray = 0, turn = 0.08 } = quarter,
          wide = some(quarter.wide),
          at = quarter.whole ? from + whole / 2 : middle,
          [x, z] = bend(along + wide / 2, at),
          [nextX, nextZ] = bend(along + wide / 2 + 1, at),
          spot = { x, z, along: along + wide / 2, wide, deep: quarter.whole ? whole - 0.6 : deep - random() * 1.2, quarter };
        along += wide + (random() < gap[0] ? gap[1] + random() * gap[2] : 0.12);
        if (--left <= 0) {
          along += some(alley);
          left = Math.floor(some(run));
        }
        if ((quarter.whole && row) || random() > standsAt(spot)) continue;
        const { along: _, ...house } = spot;
        house.x += (random() - 0.5) * stray;
        house.z += (random() - 0.5) * stray;
        houses.push({ ...house, yaw: Math.atan2(z - nextZ, nextX - x) + (random() - 0.5) * turn });
      }
    }
    from += whole + behind;
  }
  return houses;
}

/**
 * Raises the houses as the far parts of a town, each a body under a roof, with a chimney; one that is `burnt` (burning-rows.js) is left out.
 *
 * @param {object} town A town of `createTowns`: its `add` and `gableRoof` are used.
 * @param {object[]} houses `planStreetRows`' own; each learns its foot `y` and how `high` its walls are.
 * @param {object} told
 * @param {(x: number, z: number) => number} told.groundAt The ground's height, metres.
 * @param {() => number} told.random
 * @param {[number, number]} [told.origin=[0, 0]] Where the town's ground lies in the world.
 * @param {(house: object) => number} [told.grownAt] The share of its quarter's further height a house may have, 0 to 1.
 * @param {(style: string, at: number[], size: number[], yaw: number, sunk: number) => object | null} [told.dress] The windows its walls show.
 * @param {number} [told.sunk=2.2] Metres its walls go down into the ground.
 */
export function raiseStreetRows(town, houses, { groundAt, random, origin = [0, 0], grownAt = () => 1, dress = () => null, sunk = 2.2 }) {
  for (const house of houses) {
    const { x, z, wide, deep, yaw, quarter, soot = 1 } = house,
      { high, walls, roofs, shade = 0.66, roof, chimney = 0, style, wing = 0 } = quarter;
    house.y = Math.min(groundAt(x - 2, z - 2), groundAt(x + 2, z + 2), groundAt(x, z));
    house.high = high[0] + random() * high[1] * grownAt(house);
    if (house.burnt) continue;
    const at = [origin[0] + x, house.y, origin[1] + z],
      wall = dim(C(pickR(random, walls), 0.16, random), shade * soot),
      roofTone = dim(C(pickR(random, roofs), 0.16, random), soot),
      rise = roof.high[0] + random() * roof.high[1],
      spot = turnedAbout(at[0], at[2], yaw),
      top = house.y + house.high;
    town.add(
      'box',
      at[0],
      at[1] - sunk,
      at[2],
      wide,
      house.high + sunk,
      deep,
      yaw,
      wall,
      0,
      0,
      0,
      dress(style, at, [wide, deep, house.high], yaw, sunk),
    );
    if (random() < (roof.flat ?? 0)) town.add('box', at[0], top, at[2], wide + 0.3, 0.22, deep + 0.3, yaw, roofTone);
    else if (random() < (roof.hip ?? 0)) town.add('pyr', at[0], top, at[2], wide + 0.9, rise + 0.6, deep + 0.9, yaw, roofTone);
    else if (wide >= deep || random() < roof.along)
      town.gableRoof(at[0], top, at[2], deep, rise, wide, yaw + Math.PI / 2, roofTone, wall, 0.7);
    else town.gableRoof(at[0], top, at[2], wide, rise, deep, yaw, roofTone, wall, 0.7);
    if (random() < chimney) {
      const [stackX, stackZ] = spot((random() - 0.5) * wide * 0.6, (random() - 0.5) * deep * 0.3);
      town.add('box', stackX, top - 0.5, stackZ, 0.75, rise + 1.5, 0.75, yaw, dim(C(STACK, 0.15, random), soot));
    }
    if (random() < wing) {
      const [wingX, wingZ] = spot((random() < 0.5 ? -1 : 1) * (wide / 2 + 2.2), 0),
        long = 5 + random() * 2;
      town.add('box', wingX, house.y - sunk, wingZ, 4.6, house.high * 0.7 + sunk, long, yaw, wall);
      town.gableRoof(wingX, house.y + house.high * 0.7, wingZ, 4.6, 1.8, long, yaw, roofTone, wall, 0.6);
    }
  }
}

/**
 * The trees round the houses whose quarter has a `trees: [least, more]`, each a stem and two lumps of leaves.
 *
 * @param {object} builder A builder of vertex colours.
 * @param {object[]} houses The houses, raised.
 * @param {object} told
 * @param {(x: number, z: number) => number} told.groundAt
 * @param {() => number} told.random
 */
export function treesOfRows(builder, houses, { groundAt, random }) {
  const { cyl6, rock } = createUnitShapes();
  for (const { x, z, wide, deep, quarter } of houses)
    for (let left = quarter.trees ? quarter.trees[0] + Math.floor(random() * quarter.trees[1]) : 0; left > 0; left--) {
      const way = random() * TAU,
        out = Math.max(wide, deep) * 0.5 + 3.5 + random() * 4,
        [atX, atZ] = [x + Math.cos(way) * out, z + Math.sin(way) * out],
        foot = groundAt(atX, atZ),
        size = 3.5 + random() * 3,
        light = 0.7 + random() * 0.5;
      builder.add(cyl6, [0.07, 0.055, 0.04], TRS(atX, foot - 0.5, atZ, 0.4, size * 0.8, 0.4));
      builder.add(rock, dim([0.05, 0.085, 0.035], light), TRS(atX, foot + size * 0.9, atZ, size * 1.2, size, size * 1.2, random() * 6));
      const lump = TRS(atX + size * 0.3, foot + size * 1.25, atZ - size * 0.2, size * 0.8, size * 0.7, size * 0.8, random() * 6);
      builder.add(rock, dim([0.06, 0.1, 0.04], light), lump);
    }
}
