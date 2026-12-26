/**
 * Water kept in a court: a pool with its kerb of dressed stone and its floor of glazed tiles. The water is
 * a sheet of its own, for the page's own material lies on it: the joint `water` says where and how large (`addStillPool`, rendering/towns/ruins-fittings.js).
 * Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { kerbedPool } from 'roamwright/geometry/towns/basin-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { water } = kerbedPool(into, { wide: 3.7, deep: 5, high: 0.42, tile: [0x2f6f78, 0x3f8a86, 0xd8cfb4] });
 * console.log(water.wide, water.deep); // of the sheet to lay at water.at
 * ```
 *
 * @level part
 * @need a pool, a basin or a fountain's trough in a court or a garden
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const JOINT = 0.012, // metres between two stones of the kerb, and between two tiles
  NOSE = 0.045; // metres the coping stands out over the kerb's face

/**
 * A pool of still water over the ground, its middle at the joint. Joints: `water`, the sheet's middle with its `wide` and `deep`, and `rim`, the top
 * of the kerb, where one may sit.
 */
export const kerbedPool = placedPart(
  'kerbedPool',
  {
    wide: [3.7, 0.5, 80, 'm'], // over the kerb
    deep: [3.7, 0.5, 80, 'm'],
    high: [0.42, 0.05, 4, 'm'], // to the top of the kerb
    kerb: [0.34, 0.06, 4, 'm'],
    full: [0.7, 0, 1], // how high the water stands in it
    stones: [0.85, 0.2, 10, 'm'], // the length of one stone of the kerb, about
    size: [0.24, 0.05, 4, 'm'], // one tile's side
    tile: [[0x2f6f78, 0x3a7f80, 0x28606c]], // its floor and its sides; the last of several is the seldom one
    stone: [null],
    vary: [0.09, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, deep, high, kerb, full, stones, size, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      tiles = [own.tile].flat().map(color => paint(into, color)),
      builder = into[own.stuff],
      cap = Math.min(0.12, high * 0.35),
      [inWide, inDeep] = [wide - kerb * 2, deep - kerb * 2],
      tone = () =>
        dim(tiles[chance() < 0.12 ? tiles.length - 1 : Math.floor(chance() * Math.max(1, tiles.length - 1))], 0.88 + 0.24 * chance()),
      // a run of kerb: its stones on a plain core, so that a joint is dark and not a gap
      run = (x, z, long, turn) => {
        const count = Math.max(1, Math.round(long / stones)),
          each = long / count,
          [c, s] = [Math.cos(turn), Math.sin(turn)];
        builder.box(x, 0, z, long, high - cap, kerb - 0.02, dim(stone, 0.6), turn);
        for (let i = 0; i < count; i++) {
          const along = (i + 0.5) * each - long / 2,
            at = [x + c * along, z - s * along];
          builder.box(at[0], 0, at[1], each - JOINT, high - cap - 0.006, kerb, shaded(stone, vary, chance), turn);
          builder.box(at[0], high - cap, at[1], each - JOINT * 0.6, cap, kerb + NOSE * 2, shaded(dim(stone, 1.05), vary, chance), turn);
        }
      };
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        run(0, (side * (deep - kerb)) / 2, wide, 0);
        run((side * (wide - kerb)) / 2, 0, inDeep, Math.PI / 2);
      }
      builder.box(0, 0, 0, inWide, 0.05, inDeep, dim(tiles[0], 0.5));
      const [across, along] = [inWide, inDeep].map(length => Math.max(1, Math.round(length / size)));
      for (let i = 0; i < across; i++)
        for (let k = 0; k < along; k++)
          builder.box(
            ((i + 0.5) / across - 0.5) * inWide,
            0.045,
            ((k + 0.5) / along - 0.5) * inDeep,
            inWide / across - JOINT,
            0.012,
            inDeep / along - JOINT,
            tone(),
          );
    });
    const water = 0.06 + (high - cap - 0.08) * full;
    return {
      water: uprightJoint(own, [0, water, 0], { wide: inWide, deep: inDeep }),
      rim: uprightJoint(own, [0, high, 0], { wide, deep }),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep })] : [],
    };
  },
);
