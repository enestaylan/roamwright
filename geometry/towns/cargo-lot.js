/**
 * Goods put down in a heap by one merchant: casks, crates, sacks, jars, bales, firewood or nets, as they lie on a quay, in a market's corner, in the
 * yard of an inn or beside a cart. Say what is in it and how much ground it has; how many there are and how they lie comes from that. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * cargoLot(into, { of: 'casks', wide: 3, deep: 2 }); // for a ship that waits
 * cargoLot(into, { aside: 5, of: 'sacks', wide: 1.4, deep: 1, high: 3 }); // corn, three deep
 * cargoLot(into, { aside: 9, of: 'jars', wide: 2, deep: 2, high: 1, full: 0.5 }); // half of them sold
 * cargoLot(into, { aside: 13, of: 'casks', wide: 3, deep: 2, covered: true }); // under a sail, against the rain
 * ```
 *
 * @level whole
 * @need a heap of casks, crates, sacks, jars or bales on a quay, in a market or beside a cart
 * @cost some 800 to 1,700 triangles a square metre, by what lies there; casks with `detail: 1` a fifth
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { assembleFitted } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { lashedCover } from '../props/lashed-cover.js';
import { THINGS } from '../props/thing-kinds.js';
import { strewBeside } from './beside-line.js';
import { uprightJoint } from './house-parts.js';

/**
 * What a lot may be of: the thing by its name in `THINGS`, the ground one takes and how high it stands (metres), how far it may be turned, and how many
 * may lie on one another; `words`, what it is told besides.
 */
export const CARGO = Object.freeze({
  casks: { thing: 'barrel', each: [0.78, 0.78], high: 0.92, turned: 3, layers: 2 },
  kegs: { thing: 'keg', each: [0.52, 0.52], high: 0.62, turned: 3, layers: 3 },
  crates: { thing: 'crate', each: [0.72, 0.62], high: 0.45, turned: 0.12, layers: 4, words: { wood: 0x8a7054 } },
  sacks: { thing: 'lyingSack', each: [0.62, 0.92], high: 0.24, turned: 0.3, layers: 5 },
  jars: { thing: 'amphora', each: [0.42, 0.42], high: 0.76, turned: 3, layers: 1 },
  bales: { thing: 'bundle', each: [0.8, 0.8], high: 0.5, turned: 3, layers: 1 },
  baskets: { thing: 'basket', each: [0.56, 0.56], high: 0.4, turned: 3, layers: 2 },
  wood: { thing: 'woodpile', each: [1.2, 1.8], high: 0.9, turned: 0.08, layers: 1 },
  nets: { thing: 'netHeap', each: [1.5, 1.3], high: 0.4, turned: 3, layers: 1 },
});
const LOT = { wide: [1.4, 3.1], deep: [1, 2.1], high: [1, 3] }; // what a lot is among others
const STEPS_IN = 0.55; // of a thing's own breadth, how far each layer is narrower than the one under it

