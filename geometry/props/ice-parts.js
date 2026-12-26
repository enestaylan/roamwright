/**
 * Ice by the piece: a block of it half sunk in the ground, and icicles along an edge. Both go into a builder drawn with `createIceMaterial`
 * (`rendering/land/ice-material.js`), whose colours are no colours: how white a place is with rime, how much dirt is in it, how stained it is,
 * each 0 to 1.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { iceBlock, icicles } from 'roamwright/geometry/props/ice-parts.js';
 *
 * const into = { ice: new GeometryBuilder() };
 * iceBlock(into, { wide: 5, high: 2.6, deep: 4, dirt: 0.4 });
 * icicles(into, { wide: 6, up: 4, count: 20, long: 1.8 }); // under the edge of a roof
 * ```
 *
 * @level part
 * @need a lump of ice, or icicles under an eave
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { iceBody, layIceBody } from '../stones/ice-block.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

const SKIN = {
  white: [0.45, 0, 1], // rime on it
  dirt: [0.15, 0, 1], // what it has carried down with it
  stain: [0, 0, 1],
  stuff: ['ice'],
};

/** A block of ice as it broke off, its foot in the ground and snow on what looks up. Joints: `top`, and `solids` of one too high to step over. */
export const iceBlock = definePart(
  'iceBlock',
  {
    wide: [2, 0.05, 60, 'm'],
    high: [null, 0.03, 60, 'm'], // over the ground; two thirds of its breadth, if not said
    deep: [null, 0.05, 60, 'm'],
    sunk: [0.3, 0, 0.9], // the share of it that is in the ground
    lean: [0.25, 0, 1.2, 'radians'], // how far it may lie askew
    ...SKIN,
  },
  (into, own) => {
    const { wide, sunk, lean, white, dirt, stain, stuff, seed } = own,
      high = own.high ?? wide * 0.66,
      deep = own.deep ?? wide * 0.8,
      whole = high / (1 - sunk),
      chance = mulberry32(seed),
      at = TRS(0, -whole * sunk, 0, wide, whole, deep, chance() * TAU, (chance() - 0.5) * 2 * lean, (chance() - 0.5) * 2 * lean);
    within(into, stuff, own, builder => layIceBody(builder, iceBody(Math.max(wide, whole, deep), chance()), at, [white, dirt, stain]));
    return {
      top: standAt(own, [0, high, 0], wide * 0.5, deep * 0.5),
      solids: high > 0.45 ? [standAt(own, [0, 0, 0], Math.min(wide, deep) * 0.85, Math.min(wide, deep) * 0.85, { round: true })] : [],
    };
  },
);

/**
 * Icicles that hang from an edge along x, the joint on it: grown together at their roots where they hang thick, ribbed as each thaw left them, a few
 * long ones among many short.
 */
export const icicles = placedPart(
  'icicles',
  {
    wide: [4, 0.05, 400, 'm'], // the edge they hang from
    count: [14, 1, 2000],
    long: [1.2, 0.03, 40, 'm'], // the longest of them
    thick: [0.16, 0.005, 6, 'm'], // the longest's root
    uneven: [0.8, 0, 1], // how short the shortest may be beside it
    frozen: [0, 0, 1], // how flat they lie, frozen to what is behind them: 1 a crust that ran down a wall
    ...SKIN,
  },
  (into, own) => {
    const { wide, count, long, thick, uneven, frozen, white, dirt, stain, stuff, detail } = own,
      chance = mulberry32(own.seed),
      sides = [8, 6, 4][detail],
      steps = [10, 6, 3][detail];
    within(into, stuff, own, builder => {
      for (let i = 0; i < count; i++) {
        const share = 1 - uneven * chance() ** 0.6,
          reach = long * share,
          root = thick * lerp(0.45, 1, share) * (0.8 + 0.4 * chance()),
          x = ((i + 0.15 + 0.7 * chance()) / count - 0.5) * wide,
          [leanX, leanZ] = [(chance() - 0.5) * 0.06 * reach, (chance() - 0.5) * 0.03 * reach],
          by = chance() * TAU;
        sampleSurface(
          builder,
          sides,
          steps,
          (u, v) => {
            const angle = u * TAU,
              ribs = 1 + 0.12 * Math.sin(v * reach * 9 + by) * (1 - v),
              // spread where it hangs from, then an even taper to a point
              r = (root / 2) * ((1 - v) ** 0.75 + 0.7 * sstep(0.12, 0, v)) * ribs;
            return [x + leanX * v + Math.sin(angle) * r, -v * reach, leanZ * v * (1 - frozen) + Math.cos(angle) * r * lerp(1, 0.4, frozen)];
          },
          (u, v) => [lerp(white, Math.min(1, white + 0.35), sstep(0.2, 0, v)), dirt * (1 - 0.6 * v), stain],
        );
      }
    });
    return {};
  },
);
