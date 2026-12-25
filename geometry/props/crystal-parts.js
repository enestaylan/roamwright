/**
 * What grows out of water in a cave: a column of salt, ice or dripstone from the floor to the vault, many shafts grown into one and swollen where
 * they meet the rock.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { grownColumn } from 'roamwright/geometry/props/crystal-parts.js';
 *
 * const into = { cloth: new GeometryBuilder(), glass: new GeometryBuilder() };
 * grownColumn(into, { high: 6, thick: 0.9, skin: 'glass', skinTone: [0.6, 0.8, 0.85] });
 * ```
 *
 * @level part
 * @need a column of salt, ice or dripstone in a cave
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS } from '../builder/primitives.js';
import { stoneShape } from '../stones/stones.js';
import { limb } from './limb.js';
import { within } from './craft.js';

let swelling; // one rounded shape for all the swellings there are

// A builder of the kit by its name, or the one builder there is.
const builderFor = (into, name) => (into.box ? into : into[name]);

/**
 * The column, on its foot: one thick shaft from floor to vault and thinner ones about it, broken off at any height. `tone` is a colour; the
 * tones of the skin and of the swellings are three linear numbers, for a material that reads more than a colour out of them.
 */
export const grownColumn = definePart(
  'grownColumn',
  {
    high: [6, 0.2, 80, 'm'],
    thick: [1, 0.03, 20, 'm'],
    shafts: [7, 0, 40], // round the thick one
    least: [0.15, 0, 1], // how high the lowest of them stands, a share of the whole
    swells: [5, 0, 40], // rounded growths on it, the first two at its foot and at the vault
    tone: [[0xb6c9c2, 0x899e9c]], // taken in turn
    vary: [0.25, 0, 1],
    stuff: ['cloth'], // the builder of its shafts
    skin: [null], // the builder of the clear crust over them; none, if not said
    skinTone: [[0.8, 0.9, 0.9]],
    swellStuff: [null], // null, its shafts'
    swellTone: [null], // three numbers, or null: the shafts' colour
    sunk: [0.4, 0, 6, 'm'],
  },
  (into, own) => {
    const { high, thick, shafts, least, swells, vary, stuff, skin, sunk, seed } = own,
      chance = mulberry32(seed),
      tones = [own.tone].flat(),
      toned = i => C(tones[i % tones.length], vary, chance),
      columns = Array.from({ length: shafts + 1 }, (_, i) => {
        const angle = i * 2.4 + chance() * 0.4,
          out = i ? thick * 0.36 : 0,
          x = Math.cos(angle) * out,
          z = Math.sin(angle) * out;
        return {
          line: [
            [x, -sunk, z],
            [
              x + (chance() - 0.5) * thick * 0.35 * (i ? 1 : 0.4),
              i ? high * lerp(least, 0.85, chance() ** 2) : high,
              z + (chance() - 0.5) * thick * 0.35 * (i ? 1 : 0.4),
            ],
          ],
          across: i ? thick * (0.14 + 0.34 * chance()) : thick,
          tone: toned(i),
        };
      });
    within(builderFor(into, stuff), stuff, own, builder => {
      for (const { line, across, tone } of columns) limb(builder, line, { thick: across, tip: 0.62, sides: 6, chance }, tone);
    });
    if (skin)
      within(builderFor(into, skin), skin, own, builder => {
        for (const { line, across } of columns.slice(1))
          limb(builder, line, { thick: across * 1.24, tip: 0.62, sides: 5, chance: () => 0.5 }, own.skinTone);
      });
    swelling ??= stoneShape('river', { seed: 5, family: 1, stands: 0, form: { skin: 12 } });
    within(builderFor(into, own.swellStuff ?? stuff), stuff, own, builder => {
      for (let i = 0; i < swells; i++) {
        const wide = thick * (0.8 + 0.7 * chance()),
          tall = Math.min(high * 0.4, thick * (1 + 1.6 * chance())),
          up = i > 1 ? chance() * high : i * high - tall * 0.5,
          tone = own.swellTone ? own.swellTone.map((value, k) => (k ? value : value * (0.75 + 0.5 * chance()))) : toned(i);
        builder.add(
          swelling,
          tone,
          TRS((chance() - 0.5) * thick * 0.5, up, (chance() - 0.5) * thick * 0.5, wide, tall, wide * 0.9, chance() * TAU),
        );
      }
    });
    return {};
  },
);
