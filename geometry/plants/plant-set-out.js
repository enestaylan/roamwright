/**
 * Places for plants a pace apart in the patch about the walker (`rendering/plants/plant-tuft-patch.js`): a fern, a cushion of moss, a length of
 * tide wrack. The patch's rings have cells of their own, so what stands by the cell changes from ring to ring, which grass can and a
 * plant known by itself cannot; these places are the same in every ring, one to a cell of the coarsest. Worker-safe.
 *
 * ```js
 * const inCell = createSetOut({ hash: createHash(3) }),
 *   spot = { x: 0, z: 0, own: 0, turn: 0 };
 * if (inCell(12, -4, 0.45, spot)) into.box(spot.x, groundAt(spot.x, spot.z), spot.z, 0.2, 0.1, 0.2, [0.1, 0.2, 0.05]);
 * ```
 *
 * @level place
 * @need a place for each fern, cushion of moss or length of seaweed about the walker
 * @module
 */
import { SWARD_RINGS } from './sward.js';

const OFF = 0.42, // how far a place lies from its square's middle at most, as a share of the square
  SEEDS = Object.freeze([521, 522, 523]);

/**
 * Makes a sampler of such places.
 * @param {object} o
 * @param {(a: number, b: number, seed: number) => number} o.hash - A seeded integer hash in [0, 1) (`createHash`).
 * @param {readonly { cell: number }[]} [o.rings=SWARD_RINGS] - The patch's rings.
 * @returns {(ix: number, iz: number, cell: number, out: { x: number, z: number, own: number, turn: number }) => boolean} Whether a place lies in cell
 *   (ix, iz) of the ring whose cells are `cell` metres wide; if so where, a number of its own, 0 to 1, and a turn go into `out`.
 */
export function createSetOut({ hash, rings = SWARD_RINGS }) {
  const pitch = Math.max(...rings.map(ring => ring.cell));
  return function setOut(ix, iz, cell, out) {
    const lastX = Math.ceil(((ix + 1) * cell) / pitch - 1e-9),
      lastZ = Math.ceil(((iz + 1) * cell) / pitch - 1e-9);
    for (let j = Math.floor((iz * cell) / pitch + 1e-9); j < lastZ; j++)
      for (let i = Math.floor((ix * cell) / pitch + 1e-9); i < lastX; i++) {
        const x = (i + 0.5 + (hash(i, j, SEEDS[0]) - 0.5) * 2 * OFF) * pitch,
          z = (j + 0.5 + (hash(i, j, SEEDS[1]) - 0.5) * 2 * OFF) * pitch;
        if (Math.floor(x / cell) !== ix || Math.floor(z / cell) !== iz) continue;
        out.x = x;
        out.z = z;
        out.own = hash(i, j, SEEDS[2]);
        out.turn = ((out.own * 53.9) % 1) * Math.PI * 2;
        return true;
      }
    return false;
  };
}

/**
 * Has a patch's `place` stand a plant of its own size and colour at such a place.
 * @param {object} tuft - What `place` writes into.
 * @param {string} name - The plant.
 * @param {{ x: number, z: number, own: number, turn: number }} spot - What {@link createSetOut} gave.
 * @param {(x: number, z: number) => number} ground - Metres of the ground's height.
 * @param {number} [set=0.02] - Metres its foot is set into the ground: none for {@link createWrack}'s weed, which lies on it.
 * @returns {true}
 */
export function standAt(tuft, name, { x, z, own, turn }, ground, set = 0.02) {
  const again = (own * 91.7) % 1;
  tuft.x = x;
  tuft.z = z;
  tuft.y = ground(x, z) - set;
  tuft.plant = name;
  tuft.whole = true;
  tuft.wide = 0.72 + again * 0.5;
  tuft.tall = tuft.wide * (0.88 + ((own * 37.3) % 1) * 0.24);
  tuft.turn = turn;
  tuft.r = tuft.g = tuft.b = 0.85 + ((own * 17.1) % 1) * 0.3;
  tuft.dry = 0.12;
  tuft.stalks = tuft.broad = 1;
  return true;
}

/** How tide wrack lies, for {@link createWrack}: metres and shares. */
export const WRACK = Object.freeze({
  /** The last tide's line over the water's level, and the older, thinner one above it; how much each wavers, over so many metres. */
  lines: Object.freeze([0.42, 0.95]),
  share: Object.freeze([0.86, 0.34]),
  waver: Object.freeze([0.2, 14]),
  /** How far a place is moved to lie on its line, at most. */
  reach: 0.8,
  /** Metres a shore rises in one, over which it is bare rock. */
  steep: 0.55,
  /** Weed grows on rock between these heights about the water's level, on the most of it where it is thick, in patches so wide. */
  rocks: Object.freeze([-0.55, 0.4]),
  grown: 0.9,
  patch: 5,
  seed: 527,
});

/**
 * Makes a sampler of a sea shore's weed: what the tide has left along its line on sand and shingle, and what grows at the water's edge
 * on rock, which a shore is wherever it is too steep for sand to lie.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.height - Metres of the ground over the sea's level; NaN where the shore is not the sea's
 *   or is built over.
 * @param {(x: number, z: number, seed: number) => number} o.noise - Seeded value noise.
 * @param {Partial<typeof WRACK>} [o.shape]
 * @returns {(spot: { x: number, z: number, own: number, turn: number }) => string | null} What lies at a place of {@link createSetOut}:
 *   `strandline`, the place moved onto its line and turned along the water, or `rockweed`.
 */
export function createWrack({ height, noise, shape = {} }) {
  const { lines, share, waver, reach, steep, rocks, grown, patch, seed } = { ...WRACK, ...shape },
    STEP = 0.6;
  return function wrackAt(spot) {
    const { x, z, own } = spot,
      high = height(x, z);
    if (!(high > Math.min(rocks[0], lines[0] - 1.2) && high < Math.max(rocks[1], lines[1] + 1.2))) return null;
    const gx = (height(x + STEP, z) - height(x - STEP, z)) / (2 * STEP),
      gz = (height(x, z + STEP) - height(x, z - STEP)) / (2 * STEP),
      slope = Math.hypot(gx, gz);
    if (slope > steep) {
      const thick = Math.min(1, Math.max(0, noise(x / patch, z / patch, seed + 9) * 3 - 1));
      return high > rocks[0] && high < rocks[1] && own < grown * thick ? 'rockweed' : null;
    }
    if (!(slope > 0.01)) return null; // level ground, or the end of the sea's own shore
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] + (noise(x / waver[1], z / waver[1], seed + i) - 0.5) * 2 * waver[0],
        off = (line - high) / slope;
      if (Math.abs(off) > reach || own > share[i]) continue;
      spot.x += (gx / slope) * off;
      spot.z += (gz / slope) * off;
      spot.turn = Math.atan2(-gx, -gz) + (own - 0.5) * 0.3; // its length lies along the water
      return 'strandline';
    }
    return null;
  };
}
