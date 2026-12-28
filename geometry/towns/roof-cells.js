/**
 * A town's outline for an onlooker far off: its roofs and walls reduced to the tallest thing in each square of a coarse grid, each
 * in the nearest of a few colours, and its lit windows moved out onto the face of the block they would be buried in. What comes out
 * is plain numbers, small enough to be packed with a world's data. Worker-safe.
 *
 * ```js
 * const { sample, roofs } = createRoofCells({ origin: { x: 100, z: 200 }, colours: [[0.6, 0.55, 0.45], [0.3, 0.2, 0.12]] });
 * sample(103, 204, 14, 0.6, 0.55, 0.45); // each point of the town: its place, its height and its colour
 * roofs(); // the tallest in each square
 * ```
 *
 * A town whose parts, meshes, lights and houses stand in lists is outlined in one call, by {@link outlineTown}.
 *
 * @level matter
 * @need a town seen from far off, from a handful of numbers
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

const SIDES = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ],
  LOWEST = 2, // metres: what is lower is not seen from afar
  PROUD = 0.5, // metres a lamp stands out from its block's face
  LINTEL = 1.2; // metres under a house's roof its lit window is

/** The index of the colour of `colours` nearest to the linear colour [`red`, `green`, `blue`]. */
function nearestColour(colours, red, green, blue) {
  let nearest = 0,
    least = Infinity;
  for (let k = 0; k < colours.length; k++) {
    const [r, g, b] = colours[k],
      apart = (r - red) ** 2 + (g - green) ** 2 + (b - blue) ** 2;
    if (apart < least) {
      least = apart;
      nearest = k;
    }
  }
  return nearest;
}

/**
 * Starts the outline of one town.
 *
 * @param {object} options
 * @param {{ x: number, z: number }} options.origin The town's middle, metres: the squares and lamps are told from it.
 * @param {number[][]} options.colours The few linear colours its blocks may have.
 * @param {number} [options.base=0] The level the town stands on, metres: heights are told over it.
 * @param {number} [options.cell=14] The side of a square, metres.
 * @returns {{ sample: Function, windowOut: Function, roofs: () => number[][] }}
 * - `sample(x, z, y, red, green, blue)` tells of a point of the town at the height `y`, all in metres, and its linear colour.
 * - `windowOut(x, z, height, random)` is where a window at that place, `height` metres over the town's level, is seen from outside:
 *   [x, z, height] from the town's middle on a face of its square that no neighbour covers, the first tried by a number of `random`;
 *   or null where all four are covered. Ask it once all is sampled.
 * - `roofs()` gives the blocks, each [column, row, height in whole metres, colour's index].
 */
export function createRoofCells({ origin, colours, base = 0, cell = 14 }) {
  const cells = new Map(),
    heightAt = (i, j) => cells.get(i + ',' + j)?.[2] ?? 0;

  function sample(x, z, y, red, green, blue) {
    const i = Math.floor((x - origin.x) / cell),
      j = Math.floor((z - origin.z) / cell),
      height = Math.round(y - base);
    if (height < LOWEST || heightAt(i, j) >= height) return;
    cells.set(i + ',' + j, [i, j, height, nearestColour(colours, red, green, blue)]);
  }

  function windowOut(x, z, height, random) {
    const dx = x - origin.x,
      dz = z - origin.z,
      i = Math.floor(dx / cell),
      j = Math.floor(dz / cell),
      first = Math.floor(random() * SIDES.length);
    for (let side = 0; side < SIDES.length; side++) {
      const [u, v] = SIDES[(side + first) % SIDES.length];
      if (heightAt(i + u, j + v) >= height) continue;
      return [
        u ? (i + 0.5) * cell + u * (cell / 2 + PROUD) : Math.round(dx),
        v ? (j + 0.5) * cell + v * (cell / 2 + PROUD) : Math.round(dz),
        height,
      ];
    }
    return null;
  }

  return { sample, windowOut, roofs: () => [...cells.values()] };
}

/**
 * Tells of every part of a town and every corner of its meshes.
 * @param {Function} sample {@link createRoofCells}'s.
 * @param {object} town As {@link outlineTown}'s.
 */
function sampleTown(sample, { parts, meshes }) {
  for (const [shape, list] of Object.entries(parts))
    for (const { x, y, z, sy, col } of list) sample(x, z, y + sy * (shape === 'dome' ? 0.5 : 1), ...col);
  for (const { position: p, color: c } of meshes)
    for (let k = 0; k < p.length; k += 3) sample(p[k], p[k + 2], p[k + 1], c[k], c[k + 1], c[k + 2]);
}

/**
 * The lit window of a house as it is seen from outside, by the house's own chance of having one.
 * @returns {number[] | null} As `windowOut` tells it; null for a dark house, or one whose window no side shows.
 */
function litWindow(windowOut, { x, z, h, seed, litP }) {
  const random = mulberry32(seed);
  return random() < litP ? windowOut(x, z, Math.round(h - LINTEL), random) : null;
}

/**
 * Outlines a built town.
 *
 * @param {object} town
 * @param {{ x: number, z: number }} town.origin Its middle, metres.
 * @param {number[][]} town.colours The few linear colours its blocks may have.
 * @param {number} [town.base=0] The level it stands on, metres.
 * @param {number} [town.cell=14] The side of a square, metres.
 * @param {Record<string, { x: number, y: number, z: number, sy: number, col: number[] }[]>} [town.parts={}] Its far houses' parts by shape: where
 *   each stands, metres, how tall it is and its linear colour. A `dome` is told by its half height, the others by their tops.
 * @param {{ position: ArrayLike<number>, color: ArrayLike<number> }[]} [town.meshes=[]] Its walls and rock, told by their corners.
 * @param {{ x: number, y: number, z: number }[]} [town.lights=[]] Its lamps and fires, each kept where it is.
 * @param {{ x: number, z: number, h: number, seed: number, litP: number }[]} [town.houses=[]] Its houses: their heights, metres, a seed, and the
 *   chance of a lit window, which is told on the face of the block that shows it.
 * @returns {{ cell: number, roofs: number[][], lamps: number[][] }} The blocks, each [column, row, height, colour's index], and the lamps, each
 *   [x, z, height] from the town's middle and level: what `createFarTown` (rendering/towns/far-town.js) draws.
 */
export function outlineTown({ origin, colours, base = 0, cell = 14, parts = {}, meshes = [], lights = [], houses = [] }) {
  const { sample, windowOut, roofs } = createRoofCells({ origin, colours, base, cell });
  sampleTown(sample, { parts, meshes });
  const lamps = lights.map(({ x, y, z }) => [Math.round(x - origin.x), Math.round(z - origin.z), Math.round(y - base)]),
    windows = houses.map(house => litWindow(windowOut, house)).filter(Boolean);
  return { cell, roofs: roofs(), lamps: [...lamps, ...windows] };
}