/** The lot, the middle of its ground on the joint. Its joint `top` is the middle of what lies highest; `solids` is what stops a walker. */
export const cargoLot = placedPart(
  'cargoLot',
  {
    of: ['casks'], // a name of `CARGO`
    wide: [2, 0.2, 40, 'm'],
    deep: [1.6, 0.2, 40, 'm'],
    high: [2, 1, 8], // how many lie on one another at most, where such things do
    full: [0.85, 0, 1], // the share of the places that are taken
    covered: [false], // it lies under sailcloth, tied down, but for a few that stand before it
    cloth: [0xa39677],
    solid: [true],
  },
  (into, own) => {
    if (!Object.hasOwn(CARGO, own.of)) throw new Error(`cargoLot: there is no "${own.of}": ${Object.keys(CARGO).join(', ')}`);
    const { thing, each, high, turned, layers, words } = CARGO[own.of],
      { recipe, usual } = THINGS[thing],
      chance = mulberry32(own.seed * 17 + 3),
      under = groundUnder(into, own),
      foot = under(0, 0);
    if (own.covered) return underCloth();
    let held = null, // the places taken in the layer below; nothing lies on air
      top = foot;
    for (let layer = 0; layer < Math.min(own.high, layers); layer++) {
      const in_ = layer * STEPS_IN,
        [across, along] = [own.wide, own.deep].map((length, i) => Math.floor(length / each[i] - in_ + 1e-6)),
        taken = new Set();
      if (layer && (across < 1 || along < 1)) break;
      for (let row = 0; row < Math.max(1, along); row++)
        for (let i = 0; i < Math.max(1, across); i++) {
          const x = (i - (Math.max(1, across) - 1) / 2) * each[0],
            z = (row - (Math.max(1, along) - 1) / 2) * each[1],
            rests = !held || [...held].filter(([hx, hz]) => Math.abs(hx - x) < each[0] * 0.8 && Math.abs(hz - z) < each[1] * 0.8).length;
          if (!rests || chance() > own.full - layer * 0.12) continue;
          const up = (layer ? foot : under(x, z)) + layer * high,
            stray = layer ? 0.03 : 0.08;
          taken.add([x, z]);
          top = Math.max(top, up + high);
          assembleFitted(into, recipe, {
            ...usual,
            ...words,
            at: uprightJoint(own, [x + (chance() - 0.5) * stray, up, z + (chance() - 0.5) * stray], {}, (chance() - 0.5) * 2 * turned).at,
            bone: own.bone,
            seed: own.seed + layer * 101 + row * 13 + i,
            detail: own.detail,
          });
        }
      if (!taken.size) break;
      held = taken;
    }
    return {
      top: uprightJoint(own, [0, top, 0], { wide: own.wide, deep: own.deep }),
      solids: own.solid && held ? [uprightJoint(own, [0, foot, 0], { wide: own.wide, deep: own.deep })] : [],
    };

    // The cloth over all of it, and a few that stand before it uncovered.
    function underCloth() {
      const tall = Math.min(own.high, layers) * high + 0.06,
        [wide, deep] = [own.wide + 0.5, own.deep + 0.4],
        put = (x, z) => ({
          at: uprightJoint(own, [x, under(x, z), z], {}, (chance() - 0.5) * 2 * turned).at,
          bone: own.bone,
          detail: own.detail,
        });
      lashedCover(into, { ...put(0, 0), at: uprightJoint(own, [0, foot, 0]).at, wide, deep, high: tall, cloth: own.cloth, creases: 0.8, seed: own.seed }); // prettier-ignore
      for (let x = -own.wide / 2 + each[0] / 2, i = 0; x < own.wide / 2; x += each[0], i++)
        if (chance() < own.full * 0.5)
          assembleFitted(into, recipe, { ...usual, ...words, ...put(x, deep / 2 + each[1] * 0.45), seed: own.seed + i });
      return {
        top: uprightJoint(own, [0, foot + tall, 0], { wide, deep }),
        solids: own.solid ? [uprightJoint(own, [0, foot, 0], { wide, deep })] : [],
      };
    }
  },
);

/**
 * Lots strewn along a line: a quay, a road to a fair, the wall of an inn's yard. Each is told of what it is, how broad, how deep and how high, and whether it
 * lies under sailcloth, by numbers of its own.
 *
 * ```js
 * for (const { x, z, yaw, ...lot } of planLots(quay, [{ every: 4, back: [3, 8], of: ['casks', 'sacks'] }], { seed: 3 }))
 *   cargoLot(site(x, z), { at: new Matrix4().makeRotationY(yaw).setPosition(x, 0, z), ...lot });
 * ```
 *
 * @param {number[][]} line `[x, z]`, metres, its land to the left of who walks along it.
 * @param {{ of: string[], every: number, back: [number, number], taken?: number, turns?: number }[]} rows Names of `CARGO` to take from, and where, as `strewBeside` takes it.
 * @param {object} [options]
 * @param {(place: { x: number, z: number }) => boolean} [options.isFree] Whether one may lie there.
 * @param {number} [options.covered=0.4] The share of them under cloth.
 * @param {{ wide: [number, number], deep: [number, number], high: [number, number] }} [options.size] Between what they are, metres; `high` in layers.
 * @param {number} [options.seed=0]
 * @returns {{ x: number, z: number, yaw: number, of: string, wide: number, deep: number, high: number, covered: boolean }[]}
 */
export function planLots(line, rows, { isFree = () => true, covered = 0.4, size = LOT, seed = 0 } = {}) {
  const between = ([least, most], share) => least + (most - least) * (share % 1);
  return rows.flatMap(({ of, ...row }, i) =>
    strewBeside(line, { kind: '', turns: 0.35, ...row, seed: seed + i * 7 })
      .filter(isFree)
      .map(({ x, z, yaw, pick }) => ({
        ...{ x, z, yaw, of: of[Math.floor(pick * of.length)] },
        ...{ wide: between(size.wide, pick * 37), deep: between(size.deep, pick * 91) },
        ...{ high: Math.floor(between([size.high[0], size.high[1] + 1], pick * 53)), covered: (pick * 71) % 1 < covered },
      })),
  );
}
