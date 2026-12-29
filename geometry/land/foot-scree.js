/**
 * Where the stones lie that fell from a steep face: found from the ground alone, gathered at the foot of the face and sorted as a
 * slope sorts them. Pure arithmetic, for the page or a worker.
 *
 * ```js
 * const ground = x => Math.min(40, Math.max(0, (x - 60) * 3)); // a face that rises from x = 60
 * footScree({ ground, square: [0, 150, 0, 150], random: mulberry32(4), heaps: () => 0.7, put: (x, z, size) => into.box(x, ground(x), z, size, size, size, [0.3, 0.3, 0.3]) });
 * ```
 *
 * @level part
 * @need stones fallen to the foot of a cliff, the great ones furthest out
 * @module
 */

import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';

/** How a foot is looked for and what lies there ({@link footScree}). Metres, unless said otherwise. */
export const FOOT_SCREE = Object.freeze({
  /** Between two places looked at. */
  step: 15,
  /** How much higher than the place a face must stand one step behind it, and at the height from which it sheds most. */
  face: Object.freeze([7, 16]),
  /** The most the ground may rise or fall over a step on the side away from the face, beside what it does towards it: a foot, not a flank. */
  bends: 0.55,
  /** How far out from the face's foot the stones come to rest: under a low face, and under a high one. */
  reach: Object.freeze([5, 15]),
  /** Across a stone: the least, a common one's most, and a block's most. */
  size: Object.freeze([0.18, 1, 2.6]),
  /** The share of the stones that are blocks. */
  blocks: 0.05,
  /** The most stones at one place. */
  most: 46,
  /** The rise to a metre at which a face ends and its foot begins. */
  foot: 0.75,
});

const HEADINGS = Array.from({ length: 8 }, (_, i) => [Math.round(Math.cos((i * TAU) / 8)), Math.round(Math.sin((i * TAU) / 8))]);

/**
 * Lay the fallen stones at the feet of the steep faces in one square of land. Under a face the small ones stay high, close against
 * the rock, and the large ones roll furthest out; they lie in heaps where most came down, with bare ground between.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - The ground's height.
 * @param {(x: number, z: number) => number} [options.scan=ground] - The same height read more cheaply, a little off, to look for feet with.
 * @param {number[]} options.square - The land's square, `[x0, x1, z0, z1]`.
 * @param {() => number} options.random - A repeatable stream, the square's own.
 * @param {(x: number, z: number) => number} options.heaps - A smooth field in [0, 1]: how much came down there.
 * @param {(x: number, z: number, size: number) => void} options.put - Takes each stone, for the caller to seat or refuse.
 * @param {Partial<typeof FOOT_SCREE>} [options.shape] - Changes to {@link FOOT_SCREE}.
 */
export function footScree({ ground, scan = ground, square, random, heaps, put, shape }) {
  const settings = shape ? { ...FOOT_SCREE, ...shape } : FOOT_SCREE,
    { step, face, bends } = settings,
    [x0, x1, z0, z1] = square,
    nx = Math.floor((x1 - x0) / step),
    nz = Math.floor((z1 - z0) / step),
    wide = nx + 2,
    heights = new Float32Array(wide * (nz + 2)); // the lattice, and a row more on every side
  for (let j = 0; j < nz + 2; j++)
    for (let i = 0; i < wide; i++) heights[j * wide + i] = scan(x0 + (i - 0.5) * step, z0 + (j - 0.5) * step);
  for (let j = 1; j <= nz; j++)
    for (let i = 1; i <= nx; i++) {
      const k = j * wide + i,
        y = heights[k];
      let rise = 0,
        way = -1;
      for (let h = 0; h < HEADINGS.length; h++) {
        const [dx, dz] = HEADINGS[h],
          climb = (heights[k + dz * wide + dx] - y) / Math.hypot(dx, dz);
        if (climb > rise) [rise, way] = [climb, h];
      }
      if (rise < face[0]) continue;
      const [dx, dz] = HEADINGS[way],
        away = Math.abs(y - heights[k - dz * wide - dx]) / Math.hypot(dx, dz);
      if (away > bends * rise) continue;
      layHeap(
        settings,
        { x: x0 + (i - 0.5) * step, z: z0 + (j - 0.5) * step, dx, dz, high: sstep(face[0], face[1], rise) },
        { ground, random, heaps, put },
      );
    }
}

// The stones under one step's width of a face that stands towards (dx, dz) from (x, z), `high` how high it is, 0 to 1.
function layHeap({ step, reach, size, blocks, most, foot }, { x, z, dx, dz, high }, { ground, random, heaps, put }) {
  const long = Math.hypot(dx, dz),
    ux = dx / long,
    uz = dz / long,
    count = Math.round(most * lerp(0.45, 1, high) * sstep(0.38, 0.8, heaps(x, z))),
    out = lerp(reach[0], reach[1], high);
  for (let n = 0; n < count; n++) {
    const side = (random() - 0.5) * step * 1.15,
      far = random() ** 1.5, // most lie close in
      block = random() < blocks,
      worn = random(),
      sx = x - uz * side,
      sz = z + ux * side,
      toe = footAt(ground, sx, sz, ux, uz, step, foot);
    if (toe === null) continue;
    // sorted by falling: the further out, the larger, though a few small ones always follow
    const s = block ? lerp(size[1], size[2], worn) : lerp(size[0], size[1], worn ** 2.2 * lerp(0.35, 1, far)),
      from = toe - out * (block ? lerp(0.5, 1.1, far) : far);
    put(sx + ux * from, sz + uz * from, s);
  }
}

// How far from (x, z) towards (ux, uz) the ground begins to climb as a face does, or null where it does not within a step.
function footAt(ground, x, z, ux, uz, step, foot) {
  const pace = step / 8;
  let under = ground(x, z);
  for (let t = pace; t <= step; t += pace) {
    const y = ground(x + ux * t, z + uz * t);
    if (y - under > foot * pace) return t - pace;
    under = y;
  }
  return null;
}
