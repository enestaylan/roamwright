/**
 * How bunch grass stands over open land: never one by one at even distances, but in patches with bare ground between, thick in the
 * hollows where water lies longest and thin on the rises, several plants of unlike age and height about an old one, and a few
 * stragglers beyond. Worker-safe.
 *
 * ```js
 * const strewn = instanceArrays(200);
 * for (let i = 0; i < 200; i++) strewn.matrices.set(new THREE.Matrix4().makeTranslation(i % 20, 0, i / 20).elements, i * 16);
 * const { matrices } = gatherTussocks(strewn, { noise: createNoise(3).vnoise, ground: groundAt });
 * ```
 *
 * @level place
 * @need bunch grass of dry open land, in patches with bare ground between
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';
import { instanceArrays, putInstance } from '../builder/instances.js';

/** Defaults of {@link gatherTussocks}. */
export const TUSSOCK_STAND = Object.freeze({
  /** Metres across a patch, and across the ragged bays and holes in it; the first of the noise seeds. */
  patch: 21,
  bays: 5.5,
  seed: 831,
  /** The noise at which a patch begins, and at which it is thick. */
  from: 0.4,
  to: 0.62,
  /** The share of the plants that stand alone where no patch is. */
  strays: 0.22,
  /** How many plants stand about an old one in the thick of a patch, at most, and how far from it, metres. */
  about: 4,
  reach: Object.freeze([0.4, 1.9]),
  /** Metres to a side over which a hollow is told, and how deep one of full effect is. */
  hollow: Object.freeze([5, 0.3]),
});

/**
 * Gathers the tussocks a plan has strewn into patches. What becomes of each is told by where it stands, so no stream is drawn on
 * and one that stays keeps its place.
 * @param {{ matrices: Float32Array, colours: Float32Array }} strewn - Upright tussocks, as `instanceArrays` holds them.
 * @param {object} o
 * @param {(x: number, z: number, seed: number) => number} o.noise - Seeded value noise in [0, 1].
 * @param {(x: number, z: number) => number} o.ground - Metres of the ground's height.
 * @param {(x: number, z: number) => boolean} [o.open] - Whether one may stand at a place: not on a road, in water or in a field.
 * @param {Partial<typeof TUSSOCK_STAND>} [o.shape]
 * @returns {{ matrices: Float32Array, colours: Float32Array }} Those that stand, the young beside the old.
 */
export function gatherTussocks({ matrices, colours }, { noise, ground, open = () => true, shape = {} }) {
  const { patch, bays, seed, from, to, strays, about, reach, hollow } = { ...TUSSOCK_STAND, ...shape },
    [step, deep] = hollow,
    rows = [];
  for (let i = 0; i < matrices.length / 16; i++) {
    const at = i * 16,
      x = matrices[at + 12],
      z = matrices[at + 14],
      rng = mulberry32((Math.round(x * 16) * 73856093) ^ (Math.round(z * 16) * 19349663) ^ seed),
      here = ground(x, z),
      about4 = (ground(x + step, z) + ground(x - step, z) + ground(x, z + step) + ground(x, z - step)) / 4,
      thick = sstep(
        from,
        to,
        0.68 * noise(x / patch, z / patch, seed) + 0.32 * noise(x / bays, z / bays, seed + 1) + 0.12 * clamp((about4 - here) / deep, -1, 1),
      );
    if (rng() > lerp(strays, 1, thick)) continue;
    const size = Math.hypot(matrices[at], matrices[at + 1], matrices[at + 2]),
      sunk = matrices[at + 13] - here,
      stands = (px, pz, own) => {
        // of one age and yet not of one height, and no two of quite one colour
        const tall = size * own * lerp(0.72, 1.28, rng()) * lerp(0.82, 1.08, thick),
          turn = rng() * TAU,
          bright = lerp(0.84, 1.14, rng()),
          sere = lerp(-0.07, 0.09, rng());
        rows.push([px, ground(px, pz) + sunk, pz, size * own, tall, turn, bright * (1 + sere), bright, bright * (1 - sere * 1.6), i]);
      };
    stands(x, z, lerp(0.72, 1.12, rng()));
    for (let k = 0, young = Math.floor(about * thick * rng() + 0.35); k < young; k++) {
      const heading = rng() * TAU,
        off = lerp(reach[0], reach[1], rng()) * (0.6 + 0.4 * size),
        px = x + Math.sin(heading) * off,
        pz = z + Math.cos(heading) * off,
        own = lerp(0.34, 0.95, rng() ** 1.3);
      if (open(px, pz)) stands(px, pz, own);
    }
  }
  const standing = instanceArrays(rows.length);
  rows.forEach(([x, y, z, wide, tall, turn, r, g, b, i], k) =>
    putInstance(standing, k, TRS(x, y, z, wide, tall, wide, turn), colours[i * 3] * r, colours[i * 3 + 1] * g, colours[i * 3 + 2] * b),
  );
  return standing;
}
