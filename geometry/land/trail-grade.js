/**
 * Levels the ground under a footpath, as feet and the people who keep it do.
 *
 * ```js
 * const frame = { x0: 0, z0: 0, spacing: 4, stride: 65 },
 *   fine = Array.from({ length: 80 }, (_, i) => [20 + 2 * i, 20 + i]),
 *   treads = gradeTrailCells([{ fine, grade: 0.18, w: 1.4 }], frame, x => 10 + 0.1 * x);
 * ```
 *
 * @level matter
 * @need a footpath that is level across and climbs evenly
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { WORN_TRAIL } from './worn-trail.js';

/**
 * Survey foot trails and grade their tread on a square terrain grid. Samples
 * along a trail are bounded from both ends so an isolated rock spur is cut
 * back while a hollow takes fill. Outside the shoulders the original ground
 * is preserved. The sparse result uses the terrain's row-major cell indices. A foot trail (`foot`) is worn into the slope it
 * crosses rather than cut as a level shelf: its cells take the line's cut or fill as an offset that fades out across, so the
 * ground keeps its own cross fall (a sheet's cells are far wider than a foot trail, and a level the width of two of them reads
 * from the air as a graded band). Inside the circles its worn line keeps to the surveyed one (`foot.keep`, eased out over
 * {@link geometry/land/worn-trail!WORN_TRAIL | WORN_TRAIL}'s `settle`), a foot trail keeps its graded shelf: a village's street, a ford, a scene's ground.
 * @param {{fine: number[][], grade: number, w:number, landings?:{x:number,z:number}[], foot?: boolean | {keep?: {x:number,z:number,r:number}[]}}[]} trails - Spaced X/Z lines, maximum rise per metre, tread width in metres, whether a foot trail (and where it keeps its grade).
 * @param {{x0:number,z0:number,spacing:number,stride:number}} sheet - Square ground grid in metres.
 * @param {(x:number,z:number)=>number} ground - Ground before the cut.
 * @param {(x:number,z:number,y:number)=>boolean} [fixedBed] - Preserve the profile where the tread crosses water.
 * @returns {Map<number,{d:number,y:number,mix:number,cut:number,wornMix:number,worn:number}>} At each occupied cell, from the
 *   nearest tread: its level and how far the cell takes it; its cut or fill and how far the cell takes that; and how far the
 *   cell is a worn foot trail's (0 a graded shelf's).
 */
export function gradeTrailCells(trails, { x0, z0, spacing, stride }, ground, fixedBed) {
  const cells = new Map();
  for (const { fine, grade, w: width, landings = [], foot = false } of trails) {
    const n = fine.length,
      stops = [0, n - 1],
      low = fine.map(([x, z], i) => {
        const y = ground(x, z);
        if (fixedBed?.(x, z, y)) stops.push(i);
        return y;
      }),
      high = low.slice(),
      surface = low.slice();
    const distance = [0];
    for (let i = 1; i < n; i++) distance.push(distance[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    for (const { x, z } of landings) {
      let closest = 0;
      for (let i = 1; i < n; i++)
        if (Math.hypot(fine[i][0] - x, fine[i][1] - z) < Math.hypot(fine[closest][0] - x, fine[closest][1] - z)) closest = i;
      stops.push(closest);
    }
    const levels = stops.map(i => low[i]);
    for (const dir of [1, -1]) {
      for (let i = dir === 1 ? 1 : n - 2; i >= 0 && i < n; i += dir) {
        const j = i - dir,
          maxRise = grade * Math.hypot(fine[i][0] - fine[j][0], fine[i][1] - fine[j][1]);
        low[i] = Math.min(low[i], low[j] + maxRise);
        high[i] = Math.max(high[i], high[j] - maxRise);
      }
    }
    for (let i = 0; i < n; i++) {
      let h = (low[i] + high[i]) * 0.5;
      for (let j = 0; j < stops.length; j++) {
        const allowed = grade * Math.abs(distance[i] - distance[stops[j]]);
        h = clamp(h, levels[j] - allowed, levels[j] + allowed);
      }
      low[i] = h;
    }
    const keep = foot?.keep ?? [],
      worn = fine.map(([x, z]) => {
        if (!foot) return 0;
        let free = 1;
        for (const c of keep) free = Math.min(free, sstep(c.r, c.r + WORN_TRAIL.settle, Math.hypot(x - c.x, z - c.z)));
        return free;
      });
    const top = width / 2 + spacing * 1.5,
      footTop = width / 2 + spacing * 0.5,
      reach = (foot && !keep.length ? footTop : top) + 2 * spacing,
      footReach = footTop + 2 * spacing;
    for (let i = 1; i < n; i++) {
      const [ax, az] = fine[i - 1],
        [bx, bz] = fine[i],
        dx = bx - ax,
        dz = bz - az,
        square = dx * dx + dz * dz;
      if (!square) continue;
      const endX = Math.min(stride - 1, Math.floor((Math.max(ax, bx) + reach - x0) / spacing));
      const endZ = Math.min(stride - 1, Math.floor((Math.max(az, bz) + reach - z0) / spacing));
      for (let z = Math.max(0, Math.ceil((Math.min(az, bz) - reach - z0) / spacing)); z <= endZ; z++) {
        for (let x = Math.max(0, Math.ceil((Math.min(ax, bx) - reach - x0) / spacing)); x <= endX; x++) {
          const px = x0 + spacing * x - ax,
            pz = z0 + spacing * z - az,
            t = clamp((px * dx + pz * dz) / square, 0, 1);
          const distance = Math.hypot(px - t * dx, pz - t * dz),
            key = z * stride + x;
          if (distance >= reach || distance >= (cells.get(key)?.d ?? Infinity)) continue;
          const y = lerp(low[i - 1], low[i], t),
            cut = y - lerp(surface[i - 1], surface[i], t);
          cells.set(key, {
            d: distance,
            y,
            mix: 1 - sstep(top, top + 2 * spacing, distance),
            cut,
            wornMix: 1 - sstep(footTop, footReach, distance),
            worn: lerp(worn[i - 1], worn[i], t),
          });
        }
      }
    }
  }
  return cells;
}

/**
 * A trail can cut into a submerged bed but its fill cannot dam a stream at a ford.
 *
 * @param {number} raw The ground's own height, metres.
 * @param {object} tread What {@link gradeTrailCells} found there.
 * @param {number} [waterLevel=-Infinity] The height of water there, metres.
 * @returns {number} The height, metres.
 */
export function gradedTrailHeight(raw, tread, waterLevel = -Infinity) {
  const wet = raw < waterLevel,
    shelf = lerp(raw, wet ? Math.min(raw, tread.y) : tread.y, tread.mix);
  return tread.worn > 0 ? lerp(shelf, raw + (wet ? Math.min(0, tread.cut) : tread.cut) * tread.wornMix, tread.worn) : shelf;
}
