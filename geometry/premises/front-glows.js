/**
 * What light falls out of a house's doors and low windows by night onto the ground before them, as `lightStreets` (rendering/towns/street-light-map.js) takes it as `more`.
 *
 * ```js
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { frontGlows } from 'roamwright/geometry/premises/front-glows.js';
 *
 * const building = readBuilding({
 *   name: 'Hut',
 *   outline: [[0, 0], [0, 6], [8, 6], [8, 0]],
 *   storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [4, 6], wide: 1 }] } }],
 *   front: { windows: { every: 2, width: 1.2, sill: 0.9, head: 2.2 } },
 * });
 * frontGlows(building); // [{ x, z, to, out, channel, strength, reach }, ...]
 * ```
 *
 * @level part
 * @need light out of doors and windows on the ground before a house by night
 * @module
 */
import { wallFrame } from '../builder/city-surface.js';
import { GLOW } from '../towns/city-shops.js';

const REACH = 1.6, // metres a window's light goes out for each it is high over the ground, and
  LEAST = 3.5, // at least
  DOOR_REACH = 7.5,
  MERGED = 1.4; // metres between two windows that shine as one

/**
 * @param {ReturnType<typeof import('./building-plan.js').readBuilding>} building Its `fronts` and doors as placed in the world (`at`, `y`, `turn`).
 * @param {object} [o]
 * @param {(x: number, z: number) => number} [o.groundAt] The height of the ground, metres; level with the building unless given.
 * @param {number} [o.windows=0.32] How bright the ground is right before a window, 0 to 1. @param {number} [o.doors=0.85] And before a door.
 * @param {number} [o.highest=4] Metres over the ground up to which a window's sill counts: of a higher one nothing is seen on the ground.
 * @returns {import('../../math/light/lamp-texels.js').Glow[]}
 */
export function frontGlows(building, { groundAt, windows = 0.32, doors = 0.85, highest = 4 } = {}) {
  const { at = [0, 0], y = 0, turn = 0, fronts, doors: all } = building,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toWorld = (x, z) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    turned = (x, z) => [x * cos + z * sin, z * cos - x * sin],
    glows = [];
  for (const { from, to, holes } of fronts) {
    const { frame } = wallFrame(from, to, 0),
      out = turned(frame.nx, frame.nz),
      rows = new Map(); // by the height of their sills
    for (const { kind, u0, u1, v0, v1 } of holes) {
      if (kind !== 'window') continue;
      const row = rows.get(v0) ?? rows.set(v0, []).get(v0),
        last = row.at(-1);
      if (last && u0 - last.u1 < MERGED && u0 >= last.u0) Object.assign(last, { u1: Math.max(last.u1, u1), glass: last.glass + u1 - u0 });
      else row.push({ u0, u1, v0, v1, glass: u1 - u0 });
    }
    for (const { u0, u1, v0, v1, glass } of [...rows.values()].flat()) {
      const [[x, z], end] = [u0, u1].map(u => toWorld(from[0] + frame.ax * u, from[1] + frame.az * u)),
        ground = groundAt ? groundAt((x + end[0]) / 2 + out[0], (z + end[1]) / 2 + out[1]) : y,
        sill = y + v0 - ground;
      if (sill > highest || y + v1 - ground < 0.3) continue;
      const reach = Math.max(LEAST, REACH * (y + v1 - ground)),
        strength = (windows * (glass / (u1 - u0))) / (1 + Math.max(0, sill) * 0.35);
      glows.push({ x, z, to: end, out, channel: GLOW.window, strength, reach });
    }
  }
  for (const { isOuter, barred, b, x, z, nx, nz, wide } of all) {
    if (!isOuter || barred || b !== null) continue;
    const half = wide / 2,
      [start, to] = [-half, half].map(u => toWorld(x - nz * u, z + nx * u));
    glows.push({ x: start[0], z: start[1], to, out: turned(nx, nz), channel: GLOW.window, strength: doors, reach: DOOR_REACH });
  }
  return glows;
}
