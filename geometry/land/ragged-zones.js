/**
 * Zones of a land that end as woods, meadows and wastes do: laid out as ellipses, but drawn and planted with an edge that runs in
 * lobes and bays, frays into tongues, islets and glades, and thins out before it is gone. {@link createRaggedCover} says how much of a place its zones cover, for the
 * ground's colours; {@link createThinning} says which plants stand there, by the same cover: whole inside, then clumps, then single
 * ones. Pure arithmetic over a value noise the world passes in: worker-safe, deterministic for a seed.
 *
 * ```js
 * const { vnoise: noise } = createNoise(3),
 *   coverAt = createRaggedCover({ noise, seed: 3 }),
 *   stands = createThinning({ noise, hash: createHash(3) });
 * const wood = { x: 0, z: 0, rx: 120, rz: 80 };
 * if (stands(90, 40, coverAt([wood], 90, 40))) into.box(90, 2, 40, 0.4, 4, 0.4, [0.1, 0.12, 0.05]); // a tree stands there
 * ```
 *
 * @level matter
 * @need a wood or a meadow whose edge is ragged and thins out, instead of an oval
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { RAGGED_OUTLINE, raggedReach } from './ragged-outline.js';

/** How a zone's edge runs and thins. */
export const RAGGED_ZONE = Object.freeze({
  /** How far the edge wanders in and out, as a share of the zone's radii, */
  wander: 0.62,
  /** and in metres at the most: a zone kilometres across keeps where it lies. */
  most: 420,
  /** How far the edge frays within that, into tongues, islets and glades: metres at the most, no more than so great a share of
   *  the zone's mean radius, and the sizes of what it frays into, each [metres, its share]. */
  fray: 120,
  frayShare: 0.28,
  tatters: Object.freeze([Object.freeze([150, 0.6]), Object.freeze([58, 0.4])]),
  /** Where the cover is whole and where it is gone, in the zone's radii along its ragged edge, */
  band: Object.freeze([0.8, 1.16]),
  /** and across its plain ellipse, past which nothing of it lies: what stands beside a zone is never overgrown. */
  within: Object.freeze([1.1, 1.32]),
});

/** How plants thin out over a zone's edge. */
export const ZONE_THINNING = Object.freeze({
  /** Metres between the clumps they gather in. */
  clump: 26,
  /** How far they gather, 0 (each stands by itself) to 1 (only in clumps). */
  gather: 0.6,
});

const CLUMP_SEED = 733,
  TATTER_SEED = 881;
/** Value noise strays little from its middle: this much steeper, its swings use the fray's whole width. */
const TATTER_GAIN = 3;

/**
 * Make the cover of zones with ragged, thinning edges.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - A smooth value noise in [0, 1].
 * @param {number} [options.seed=0] - The noise's seed.
 * @param {Partial<typeof RAGGED_ZONE>} [options.look] - Changes to {@link RAGGED_ZONE}.
 * @returns {(zones: { x: number, z: number, rx: number, rz: number }[], x: number, z: number) => number} How much of a place the
 * nearest of some zones covers, 0 to 1: each zone its middle and radii in metres.
 */
export function createRaggedCover({ noise, seed = 0, look = {} }) {
  const { wander, most, fray, frayShare, tatters, band, within } = { ...RAGGED_ZONE, ...look };
  // of each zone, how far its own edge wanders, and the plain distance within which it is whole wherever its edge runs
  const known = new WeakMap();
  function measuresOf(zone) {
    let measures = known.get(zone);
    if (!measures) {
      const mean = Math.sqrt(zone.rx * zone.rz),
        share = Math.min(wander, most / mean),
        torn = Math.min(frayShare, fray / mean),
        aside = (RAGGED_OUTLINE.curl * share * mean) / Math.min(zone.rx, zone.rz);
      known.set(
        zone,
        (measures = {
          share,
          torn,
          asked: { noise, seed, far: band[1] + torn },
          whole: Math.min(within[0], (band[0] - torn) / (1 + (1 - RAGGED_OUTLINE.curl) * share) - aside * Math.SQRT2),
        }),
      );
    }
    return measures;
  }
  // how far the fray moves the edge at a place, -1 to 1
  function tatterAt(x, z) {
    let sum = 0;
    for (const [i, [metres, share]] of tatters.entries()) {
      const swing = TATTER_GAIN * (2 * noise(x / metres, z / metres, seed + TATTER_SEED + i) - 1);
      sum += share * Math.max(-1, Math.min(1, swing));
    }
    return sum;
  }
  return function coverAt(zones, x, z) {
    let cover = 0;
    for (const zone of zones) {
      const u = (x - zone.x) / zone.rx;
      if (u >= within[1] || u <= -within[1]) continue;
      const v = (z - zone.z) / zone.rz;
      if (v >= within[1] || v <= -within[1]) continue;
      const plain = Math.sqrt(u * u + v * v);
      if (plain >= within[1]) continue;
      const { share, torn, asked, whole } = measuresOf(zone);
      if (plain <= whole) return 1;
      const here = sstep(within[1], within[0], plain);
      if (here <= cover) continue;
      const reach = raggedReach(zone, x, z, share, asked);
      if (reach >= asked.far) continue;
      cover = Math.max(cover, here * sstep(band[1], band[0], reach + torn * tatterAt(x, z)));
    }
    return cover;
  };
}

/**
 * Make the rule by which plants thin out where their zone's cover falls.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - A smooth value noise in [0, 1].
 * @param {(ix: number, iz: number, seed: number) => number} options.hash - A repeatable 0 to 1 for a pair of whole numbers.
 * @param {number} [options.seed=0] - The noise's seed.
 * @param {Partial<typeof ZONE_THINNING>} [options.look] - Changes to {@link ZONE_THINNING}.
 * @returns {(x: number, z: number, cover: number) => boolean} Whether a plant stands at a place its zone covers so much of: always at
 * a cover of 1, never at 0, and between them the same plants each time, a wider cover never taking one away.
 */
export function createThinning({ noise, hash, seed = 0, look = {} }) {
  const { clump, gather } = { ...ZONE_THINNING, ...look };
  return function stands(x, z, cover) {
    if (cover >= 1) return true;
    if (cover <= 0) return false;
    const together = sstep(0.2, 0.8, noise(x / clump, z / clump, seed + CLUMP_SEED)),
      alone = hash(Math.round(x * 8), Math.round(z * 8), seed + CLUMP_SEED);
    return cover > gather * together + (1 - gather) * alone;
  };
}
