/**
 * A raised conduit on piers, run dry: a channel's bed with low sides, silt dried in it, carried on square stone piers at a
 * bay's spacing, each pier a solid. Laid along one axis of a town pass's frame (`u` across, `v` along, placed at (u, y, -v)),
 * the channel level and the piers standing from below the ground to its bed. Worker-safe.
 *
 * ```js
 * conduitRun({ stone: into, Y: groundAt, solid() {} }, mulberry32(4), { u0: -20, v0: 4, u1: 20, v1: 4, level: 6 });
 * ```
 *
 * @level part
 * @need an old water channel on piers, run dry
 * @module
 */

import { C } from '../builder/primitives.js';

/** The conduit's stone and its dried silt (sRGB hex), and metres between its piers. */
export const DRY_CONDUIT = Object.freeze({ stone: 0x8f8b80, silt: 0xa89878, bay: 7 });

/**
 * One straight run of the conduit from (u0, v0) to (u1, v1), along `u` or along `v`, its bed at `level`.
 * @param {{ stone: object, Y: Function, solid: Function }} kit The town pass: its stone builder, its ground and its solids.
 * @param {() => number} random The stream its colours vary by.
 * @param {object} [options]
 * @param {number} options.u0
 * @param {number} options.v0
 * @param {number} options.u1
 * @param {number} options.v1
 * @param {number} options.level The channel's bed.
 * @param {(u: number, v: number) => boolean} [options.skip] Where no pier stands (a gate, a road, a wall it passes over).
 * @param {Partial<typeof DRY_CONDUIT>} [options.palette]
 */
export function conduitRun(kit, random, { u0, v0, u1, v1, level, skip = () => false, palette = {} }) {
  const { stone: stoneHex, silt, bay } = { ...DRY_CONDUIT, ...palette },
    len = Math.hypot(u1 - u0, v1 - v0),
    along = u1 !== u0, // runs along u (else along v)
    um = (u0 + u1) / 2,
    vm = (v0 + v1) / 2,
    stone = C(stoneHex, 0.05, random),
    box = (du, y, dv, h, wide, col = stone) =>
      along ? kit.stone.box(um + du, y, -(vm + dv), len, h, wide, col) : kit.stone.box(um + dv, y, -(vm + du), wide, h, len, col);
  box(0, level - 0.5, 0, 0.5, 1.6); // the bed
  for (const s of [-1, 1]) box(0, level, s * 0.68, 0.55, 0.24); // its sides
  box(0, level, 0, 0.06, 1.1, C(silt, 0.05, random)); // the dry silt
  for (let t = bay / 2; t < len; t += bay) {
    const u = along ? Math.min(u0, u1) + t : u0,
      v = along ? v0 : Math.min(v0, v1) + t;
    if (skip(u, v)) continue;
    const y = kit.Y(u, v);
    kit.stone.box(u, y - 1, -v, 1.1, level - 0.5 - y + 1, 1.1, stone);
    kit.solid(u, v, 0.55, 0.55);
  }
}
