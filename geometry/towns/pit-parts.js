/**
 * A pit let into the ground and kerbed with stones, full of water, bark liquor, lime or dye, a pole left in it: a tanner's or a dyer's yard is a few
 * of them in a row. Built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { soakingPit } from 'roamwright/geometry/towns/pit-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * soakingPit(houses.site(houses.kitNew(), { seed: 2 }), { row: 3, gap: 5, liquor: 0x4c2e1d });
 * ```
 *
 * @level part
 * @need a tanner's, a dyer's or a lime burner's pit, or a kerbed pool
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** The pit: its ring of stones, what stands in it, and a pole that leans on the rim. Joint: `top`, on its liquor. */
export const soakingPit = placedPart(
  'soakingPit',
  {
    wide: [3, 0.3, 40, 'm'], // over its kerb
    kerb: [0.4, 0.05, 4, 'm'], // how broad that is
    high: [0.5, 0, 6, 'm'], // how far it stands out of the ground
    full: [0.2, 0, 6, 'm'], // how far under its rim the liquor stands
    stones: [16, 5, 80],
    sunk: [0.4, 0, 6, 'm'],
    liquor: [0x4c2e1d],
    stone: [0x776b58],
    wood: [null],
    pole: [2, 0, 20, 'm'], // how long the pole in it is; 0, there is none
    vary: [0.24, 0, 1],
    solid: [true],
    stuff: ['rubble'],
  },
  (into, own) => {
    const { wide, kerb, high, full, stones, sunk, vary } = own,
      chance = mulberry32(own.seed),
      middle = (wide - kerb) / 2,
      each = (TAU / stones) * middle * 1.06,
      stone = paint(into, own.stone);
    inFrame(into, own, () => {
      for (let i = 0; i < stones; i++) {
        const turn = (i / stones) * TAU,
          tall = high + sunk + (chance() - 0.5) * 0.06;
        into[own.stuff].box(Math.sin(turn) * middle, -sunk, Math.cos(turn) * middle, each, tall, kerb, shaded(stone, vary, chance), turn);
      }
      into.cloth.add(
        into.shapes.cyl16,
        shaded(paint(into, own.liquor), vary * 0.5, chance),
        TRS(0, high - full - 0.05, 0, wide - kerb, 0.05, wide - kerb),
      );
      if (own.pole) {
        const out = own.pole * 0.45;
        stick(
          into.wood,
          [-out * 0.3, high - full, -0.1],
          [out * 1.7, high + own.pole * 0.2, own.pole * 0.27],
          0.078,
          woodOf(into, own.wood),
        );
      }
    });
    return {
      top: uprightJoint(own, [0, high - full, 0], { wide: wide - 2 * kerb, deep: wide - 2 * kerb, round: true }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep: wide, round: true })] : [],
    };
  },
);
