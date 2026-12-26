/**
 * The farms of a green land: small plots of worked parcels in open country, whose fields thin out toward a wandering edge, and which
 * leave the yard of each farmstead and the gardens of each hamlet free. A plot is an ellipse in the land's data; which parcel belongs
 * to it is asked at the parcel's middle, so an edge takes a field whole or leaves it (`irrigated-fields.js` lays the parcels out).
 * Plain arithmetic, the same on a page and in a worker.
 *
 * ```js
 * import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const plots = createFarmPlots({ noise: createNoise(7).vnoise });
 * plots.layOut({ farms: [{ x: 0, z: 0, rx: 300, rz: 200, yard: 30 }], hamlets: [{ x: 260, z: 0, houses: 6 }] });
 * plots.farmedAt(90, 20); // 1 among its fields, 0 in its yard and past its edge
 * ```
 *
 * @level part
 * @need small farms in open country, their fields ending in no straight edge and their yards left free
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { createClearings } from './land-clearings.js';

/** The figures of {@link createFarmPlots}: metres, unless they say otherwise. */
export const FARM_PLOTS = Object.freeze({
  /** Over which a farm's fields come up to its yard. */
  yardEdge: 9,
  /** A farm's edge wanders: metres to a swell of its noise, how far, in shares of its own size, and the noise's seed. */
  wander: Object.freeze({ long: 300, share: 0.95, seed: 7703 }),
  /** Where the last parcel of a farm lies, in the farm's own size, and within which none is missing. */
  thins: Object.freeze([1.5, 0.62]),
  /** About a farmstead that are its yard, where its farm gives no other. */
  yard: 20,
  /** About a hamlet that are its houses' gardens, for each house more, and how many houses one has that does not say. */
  gardens: Object.freeze({ least: 22, house: 2.5, houses: 8 }),
});

/**
 * Makes a land's farms.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, 0 to 1.
 * @param {(x: number, z: number, out: number[]) => unknown} [options.parcelMiddle] - Writes the middle of the parcel a place lies in into `out`
 *   (`createIrrigatedFields`); without it a place is asked for itself.
 * @param {Partial<typeof FARM_PLOTS>} [options.shape] - Changes to {@link FARM_PLOTS}.
 * @returns {{ layOut: (land: { farms?: { x: number, z: number, rx: number, rz: number, yard?: number }[] | null, farmsteads?: { x: number, z: number, yard?: number }[], hamlets?: { x: number, z: number, houses?: number }[] }) => void,
 *   laid: () => boolean, inFarms: (farms: object[] | null | undefined, x: number, z: number) => number, within: (x: number, z: number) => number,
 *   clearOfYards: (x: number, z: number) => number, farmedAt: (x: number, z: number) => number }}
 *   `layOut` takes a land's farms; `laid` says whether it has any. `inFarms` says how far a place lies in some plots, 0 to 1, and `within`
 *   how far in the land's own; `clearOfYards` how far it lies clear of every yard and garden, 1 everywhere in a land without farms;
 *   `farmedAt` how far the parcel it lies on belongs to a farm.
 */
export function createFarmPlots({ noise, parcelMiddle, shape = {} }) {
  const { yardEdge, wander, thins, yard: YARD, gardens } = { ...FARM_PLOTS, ...shape },
    reach = thins[0] + wander.share * 0.5,
    yards = createClearings({ fade: yardEdge }),
    middle = [0, 0]; // of the parcel at hand
  let farmed = null;

  function inFarms(farms, x, z) {
    if (!farms) return 0;
    let inside = 0;
    for (const farm of farms) {
      // Most ground lies outside even the bounding rectangle of a plot.
      const dx = (x - farm.x) / farm.rx;
      if (Math.abs(dx) > reach) continue;
      const dz = (z - farm.z) / farm.rz;
      if (Math.abs(dz) > reach) continue;
      const out = Math.hypot(dx, dz);
      if (out > reach) continue;
      let share = sstep(thins[0], thins[1], out + (noise(x / wander.long, z / wander.long, wander.seed) - 0.5) * wander.share);
      if (share > inside && farm.yard) share *= sstep(farm.yard, farm.yard + yardEdge, Math.hypot(x - farm.x, z - farm.z));
      inside = Math.max(inside, share);
    }
    return inside;
  }

  function layOut({ farms = null, farmsteads = [], hamlets = [] }) {
    farmed = farms;
    yards.set(
      farms
        ? [
            ...[...farms.filter(({ yard }) => yard), ...farmsteads].map(({ x, z, yard = YARD }) => [x, z, yard]),
            ...hamlets.map(({ x, z, houses = gardens.houses }) => [x, z, gardens.least + gardens.house * houses]),
          ]
        : [],
    );
  }

  function farmedAt(x, z) {
    middle[0] = x;
    middle[1] = z;
    parcelMiddle?.(x, z, middle);
    return inFarms(farmed, middle[0], middle[1]) * yards.clearOf(middle[0], middle[1]);
  }

  return {
    layOut,
    laid: () => !!farmed,
    inFarms,
    within: (x, z) => inFarms(farmed, x, z),
    clearOfYards: (x, z) => (farmed ? yards.clearOf(x, z) : 1),
    farmedAt,
  };
}
