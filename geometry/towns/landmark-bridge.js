/**
 * A suspension bridge for who goes on foot, for a town of today: a slender deck that rises a little to its middle, hung by thin rods from
 * two cables over a pair of towers that stand in the water. A maker for `planQuarter({ landmarks })`. Worker-safe.
 *
 * ```js
 * const faces = buildSuspensionBridge({ x: 0, y: 2, z: 60, yaw: 0, size: [120, 6], height: 16 });
 * faces.walls.position; // plain arrays
 * ```
 *
 * @level whole
 * @need a footbridge that hangs over a river
 * @module
 */

import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';
import { C } from '../builder/primitives.js';

const STEEL = C(0xa9b0b2),
  DARK = C(0x39434a),
  CONCRETE = C(0x9a968c),
  PLANK = [0.2, 0.145, 0.1],
  GLOW = [1, 0.8, 0.55];
const RAIL = 1.15; // metres over the deck
const DEPTH = 0.75; // of the girders at its sides
const FOOTING = 14; // metres the piers go down under the street's level
const CABLE = 0.09; // half a cable's thickness

/**
 * The line of a bridge from end to end: how high its deck and its cables are.
 *
 * @param {object} o
 * @param {number} o.length From bank to bank, metres.
 * @param {number} o.rise How much higher the middle of the deck is than its ends, metres.
 * @param {number} o.tower How high the towers stand over the deck, metres.
 * @param {number} o.towerAt Where the first tower stands, 0 to 0.5 of the length.
 * @returns {{ deckAt: (u: number) => number, cableAt: (u: number) => number, towers: number[] }} Heights over the ends at `u` metres
 *   along, and where the towers are.
 */
export function bridgeLine({ length, rise, tower, towerAt }) {
  const towers = [length * towerAt, length * (1 - towerAt)],
    deckAt = u => rise * 4 * (u / length) * (1 - u / length),
    head = deckAt(towers[0]) + tower,
    lowest = deckAt(length / 2) + RAIL + 0.5;
  return {
    towers,
    deckAt,
    // between the towers a parabola down to a man's height over the deck, from them to the banks nearly straight
    cableAt(u) {
      const near = Math.min(u, length - u);
      if (near < towers[0]) {
        const share = near / towers[0];
        return head * share + 0.4 * (1 - share) - 1.6 * share * (1 - share) * 2;
      }
      const across = (2 * (u - length / 2)) / (towers[1] - towers[0]);
      return lowest + (head - lowest) * across * across;
    },
  };
}

/**
 * Builds the bridge.
 *
 * @param {import('./city-quarter.js').Landmark} spec Where it stands: `x` and `z` of its middle, `y` the level of its ends, `yaw` the way it
 *   leads, `size` its length and its breadth and `height` its towers' over the deck, metres.
 * @param {object} [options]
 * @param {number} [options.level=0] How finely, a number of `LEVEL` (city-window.js).
 * @param {number} [options.rise=4.5] How much higher its middle is than its ends, metres.
 * @param {number} [options.towerAt=0.23] Where the first tower stands, 0 to 0.5 of the length.
 * @returns {{ walls: ReturnType<CityFaces['parts']>, glass: ReturnType<CityFaces['parts']> }} Its faces; it has no panes.
 */
