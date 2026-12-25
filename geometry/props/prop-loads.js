/**
 * What carts and wagons carry, laid on their beds: sacks, crates and barrels, a harvest's sheaves, a traveller's chests. Worker-safe.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { sackLying } from './prop-sacks.js';
import { C } from '../builder/primitives.js';

const SACKING = 0x8a7a5a,
  CHESTS = [0x5b3f2a, 0x3f2f26, 0x6a5438], // the leather and wood of a traveller's chests
  STRAPS = 0x2e241c;

/**
 * What one of a kind carries, drawn by how often it does; no number is drawn where there is no choice.
 *
 * @param {import('../vehicles/cart-kinds.js').CartKind} kind Its row.
 * @param {() => number} random Its chance.
 * @returns {string | undefined} The load's name.
 */
export function usualLoad({ loads = {} }, random) {
  const names = Object.keys(loads);
  if (names.length < 2) return names[0];
  let left = random();
  return names.find(name => (left -= loads[name]) < 0) ?? names.at(-1);
}

/**
 * The loads, bound to a world's kit frame and the goods they are made of.
 *
 * @param {object} o
 * @param {Function} o.kitPush The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop The house kit frame's pop.
 * @param {Function} o.propCrates The trade props' crates (`createTradeProps`).
 * @param {Function} o.propBarrel The trade props' barrel.
 * @param {Function} o.sheaf The sheaf (`createSheaf`).
 * @returns {{ layLoad: (kit: object, random: () => number, name: string, deck: import('../builder/assemble.js').Joint) => void }} `layLoad` lays
 *   `'sacks'`, `'crates'`, `'sheaves'`, `'barrels'`, `'stores'` or `'chests'` on the joint of a bed.
 */
export function createCartLoads({ kitPush, kitPop, propCrates, propBarrel, sheaf }) {
  const sack = ({ cloth }, random, x, y, z, turn, [long, wide, high]) => {
    const color = C(SACKING, 0.15, random);
    sackLying(cloth, color, { x, y, z, ry: turn(), long, wide, high });
  };

  // Each `(kit, random, deck)`, in the frame of the deck.
  const loads = {
    sacks(kit, random, { deep }) {
      const along = Math.PI / 2;
      if (deep > 3)
        for (let i = 0; i < 3; i++)
          sack(kit, random, (i - 1) * 0.42, 0, -1.45 + (i % 2) * 0.3, () => along + (random() - 0.5) * 0.3, [0.8, 0.44, 0.32]);
      else
        for (let i = 0; i < 5; i++) {
          const top = i === 4; // the fifth lies on the other four
          const place = top ? [0, 0.35, -0.24] : [((i % 2) - 0.5) * 0.53, 0, -0.62 + (i >> 1) * 0.87];
          sack(kit, random, ...place, () => along + (random() - 0.5) * 0.14, [0.94, 0.52, 0.37]);
        }
    },
    // three rows of two and three more on them
    stores(kit, random) {
      for (let i = 0; i < 9; i++) {
        const place = [((i % 2) - 0.5) * 0.62, i > 5 ? 0.33 : 0, -1.4 + (i % 6 >> 1) * 1.1];
        sack(kit, random, ...place, () => Math.PI / 2 + random() * 0.4 - 0.2, [0.98, 0.56, 0.38]);
      }
    },
    crates(kit, random) {
      kitPush(0, 0.02, -0.2, 0);
      propCrates(kit, random, 2);
      kitPop();
      propBarrel(kit, random, { z: 0.7, size: 0.8, shade: false });
    },
    barrels(kit, random) {
      for (let i = 0; i < 4; i++)
        propBarrel(kit, random, { x: ((i % 2) - 0.5) * 0.68, z: -1.1 + (i >> 1) * 0.75, size: 0.82, shade: false });
      kitPush(0, 0.05, 1.0, 0.2);
      propCrates(kit, random, 2);
      kitPop();
    },
    // three bundles side by side and two nestled in their hollows, laid lengthwise between the sides, in two rows
    sheaves(kit, random) {
      const straw = mulberry32(Math.floor(random() * 0x100000000));
      for (const z of [-1.12, -0.03])
        for (const [x, y] of [
          [-0.36, 0.19],
          [0, 0.19],
          [0.36, 0.19],
          [-0.18, 0.48],
          [0.18, 0.48],
        ]) {
          kitPush(x, y, z, -Math.PI / 2 + (straw() - 0.5) * 0.05, -Math.PI / 2);
          sheaf(kit.cloth, straw, C(0xcdb97c, 0.12, straw), C(0xc29a45, 0.13, straw), straw() * 6.28, straw() * 30, false);
          kitPop();
        }
    },
    // a row of them from front to back, each with its lid and two straps, no larger than the deck
    chests({ wood, trim }, random, { wide, deep }) {
      const count = Math.max(1, Math.floor(deep / 0.62)),
        each = deep / count;
      for (let i = 0; i < count; i++) {
        const z = (i + 0.5) * each - deep / 2,
          high = 0.26 + random() * 0.14,
          across = Math.min(wide * (0.72 + random() * 0.2), 1.1),
          color = C(CHESTS[Math.floor(random() * CHESTS.length)], 0.12, random);
        wood.box(0, 0, z, across, high, each * 0.8, color);
        wood.box(0, high, z, across + 0.03, 0.06, each * 0.8 + 0.03, dim(color, 1.2));
        for (const side of [-1, 1]) trim.box(side * across * 0.28, 0, z, 0.05, high + 0.07, each * 0.8 + 0.05, C(STRAPS));
      }
    },
  };

  return {
    layLoad(kit, random, name, deck) {
      if (!loads[name]) throw new Error(`There is no load "${name}". There are ${Object.keys(loads).join(', ')}.`);
      const { elements } = deck.at;
      kitPush(0, elements[13], elements[14]);
      loads[name](kit, random, deck);
      kitPop();
    },
  };
}
