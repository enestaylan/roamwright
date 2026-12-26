/**
 * Where the beasts and the wagons of a camp stand: horses along a picket line, and wagons drawn up as a fort or a park.
 *
 * ```js
 * import { buildPicketLine } from 'roamwright/geometry/towns/wagon-camp.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const shelters = [],
 *   sentries = await buildPicketLine({
 *     zone: { x: 0, z: 0, width: 200, depth: 40 }, // metres
 *     random: mulberry32(6),
 *     onShelter: (x, z, yaw, look) => shelters.push({ x, z, yaw, look }),
 *   });
 * ```
 *
 * @level place
 * @need a picket line before a camp
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { buildWagonLine, campWalker } from './camp-primitives.js';

/**
 * Lays out a forward picket line: trenches along both edges, dug pits, a central cart track with a row of hearths
 * and sentries, scattered makeshift shelters clear of the track, and paired standards.
 * @param {object} options
 * @param {{ x: number, z: number, width: number, depth: number }} options.zone
 * @param {() => number} options.random
 * @param {(x: number, z: number, r: number) => boolean} [options.isOpen]
 * @param {(x: number, z: number, rx: number, rz: number, tone?: number) => Promise<void> | void} [options.onEarth]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onHearth]
 * @param {number} [options.looks=6]
 * @param {(x: number, z: number, yaw: number, look: number) => void} [options.onShelter]
 * @param {(x: number, z: number, yaw: number) => void} [options.onStandard]
 * @param {number} [options.hearths=11]
 * @param {number} [options.shelters=70]
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<object[]>} Sentries and walkers along the picket line.
 */
export async function buildPicketLine(options) {
  const { zone, random: rng, isOpen = () => true, looks = 6, hearths = 11, shelters = 70, breathe = null } = options,
    folk = [];
  if (options.onEarth) {
    for (const dz of [-zone.depth / 2, zone.depth / 2])
      for (let x = zone.x - zone.width / 2 + 10; x < zone.x + zone.width / 2; x += 26 + rng() * 6)
        await options.onEarth(x, zone.z + dz, 10 + rng() * 3, 1.4, 0x5e5040);
    for (let i = 0; i < 8; i++)
      await options.onEarth(zone.x + (rng() - 0.5) * zone.width, zone.z + (rng() - 0.5) * zone.depth * 0.7, 2.2, 2.2, 0x5a4c3c);
    await options.onEarth(zone.x, zone.z - 6, zone.width / 2 + 10, 2.6);
  }
  for (let i = 0; i < hearths; i++) {
    const x = zone.x - zone.width / 2 + 8 + i * ((zone.width - 16) / (hearths - 1)),
      z = zone.z - 6 + (rng() - 0.5) * 2;
    if (!isOpen(x, z, 2)) continue;
    options.onHearth?.(x, z, rng() * TAU, i);
    folk.push(campWalker(rng, x + 2, z + 1.5, { dx: 0, dz: 0, pace: 0, steady: true }));
  }
  for (let i = 0; i < shelters; i++) {
    const x = zone.x + (rng() - 0.5) * zone.width,
      z = zone.z + (rng() - 0.5) * zone.depth * 0.8;
    if (Math.abs(z - zone.z + 6) < 4 || !isOpen(x, z, 2.5)) continue;
    const look = Math.floor(rng() * looks);
    options.onShelter?.(x, z, rng() * TAU, look);
    if (i % 4 === 0) folk.push(campWalker(rng, x + 2, z, { dx: (rng() - 0.5) * 16, dz: (rng() - 0.5) * 6, pace: 0.8 }));
  }
  for (const dx of [-4, 4]) options.onStandard?.(zone.x + dx, zone.z - 12, Math.PI);
  if (breathe) await breathe();
  return folk;
}

/**
 * Lays out a wagon fort (`sides: 4`, nose-to-tail wagons around a rectangle with inner tents/walkers) or a
 * two-line supply camp (`sides: 2`, parallel wagon lines with stores, crates, and guards).
 * @param {object} options
 * @param {{ x: number, z: number, width: number, depth: number, wagons?: number }} options.zone
 * @param {2 | 4} [options.sides=4] - `4` for a wheeled fort, `2` for a two-line supply park.
 * @param {number} [options.gap=8.6] - Wagon spacing for `sides: 4` in metres.
 * @param {object} options.kit
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot
 * @param {() => number} options.random
 * @param {Function} options.placeKit
 * @param {Function} options.buildWagon
 * @param {(x: number, z: number) => void} [options.onCenter]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onInnerTent]
 * @param {number} [options.innerTents=8]
 * @param {(x: number, z: number, yaw: number, index: number) => void} [options.onCrate]
 * @param {number} [options.crates=8]
 * @param {number} [options.guards=14] - Guard count for `sides: 2`.
 * @param {(() => Promise<void>) | null} [options.breathe=null]
 * @returns {Promise<object[]>} Camp walkers or supply guards.
 */
export async function buildWagonCamp(options) {
  const { zone, sides = 4, gap = 8.6, kit, spot, random: rng, placeKit, buildWagon, breathe = null } = options,
    folk = [];
  if (sides === 4) {
    const hw = zone.width / 2,
      hd = zone.depth / 2;
    for (const [x, z, turn, length] of [
      [-hw, -hd, Math.PI / 2, zone.width],
      [hw, -hd, 0, zone.depth],
      [hw, hd, -Math.PI / 2, zone.width],
      [-hw, hd, Math.PI, zone.depth],
    ])
      await buildWagonLine({
        kit,
        spot,
        random: rng,
        x: zone.x + x + Math.sin(turn) * 4,
        z: zone.z + z + Math.cos(turn) * 4,
        turn,
        count: Math.floor((length - 6) / gap),
        gap,
        placeKit,
        buildWagon,
        breathe,
      });
    options.onCenter?.(zone.x, zone.z);
    for (let i = 0; i < (options.innerTents ?? 8); i++) {
      const x = zone.x + (rng() - 0.5) * (zone.width - 16),
        z = zone.z + (rng() - 0.5) * (zone.depth - 14);
      options.onInnerTent?.(x, z, rng() * TAU, i);
      folk.push(campWalker(rng, x + 3, z, { dx: (rng() - 0.5) * 10, dz: (rng() - 0.5) * 10, pace: i % 2 ? 0.7 : 0 }));
    }
    return folk;
  }
  for (const dx of [-zone.width / 2 + 6, zone.width / 2 - 6])
    await buildWagonLine({
      kit,
      spot,
      random: rng,
      x: zone.x + dx,
      z: zone.z - zone.depth / 2 + 4,
      turn: 0,
      count: zone.wagons / 2,
      gap: (zone.depth - 8) / (zone.wagons / 2 - 1),
      placeKit,
      buildWagon,
      breathe,
    });
  options.onCenter?.(zone.x, zone.z);
  for (let i = 0; i < (options.crates ?? 8); i++)
    options.onCrate?.(zone.x + (rng() - 0.5) * 24, zone.z + (rng() - 0.5) * 24, rng() * TAU, i);
  for (let i = 0; i < (options.guards ?? 14); i++)
    folk.push(
      campWalker(rng, zone.x + (rng() - 0.5) * zone.width, zone.z + (rng() - 0.5) * zone.depth, {
        dx: (rng() - 0.5) * 20,
        dz: (rng() - 0.5) * 20,
        pace: i % 2 ? 0.9 : 0,
      }),
    );
  return folk;
}