export function buildSuspensionBridge(
  { x, y = 0, z, yaw = 0, size: [length, breadth], height },
  { level = LEVEL.near, rise = 4.5, towerAt = 0.23 } = {},
) {
  const walls = new CityFaces(),
    [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    half = breadth / 2,
    { towers, deckAt, cableAt } = bridgeLine({ length, rise, tower: height, towerAt }),
    fine = level === LEVEL.near,
    step = level === LEVEL.far ? length / 16 : length / Math.round(length / 3),
    count = Math.round(length / step);
  walls.seed = 33;
  walls.place({ x: x - (ax * length) / 2, y, z: z - (az * length) / 2, ax, az, nx: -az, nz: ax });
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [i * step, (i + 1) * step],
      [deckHere, deckNext] = [deckAt(u0), deckAt(u1)],
      // a strip from side to side or along a girder: [height over the deck, out] at its two edges
      strip = ([low, near], [high, far]) =>
        walls.face(
          [
            [u0, deckHere + low, near],
            [u1, deckNext + low, near],
            [u0, deckHere + high, far],
            [u1, deckNext + high, far],
          ],
          [
            [near + low, u0],
            [near + low, u1],
            [far + high, u0],
            [far + high, u1],
          ],
        );
    walls.use(SURFACE.wood, PLANK, 0.35);
    strip([0, half], [0, -half]);
    walls.use(SURFACE.metal, DARK, 0.2);
    strip([-DEPTH * 0.6, -half], [-DEPTH * 0.6, half]);
    for (const side of [1, -1]) {
      walls.use(SURFACE.metal, STEEL, 0.15);
      if (side > 0) strip([-DEPTH, half + 0.12], [0.18, half + 0.12]);
      else strip([0.18, -half - 0.12], [-DEPTH, -half - 0.12]);
      if (side > 0) strip([0.18, half + 0.12], [0.18, half - 0.1]);
      else strip([0.18, -half + 0.1], [0.18, -half - 0.12]);
      if (level === LEVEL.far) continue;
      const out = side * (half - 0.02);
      walls.use(SURFACE.metal, STEEL, 0.1);
      walls.bar([u0, deckHere + RAIL, out], [u1, deckNext + RAIL, out], 0.035);
      walls.bar([u0, deckHere + 0.18, out], [u0, deckHere + RAIL, out], 0.03);
      if (fine) for (const v of [0.42, 0.64, 0.86]) walls.bar([u0, deckHere + v, out], [u1, deckNext + v, out], 0.008);
      // a line of light under the rail
      walls.use(SURFACE.lamp, GLOW, 0);
      walls.bar([u0, deckHere + RAIL - 0.06, out - side * 0.03], [u1, deckNext + RAIL - 0.06, out - side * 0.03], 0.024);
    }
    for (const side of [1, -1]) {
      const out = side * (half + 0.12);
      walls.use(SURFACE.metal, STEEL, 0.1);
      walls.bar([u0, cableAt(u0), out], [u1, cableAt(u1), out], CABLE);
      if (i && level !== LEVEL.far && cableAt(u0) - deckHere > 0.6) walls.bar([u0, deckHere, out], [u0, cableAt(u0), out], 0.018);
    }
  }
  for (const u of towers) {
    const deck = deckAt(u),
      head = deck + height;
    walls.use(SURFACE.concrete, CONCRETE, 0.45);
    walls.slab([u - 1.7, u + 1.7], [-FOOTING, deck - DEPTH - 0.5], [-half - 1.6, half + 1.6], SIDE.all - SIDE.bottom);
    walls.use(SURFACE.metal, STEEL, 0.12);
    for (const side of [1, -1]) {
      // the legs lean to one another a little
      const [foot, top] = [side * (half + 0.75), side * (half + 0.12)];
      walls.bar([u, deck - DEPTH - 0.6, foot], [u, head + 0.5, top], 0.42);
      walls.drum([u, head + 0.45, top], 0.5, [0.5, 0.3]);
    }
    for (const share of [0.55, 0.93]) walls.bar([u, deck + height * share, -half - 0.3], [u, deck + height * share, half + 0.3], 0.26);
    walls.use(SURFACE.lamp, GLOW, 0.1);
    for (const side of [1, -1]) walls.drum([u, head + 0.95, side * (half + 0.12)], 0.3, [0.16, 0.1]);
  }
  // where the cables go into the banks
  walls.use(SURFACE.concrete, CONCRETE, 0.4);
  for (const [from, to] of [
    [-2.6, 0.4],
    [length - 0.4, length + 2.6],
  ])
    for (const side of [1, -1])
      walls.slab([from, to], [-0.4, 1.1], [side * (half + 0.12) - 0.6, side * (half + 0.12) + 0.6], SIDE.all - SIDE.bottom);
  return { walls: walls.parts(), glass: new CityFaces({ panes: true }).parts() };
}

/**
 * What carries whoever walks over the bridge, as `addHouses` (motion/solids/house-solids.js) takes houses: its deck in short level lengths.
 *
 * @param {import('./city-quarter.js').Landmark} spec As {@link buildSuspensionBridge} takes it.
 * @param {object} [options]
 * @param {number} [options.rise=4.5] How much higher its middle is than its ends, metres.
 * @returns {{ points: number[][], y0: number, y1: number }[]} The outline of each length and the heights of its foot and top, metres.
 */
export function bridgeSolids({ x, y = 0, z, yaw = 0, size: [length, breadth] }, { rise = 4.5 } = {}) {
  const { deckAt } = bridgeLine({ length, rise, tower: 1, towerAt: 0.25 }),
    [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    count = Math.ceil(length / 2.5),
    at = (u, out) => [x + ax * (u - length / 2) - az * out, z + az * (u - length / 2) + ax * out];
  return Array.from({ length: count }, (_, i) => {
    const [u0, u1] = [(i * length) / count, ((i + 1) * length) / count],
      top = y + deckAt((u0 + u1) / 2);
    return { points: [at(u0, breadth / 2), at(u1, breadth / 2), at(u1, -breadth / 2), at(u0, -breadth / 2)], y0: top - DEPTH, y1: top };
  });
}
