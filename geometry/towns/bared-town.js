/**
 * What is left of a town once the sand or the sea has gone from over it: a grid of blocks with the plans of their houses, a great building here
 * and there that filled its block, canals beside every few streets between their banks, and the stubs of the bridges. Lines on the ground and
 * nothing else, for `wallFeet` (`footing-parts.js`) and a road's builder. Plain arithmetic, for workers and the page alike.
 *
 * ```js
 * import { planBaredTown } from 'roamwright/geometry/towns/bared-town.js';
 * import { wallFeet } from 'roamwright/geometry/props/footing-parts.js';
 *
 * const town = planBaredTown({ from: [-80, -60], to: [80, 60], seed: 7 });
 * wallFeet(into, { lines: town.houses, groundAt });
 * wallFeet(into, { lines: town.banks, wide: 0.8, high: [0.35, 0.45], groundAt });
 * ```
 *
 * @level place
 * @need the ground plan of a buried town laid bare: streets, houses, canals, bridges
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';

const EDGE = 1.4, // metres of a bridge that still stand out from a bank
  STEP = 6; // metres of a canal that are asked for at a time

/**
 * Plans it.
 *
 * @param {object} town
 * @param {[number, number]} town.from One corner of the ground it is laid over, `[x, z]` metres, and `to` the other, either way round.
 * @param {[number, number]} town.to
 * @param {[number, number]} [town.block=[24, 18]] A block's breadth and depth.
 * @param {number} [town.street=6] How wide the streets between are.
 * @param {number} [town.canal=3] A canal beside every so many'th street; 0 for none.
 * @param {number} [town.canalWide=7]
 * @param {{ x: number, wide: number }[]} [town.ways=[]] Main streets from front to back, kept free of blocks.
 * @param {[number, number][]} [town.spares=[]] Places whose block is left empty for something of the world's own.
 * @param {number} [town.great=0.18] The share of the blocks that one building filled.
 * @param {[number, number]} [town.houses=[2, 4]] How many stood side by side in the others.
 * @param {number} [town.gone=0.1] The share of those of which nothing is left.
 * @param {(x: number, z: number, halfWide: number, halfDeep: number) => boolean} [town.keeps] Whether a piece of ground can be built on.
 * @param {number} [town.seed=1]
 * @returns {{ houses: [number, number][][], great: [number, number][][], banks: [number, number][][], beds: [number, number][][],
 *   bridges: [number, number][][] }} Lines of walls, of canal banks, of the middles of canal beds, and across the bridges' stubs.
 */
export function planBaredTown({
  from,
  to,
  block: [wide, deep] = [24, 18],
  street = 6,
  canal = 3,
  canalWide = 7,
  ways = [],
  spares = [],
  great = 0.18,
  houses = [2, 4],
  gone = 0.1,
  keeps = () => true,
  seed = 1,
}) {
  const chance = mulberry32(seed),
    [x0, x1] = [from[0], to[0]].sort((a, b) => a - b),
    [z0, z1] = [from[1], to[1]].sort((a, b) => a - b),
    plan = { houses: [], great: [], banks: [], beds: [], bridges: [] };
  for (let x = x0, column = 1; x + wide <= x1; column++) {
    const middle = x + wide / 2,
      wet = canal > 0 && column % canal === 0;
    if (!ways.some(way => Math.abs(way.x - middle) < (way.wide + wide) / 2))
      for (let z = z0; z + deep <= z1; z += deep + street) {
        const at = z + deep / 2;
        if (spares.some(([px, pz]) => Math.abs(px - middle) < wide && Math.abs(pz - at) < deep)) continue;
        if (keeps(middle, at, wide / 2, deep / 2)) blockOf(plan, chance, { x, z, wide, deep, great, houses, gone });
      }
    if (wet) canalOf(plan, x + wide + (street + canalWide) / 2, { z0, z1, canalWide, every: 2 * (deep + street), keeps });
    x += wide + street + (wet ? canalWide : 0);
  }
  return plan;
}

// The walls of one block: one great building, or houses side by side, each with a door on the street and most with a wall across.
function blockOf(plan, chance, { x, z, wide, deep, great, houses, gone }) {
  if (chance() < great) {
    plan.great.push(...houseOf(chance, x, z, wide, deep));
    return;
  }
  const count = Math.round(lerp(houses[0] - 0.49, houses[1] + 0.49, chance())),
    each = wide / count;
  for (let i = 0; i < count; i++) {
    const back = deep * lerp(0.6, 0.95, chance()),
      late = chance() * 1.5;
    if (chance() >= gone) plan.houses.push(...houseOf(chance, x + i * each + 0.5, z + late, each - 1, Math.min(back, deep - late)));
  }
}

function houseOf(chance, x, z, wide, deep) {
  const front = chance() < 0.5 ? z : z + deep,
    back = front === z ? z + deep : z,
    door = x + wide * lerp(0.25, 0.65, chance()),
    lines = [
      [
        [door, front],
        [x, front],
        [x, back],
        [x + wide, back],
        [x + wide, front],
        [door + 1.3, front],
      ],
    ];
  if (deep > 7) {
    const across = lerp(back, front, lerp(0.35, 0.6, chance()));
    lines.push([[x, across], [x + wide * lerp(0.5, 0.8, chance()), across]]); // prettier-ignore
  }
  if (wide > 12) {
    const aside = x + wide * lerp(0.4, 0.6, chance());
    lines.push([[aside, back], [aside, lerp(back, front, lerp(0.5, 0.8, chance()))]]); // prettier-ignore
  }
  return lines;
}

// A canal from the town's one end to its other, in the lengths there is ground for, and the stubs of its bridges.
function canalOf(plan, x, { z0, z1, canalWide, every, keeps }) {
  let start = null;
  const close = end => {
    if (start === null || end - start < STEP) return;
    for (const side of [-1, 1])
      plan.banks.push([
        [x + (side * canalWide) / 2, start],
        [x + (side * canalWide) / 2, end],
      ]);
    plan.beds.push([
      [x, start],
      [x, end],
    ]);
  };
  for (let z = z0; z < z1; z += STEP) {
    if (keeps(x, z + STEP / 2, canalWide / 2 + 0.4, STEP / 2)) start ??= z;
    else {
      close(z);
      start = null;
    }
  }
  close(z1);
  for (let z = z0 + every / 2 - 3; z < z1; z += every)
    if (keeps(x, z, canalWide / 2, 1.5))
      for (const side of [-1, 1])
        plan.bridges.push([
          [x + (side * canalWide) / 2, z],
          [x + side * (canalWide / 2 - EDGE), z],
        ]);
}
