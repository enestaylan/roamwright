/**
 * A roof that has come down into the house it covered: the posts and the plates at the eaves still stand, and the boards hang from them down to
 * the floor in the middle, those there broken or gone.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { fallenRoof } from 'roamwright/geometry/towns/fallen-roof.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 });
 * const { solids } = fallenRoof(into, { wide: 7, deep: 9, high: 2.4, gone: 0.4 }); // both of its slopes, on the ground of a ruin
 * console.log(solids.length);
 * ```
 *
 * @level part
 * @need a farm or a house in ruins, its roof fallen in
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { timber } from '../props/timber.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';

/** One, its ridge along z when it stood. Joints: `eaves`, the two plates' tops, the left first; `solids`. */
export const fallenRoof = placedPart(
  'fallenRoof',
  {
    wide: [6, 0.5, 100, 'm'], // from the eaves on one side to those on the other
    deep: [8, 0.5, 200, 'm'], // along the ridge
    high: [2.5, 0.2, 40, 'm'], // the eaves
    lies: [0.3, 0, 20, 'm'], // how high over the floor the boards come to rest
    posts: [3, 0, 60], // on each side
    post: [0.22, 0.02, 2, 'm'],
    boards: [null, 1, 400], // on each side; about 0.4 m broad, if not said
    thick: [0.05, 0.005, 1, 'm'],
    gone: [0.35, 0, 1], // the share of them that is, in the middle third, where it gave way first
    snapped: [0.2, 0, 1], // the share of the others that broke off on their way down
    wood: [null], // null, the house's
    beams: [null], // the posts' and plates', darker, if not said
    vary: [0.2, 0, 1],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, lies, post, thick, vary, detail } = own,
      count = own.boards ?? Math.max(1, Math.round(deep / 0.4)),
      each = deep / count,
      wood = woodOf(into, own.wood),
      beams = own.beams === null ? wood.map(value => value * 0.6) : woodOf(into, own.beams),
      chance = mulberry32(own.seed),
      piece = (from, to, across, through, color, more) =>
        timber(
          into.wood,
          from,
          to,
          { wide: across, thick: through, ease: detail ? 0 : 0.012, step: 1.6, seed: 1 + chance() * 99, ...more },
          color,
        );
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        const x = (side * wide) / 2;
        for (let i = 0; i < own.posts; i++) {
          const z = own.posts > 1 ? (i / (own.posts - 1) - 0.5) * (deep - post) : 0;
          piece([x, -0.1, z], [x + (chance() - 0.5) * 0.12, high, z], post, post, shaded(beams, vary, chance));
        }
        piece(
          [x, high + post * 0.4, -deep / 2 - post],
          [x, high + post * 0.4, deep / 2 + post],
          post,
          post * 0.8,
          shaded(beams, vary, chance),
        );
        for (let i = 0; i < count; i++) {
          const z = (i + 0.5) * each - deep / 2,
            color = shaded(wood, vary, chance),
            middle = Math.abs(i + 0.5 - count / 2) < count / 6,
            [lost, broke, short, slid, sunk, turned] = Array.from({ length: 6 }, chance);
          if (middle && lost < own.gone) continue;
          const reach = broke < own.snapped ? 0.35 + 0.4 * short : 0.93 + 0.07 * short,
            foot = lies * (0.35 + 1.3 * sunk),
            top = high + post * 0.8 + thick / 2,
            over = side * (0.12 + 0.3 * slid); // the eaves stood out over the plate, and it has slid from there
          piece(
            [x + over, top + (Math.abs(over) * (top - foot)) / (wide / 2), z],
            [x * (1 - reach), top + (foot - top) * reach, z + (turned - 0.5) * each * 0.9],
            each * (0.86 + 0.12 * short),
            thick,
            color,
            { across: [0, 0, 1] },
          );
        }
      }
    });
    return {
      eaves: [-1, 1].map(side => uprightJoint(own, [(side * wide) / 2, high + post * 0.8, 0], { wide: post, deep })),
      solids: own.solid ? [-1, 1].map(side => uprightJoint(own, [(side * wide) / 4, 0, 0], { wide: wide / 2, deep })) : [],
    };
  },
);
