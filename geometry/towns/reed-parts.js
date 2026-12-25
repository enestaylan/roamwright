/**
 * The parts of a hut of reeds: walls of bundled reeds bound with withies on a low bank of earth, and a roof of thatch in layers. Parts of a
 * house as those of house-parts.js. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { reedWall, thatchRoof } from 'roamwright/geometry/towns/reed-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const kit = houses.kitNew(); // the builders of the kit: `wood`, `wall`, `stone` and the others
 * const into = houses.site(kit, { x: 3, z: 1, seed: 8 });
 * const { eaves } = reedWall(into, { wide: 4, deep: 3.4, high: 2.3 });
 * thatchRoof(into, { at: eaves.at, fits: eaves, rise: 1.9 });
 * ```
 *
 * @level part
 * @need reed walls and thatch for a hut
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { TRS } from '../builder/primitives.js';
import { colorOf, uprightJoint } from './house-parts.js';

const SILL = 0.52, // metres of banked earth and poles under the reeds, which close sloping ground without a plinth of stone
  REED = 0.16, // metres from bundle to bundle
  SUNK = 1.8, // metres the bank goes down under the floor
  BOUND = [0.18, 0.52, 0.84], // where the withies go round, shares of the wall's height
  PLAIN_REED = 0xb8a36c, // sRGB
  PLAIN_THATCH = 0x9c8a58;

// The bundles along one face, each of its own shade: `place(along)` gives where one stands, `door` how much of the middle is a door.
function reedFace(into, house, { across, high, wall, place, tones, thick, door = null }) {
  const count = Math.max(6, Math.round((across - 0.24) / REED));
  for (let i = 0; i < count; i++) {
    const along = -across / 2 + 0.12 + ((i + 0.5) / count) * (across - 0.24),
      foot = door && Math.abs(along) < door.wide * 0.52 ? SILL + door.high : SILL;
    if (high - foot < 0.12) continue;
    const shade = 0.84 + ((i * tones[0] + tones[1]) % 7) * 0.048 + (house.R() - 0.5) * 0.06,
      wide = 0.095 + ((i + thick) % 3) * 0.014,
      [x, z] = place(along);
    into.wood.add(into.shapes.cyl6, dim(wall, shade), TRS(x, foot, z, wide, high - foot, wide));
  }
}

/** Walls of reeds between corner posts, with a low door at the front. */
export const reedWall = definePart(
  'reedWall',
  { wide: [4, 1, 60, 'm'], deep: [3.5, 1, 60, 'm'], high: [2.4, 1, 12, 'm'], found: [0, -50, 200, 'm'], wall: [null] },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { wide, deep, found } = own,
      high = own.high,
      halfWide = wide / 2,
      halfDeep = deep / 2,
      wallHigh = Math.max(0.8, high - SILL),
      door = { wide: Math.min(0.86, wide * 0.28), high: Math.min(1.66, wallHigh - 0.18) },
      wall = colorOf(into, own.wall, house.col, PLAIN_REED),
      [bank, back, pole, withy] = [0.48, 0.72, 0.54, 0.62].map(share => dim(wall, share)),
      leaf = dim(house.tim, 0.52),
      { wood, shapes } = into;
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far)
        return into.far.add('box', { y: -SUNK - found, wide, high: high + SUNK + found, deep, color: wall });
      wood.box(0, -SUNK - found, 0, wide + 0.08, SUNK + found + SILL, deep + 0.08, bank);
      wood.box(0, SILL - 0.02, 0, wide - 0.04, wallHigh + 0.02, deep - 0.04, back); // a backing in shadow behind the reeds
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          wood.add(shapes.cyl6, pole, TRS(x * (halfWide - 0.02), -0.4 - found, z * (halfDeep - 0.02), 0.14, high + 0.42 + found, 0.14));
      for (const z of [-1, 1]) wood.box(0, high - 0.1, z * halfDeep, wide + 0.08, 0.1, 0.1, pole);
      for (const x of [-1, 1]) wood.box(x * halfWide, high - 0.1, 0, 0.1, 0.1, deep + 0.08, pole);
      for (const z of [-1, 1]) {
        const front = z > 0;
        reedFace(into, house, {
          ...{ across: wide, high, wall, tones: [37, front ? 11 : 3], thick: front ? 1 : 0, door: front ? door : null },
          place: along => [along, z * (halfDeep + 0.015)],
        });
        for (const share of BOUND) {
          const y = SILL + wallHigh * share,
            beside = (wide - door.wide) / 2 - 0.1; // the withies stop at the door
          if (!front || y >= SILL + door.high + 0.04) wood.box(0, y, z * (halfDeep + 0.05), wide - 0.08, 0.055, 0.045, withy);
          else if (beside > 0.2)
            for (const x of [-1, 1])
              wood.box(x * (door.wide / 2 + beside / 2 + 0.04), y, z * (halfDeep + 0.05), beside, 0.055, 0.045, withy);
        }
      }
      for (const x of [-1, 1]) {
        const right = x > 0;
        reedFace(into, house, {
          ...{ across: deep, high: SILL + wallHigh, wall, tones: [29, right ? 5 : 13], thick: right ? 1 : 0 },
          place: along => [x * (halfWide + 0.015), along],
        });
        for (const share of BOUND) wood.box(x * (halfWide + 0.05), SILL + wallHigh * share, 0, 0.045, 0.055, deep - 0.08, withy);
      }
      wood.box(0, SILL, halfDeep - 0.01, door.wide - 0.06, door.high, 0.06, leaf);
      for (const x of [-1, 1]) wood.box(x * (door.wide / 2 + 0.04), SILL, halfDeep + 0.03, 0.08, door.high + 0.06, 0.1, pole);
      wood.box(0, SILL + door.high + 0.01, halfDeep + 0.04, door.wide + 0.22, 0.09, 0.12, pole);
    });
    return { eaves: uprightJoint(own, [0, high, 0], { wide, deep, wall }) };
  },
);

