/**
 * A fountain in a wall: a niche under an arch between piers of dressed stone, spouts of bronze in its back, a tablet over them, and a trough before it, under
 * eaves or a plain coping. One finds it at the corner of a street, in a court, by a stable or on a road over a hill. Its water is the page's: a joint stands at
 * each spout, and one on the trough's water. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 2 });
 * const { spouts } = wallFountain(into, { wide: 2.8, tablet: true, eaves: 0.5 }); // at a street's corner
 * wallFountain(into, { aside: 6, wide: 1.5, high: 1.6, pointed: 0, trough: 0.4 }); // a plain one for whoever goes by
 * wallFountain(into, { aside: 14, wide: 7, high: 2, spouts: 4, trough: 5.6, pointed: 0 }); // where a herd drinks
 * ```
 *
 * @level part
 * @need a drinking fountain in a wall at a street corner, or a long trough under spouts for beasts
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { archway } from './gate-parts.js';
import { uprightJoint } from './house-parts.js';
import { stoneOf } from './stonework-parts.js';

const LEAD = 0x767e83; // on its eaves

/** The fountain, its front forward and the trough before it. Joints: `spouts`, a list; `water`, the trough's, `wide` and `deep`; `top`; and `solids`. */
export const wallFountain = placedPart(
  'wallFountain',
  {
    wide: [2.6, 1, 40, 'm'],
    high: [2.7, 1, 20, 'm'],
    deep: [0.8, 0.3, 10, 'm'],
    pointed: [0.6, 0, 1], // its arch: 0 round
    pier: [0.42, 0.1, 5, 'm'],
    spouts: [1, 1, 40],
    spoutUp: [0.95, 0.2, 5, 'm'],
    tablet: [false], // a slab for words, which it leaves blank
    trough: [1.3, 0.2, 38, 'm'], // how wide
    troughDeep: [0.6, 0.2, 8, 'm'],
    troughHigh: [0.42, 0.1, 3, 'm'],
    eaves: [0, 0, 3, 'm'], // of boards over it, 0 for a coping
    sunk: [0.8, 0, 20, 'm'],
    stone: [0xc2b8a2],
    wood: [0x5e4c3a],
    bronze: [0x7a5a32],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, high, deep, pier, trough, troughDeep, troughHigh, spoutUp, at, bone, seed } = own,
      stone = stoneOf(into, own.stone),
      clear = wide - 2 * pier,
      spring = Math.max(0.5, Math.min(high - 0.35 - clear * 0.6, high * 0.62)),
      builder = into[own.stuff],
      ahead = deep / 2 + troughDeep / 2 - 0.08,
      spots = Array.from({ length: own.spouts }, (_, k) => ((k + 0.5) / own.spouts - 0.5) * Math.min(trough, clear) * 0.92);
    archway(into, { at, bone, seed, wide, deep, high, clear, spring, pointed: own.pointed, ringThick: 0.2, stones: 13, coping: 0.16, copingOut: 0.08, sunk: own.sunk, wall: own.stone, stone: own.stone, stuff: own.stuff, solid: false }); // prettier-ignore
    inFrame(into, own, () => {
      builder.box(0, -own.sunk, -deep / 2 + 0.16, clear + 0.1, high + own.sunk - 0.1, 0.2, dim(stone, 0.86)); // the back of its niche
      if (own.tablet) builder.box(0, spoutUp + 0.42, -deep / 2 + 0.28, clear * 0.52, 0.4, 0.05, dim(stone, 1.1));
      const low = dim(stone, 0.92),
        wall = 0.1;
      for (const side of [-1, 1]) {
        builder.box(0, -own.sunk, ahead + side * (troughDeep / 2 - wall / 2), trough, own.sunk + troughHigh, wall, low);
        builder.box(side * (trough / 2 - wall / 2), -own.sunk, ahead, wall, own.sunk + troughHigh, troughDeep - 2 * wall, low);
      }
      builder.box(0, -own.sunk, ahead, trough - 0.1, own.sunk + troughHigh * 0.3, troughDeep - 0.1, dim(stone, 0.55));
      const bronze = paint(into, own.bronze);
      for (const x of spots) {
        into.metal.box(x, spoutUp - 0.09, -deep / 2 + 0.27, 0.17, 0.17, 0.03, bronze);
        into.metal.box(x, spoutUp - 0.02, -deep / 2 + 0.36, 0.045, 0.045, 0.2, bronze);
      }
      if (own.eaves) {
        const wood = paint(into, own.wood);
        for (let k = 0; k < 5; k++)
          into.wood.box(((k - 2) / 4) * (wide - 0.1), high + 0.16, own.eaves / 2, 0.07, 0.09, deep + own.eaves, wood);
        into.wood.box(0, high + 0.25, own.eaves / 2, wide + 0.5, 0.05, deep + own.eaves + 0.15, dim(wood, 0.9));
        into.metal.box(0, high + 0.3, own.eaves / 2, wide + 0.54, 0.03, deep + own.eaves + 0.19, paint(into, LEAD));
      }
    });
    return {
      spouts: spots.map(x => uprightJoint(own, [x, spoutUp, -deep / 2 + 0.46])),
      water: uprightJoint(own, [0, troughHigh - 0.08, ahead], { wide: trough - 0.2, deep: troughDeep - 0.2 }),
      top: uprightJoint(own, [0, high, 0], { wide, deep }),
      solids: own.solid ? [uprightJoint(own, [0, 0, troughDeep / 2], { wide, deep: deep + troughDeep })] : [],
    };
  },
);
