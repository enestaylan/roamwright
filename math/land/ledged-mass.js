/**
 * How high a blunt block of bedded rock rises over a plain: a mesa, a butte, a scarp's end. Its outline wanders, its face is a stair of ledges, each a sheer
 * riser and a narrow shelf, split by cracks, and its top is broken. A height by place: add it to the ground's.
 *
 * ```js
 * import { createLedgedMass } from 'roamwright/math/land/ledged-mass.js';
 *
 * const riseAt = createLedgedMass({ z: -46, wide: 60, deep: 30, high: 17 });
 * console.log(riseAt(0, -46), riseAt(0, 0)); // some 17 on its top, 0 on the plain
 * ```
 *
 * @level part
 * @need a mesa, a butte or a block of rock with ledges down its face that is part of the ground
 * @module
 */
import { createNoise } from '../numbers/noise.js';
import { sstep } from '../numbers/scalar.js';

/** A face of four beds: how far in from the foot each riser stands, metres, and the share of the height it climbs to. */
export const LEDGES = Object.freeze([
  [0, 0.38],
  [2.6, 0.55],
  [3.6, 0.86],
  [6.4, 1],
]);

/**
 * Makes it.
 *
 * @param {object} [mass] Metres.
 * @param {number} [mass.x=0] Its middle; `z` likewise.
 * @param {number} [mass.z=0]
 * @param {number} [mass.wide=60] Across x, at its foot.
 * @param {number} [mass.deep=30] Across z.
 * @param {number} [mass.high=17] To its top, which is broken by a quarter of that either way.
 * @param {readonly (readonly [number, number])[]} [mass.ledges] As {@link LEDGES}: few and uneven look best.
 * @param {number} [mass.cracks=1.6] How far the cracks split its risers back.
 * @param {number} [mass.seed=0]
 * @param {(x: number, z: number, octaves: number, seed: number) => number} [mass.fbm] Smooth noise from 0 to 1.
 * @returns {(x: number, z: number) => number} How far the rock stands over the plain there; 0 off it.
 */
export function createLedgedMass({
  x: midX = 0,
  z: midZ = 0,
  wide = 60,
  deep = 30,
  high = 17,
  ledges = LEDGES,
  cracks = 1.6,
  seed = 0,
  fbm = createNoise(0).fbm,
} = {}) {
  return (x, z) => {
    const across = Math.abs(x - midX) / (wide / 2),
      along = Math.abs(z - midZ) / (deep / 2),
      out = (across ** 4 + along ** 4) ** 0.25 + (fbm(x * 0.03, z * 0.03, 3, seed) - 0.5) * 0.4,
      inside = (1 - out) * (deep / 2); // metres in from its foot, roughly
    if (inside <= 0) return 0;
    // the beds' lines wander along the face, and the cracks split it back into the rock
    const crack = sstep(0.8, 0.97, fbm(x * 0.45, z * 0.45, 1, seed + 4)) * cracks,
      at = inside - crack + (fbm(x * 0.06, z * 0.06, 2, seed + 3) - 0.5) * 2.4;
    let level = 0,
      below = 0;
    for (const [from, share] of ledges) {
      level += (share - below) * sstep(from, from + 0.3, at);
      below = share;
    }
    return level * high * (1 + (fbm(x * 0.05, z * 0.05, 3, seed + 1) - 0.5) * 0.47);
  };
}
