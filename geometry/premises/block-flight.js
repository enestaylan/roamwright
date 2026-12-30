/**
 * A straight flight of steps as solid blocks, and the line of a rail beside it: a narrow stair between two walls, steps up to a stage, a way up beside a tower. Any way it runs; what it stands
 * on, what it is of and who may walk on it are the caller's. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layTube } from 'roamwright/geometry/builder/city-tube.js';
 * import { blockFlight } from 'roamwright/geometry/premises/block-flight.js';
 * import { buildBlock } from 'roamwright/geometry/premises/level-faces.js';
 *
 * const faces = new CityFaces(),
 *   stair = blockFlight({ foot: [0, 0], way: [1, 0], steps: 12, tread: 0.3, wide: 1.4, from: 0, to: 2 });
 * for (const { points, up } of stair.blocks) buildBlock(faces, points, up);
 * layTube(faces, stair.rail({ across: 0.6 }), 0.022);
 * ```
 *
 * @level part
 * @need a narrow stair between two walls, steps up to a stage, a flight of stone steps with a hand rail
 * @module
 */

/** What a rail beside a flight is that does not say, metres. */
export const FLIGHT_RAIL = Object.freeze({ high: 0.95, before: 0.35, after: 0.3 });

/**
 * @param {object} o
 * @param {number[]} o.foot `[x, z]`: where the middle of the first riser stands.
 * @param {number[]} o.way `[x, z]`, of length one: which way it climbs.
 * @param {number} o.steps How many risers: the last is the edge of the floor it comes up to, which the caller lays.
 * @param {number} o.tread Metres of each step's depth.
 * @param {number | number[]} o.wide Its breadth, or from where to where it reaches across, metres to the right of `foot` as one climbs.
 * @param {number} o.from The height at its foot. @param {number} o.to And of the floor over it.
 * @param {number} [o.under=o.from] How deep its blocks go.
 * @returns {{ blocks: { points: number[][], up: number[] }[], head: number[], at: (along: number, across?: number) => number[], heightAt: (along: number) => number,
 *   rail: (o?: { across?: number, high?: number, before?: number, after?: number }) => number[][] }} Its steps from the lowest, each an outline counter-clockwise from above with its foot
 *   and top; `head`, where the last riser stands; `at`, a place `[x, z]` so far on from the foot and across; `heightAt`, the line through the edges of its steps; `rail`, the points of a
 *   hand rail that runs on level `before` and `after` it.
 */
export function blockFlight({ foot: [x, z], way: [wx, wz], steps, tread, wide, from, to, under = from }) {
  const rise = (to - from) / steps,
    run = (steps - 1) * tread,
    [left, right] = Array.isArray(wide) ? wide : [-wide / 2, wide / 2],
    at = (along, across = 0) => [x + wx * along - wz * across, z + wz * along + wx * across],
    heightAt = along => from + rise + (Math.min(run, Math.max(0, along)) / tread) * rise;
  return {
    blocks: Array.from({ length: steps - 1 }, (_, i) => {
      const [near, far] = [i * tread, (i + 1) * tread];
      return { points: [at(near, left), at(near, right), at(far, right), at(far, left)], up: [under, from + (i + 1) * rise] };
    }),
    ...{ head: at(run), at, heightAt },
    rail({ across = 0, high, before, after } = {}) {
      const told = {
          ...FLIGHT_RAIL,
          ...(high !== undefined && { high }),
          ...(before !== undefined && { before }),
          ...(after !== undefined && { after }),
        },
        put = (along, y) => {
          const [px, pz] = at(along, across);
          return [px, y + told.high, pz];
        };
      return [put(-told.before, from), put(0, from + rise * 0.4), put(run, to), put(run + told.after, to)];
    },
  };
}