/** Thatch in three layers over four slopes, with a pole lashed along its ridge. */
export const thatchRoof = definePart(
  'thatchRoof',
  { wide: [null, 1, 60, 'm'], deep: [null, 1, 60, 'm'], rise: [1.8, 0.2, 20, 'm'], roof: [null], wood: [null] },
  (into, own) => {
    const house = into.houseOf(own.seed),
      { fits, rise } = own,
      wide = own.wide ?? fits?.wide ?? 4,
      deep = own.deep ?? fits?.deep ?? wide,
      roof = colorOf(into, own.roof, house.rc, PLAIN_THATCH),
      pole = colorOf(into, own.wood, fits?.wall && dim(fits.wall, 0.54), PLAIN_REED),
      ridge = Math.max(0.55, Math.abs(wide - deep) * 0.65 + 0.4);
    inFrame(into, own, () => {
      if (own.detail === 2 && into.far) return into.far.add('pyr', { wide: wide + 0.96, high: rise, deep: deep + 0.96, color: roof });
      const layers = [
        { y: -0.14, out: 0.96, high: rise * 0.52, shade: 0.8 },
        { y: rise * 0.12, out: 0.62, high: rise * 0.68, shade: 0.94 },
        { y: rise * 0.32, out: 0.24, high: rise * 0.68, shade: 1.05 },
      ];
      for (const { y, out, high, shade } of layers)
        into.wood.add(into.shapes.pyr, dim(roof, shade), TRS(0, y, 0, wide + out, high, deep + out));
      const [along, across] = wide >= deep ? [ridge, 0.12] : [0.12, ridge];
      into.wood.box(0, rise - 0.06, 0, along, 0.11, across, pole);
    });
    return { top: uprightJoint(own, [0, rise, 0]) };
  },
);
