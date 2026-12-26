/**
 * Where a land's woods and meadows lie: ellipses in its data, whose edges run in lobes and bays and thin out, and which are held back
 * from where people live and farm. The colours of the ground and what is planted on it read the same cover, so trees stand on a
 * wood's floor. Plain arithmetic over seeded noise, the same on a page and in a worker.
 *
 * ```js
 * import { createLandGrowth } from 'roamwright/geometry/land/land-growth.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const growth = createLandGrowth({ noise: createNoise(7).vnoise });
 * const wood = { x: 0, z: 0, rx: 400, rz: 260 };
 * growth.layOut({ hamlets: [{ x: 380, z: 0 }] });
 * growth.cover([wood], 120, 40); // 1 in the wood, 0 out of it
 * ```
 *
 * @level part
 * @need woods and meadows with ragged edges, that leave farms and hamlets free
 * @module
 */
import { createClearings, ellipticalCover } from './land-clearings.js';
import { createRaggedCover } from './ragged-zones.js';

/** The figures of {@link createLandGrowth}. */
export const LAND_GROWTH = Object.freeze({
  /** Metres about a farm, a hamlet or a named place that no lobe of a wood runs over, */
  clear: 70,
  /** but where the wood was laid over it: within its ellipse, in its radii, and past it. */
  asLaid: Object.freeze([0.95, 1.1]),
});

/**
 * Makes the cover of a land's growth.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, 0 to 1.
 * @param {number} [options.seed=467] - The noise's seed.
 * @param {Partial<typeof LAND_GROWTH>} [options.shape] - Changes to {@link LAND_GROWTH}.
 * @param {object} [options.look] - Changes to how ragged the edges are (`RAGGED_ZONE` of `ragged-zones.js`).
 * @returns {{ layOut: (land: { places?: Record<string, object>, hamlets?: object[], farmsteads?: object[], farms?: object[], beach?: object[], bareGround?: { pts?: [number, number][] }[] }) => void,
 *   cover: (zones: { x: number, z: number, rx: number, rz: number }[], x: number, z: number) => number }}
 *   `layOut` takes a land's data and holds growth back from what stands there; `cover` says how far a place lies in one of some
 *   zones, 0 to 1.
 */
export function createLandGrowth({ noise, seed = 467, shape = {}, look }) {
  const { clear, asLaid } = { ...LAND_GROWTH, ...shape },
    ragged = createRaggedCover({ noise, seed, look }),
    steads = createClearings();
  function layOut({ places = {}, hamlets = [], farmsteads = [], farms = [], beach = [], bareGround = [] }) {
    const about = ({ x, z, rx = 0, rz = 0 }) => [x, z, clear + Math.max(rx, rz)],
      worn = bareGround.flatMap(({ pts = [] }) => pts.map(([x, z]) => ({ x, z })));
    steads.set(
      [Object.values(places), hamlets, farmsteads, farms, beach, worn]
        .flat()
        .filter(at => Number.isFinite(at?.x) && Number.isFinite(at.z))
        .map(about),
    );
  }
  function cover(zones, x, z) {
    const there = ragged(zones, x, z);
    return there > 0 ? Math.min(there, Math.max(steads.clearOf(x, z), ellipticalCover(zones, x, z, asLaid[0], asLaid[1]))) : there;
  }
  return { layOut, cover };
}
