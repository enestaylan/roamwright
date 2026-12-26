/**
 * Where a land can be farmed, and what parcel lies there: fields only on the plain, clear of the shore, of rivers' banks, of higher
 * ground, of sand and waste and of all that is built, dug or heaped. While a land is baked, `workAt` works a place out from the record
 * of it (`land-site.js`) and leaves there how far it could be worked and how near a river is; those two numbers are kept in the sheet's
 * `worked` channel, and `fieldAt` reads a place's parcel back from them between the sheet's points, as the ground's shader does, for
 * whatever is planted in the fields.
 *
 * ```js
 * import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
 * import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
 * import { createLandSite } from 'roamwright/geometry/land/land-site.js';
 * import { createWorkedGround } from 'roamwright/geometry/land/worked-ground.js';
 * import { createHash } from 'roamwright/math/numbers/random.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const { vnoise } = createNoise(7),
 *   fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) }),
 *   plots = createFarmPlots({ noise: vnoise, parcelMiddle: fields.parcelMiddle }),
 *   site = createLandSite(),
 *   worked = createWorkedGround({ fields, plots, site });
 * plots.layOut({ farms: [{ x: 0, z: 0, rx: 400, rz: 300 }] });
 * worked.layOut({ plotsOnly: true });
 * worked.workAt(60, 40, 900, 0); // how far (60, 40), 900 m inland on level ground, is a worked parcel
 * ```
 *
 * @level part
 * @need fields that keep to the ground a farmer could work
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mostOf, UNFARMED } from './land-site.js';

/** The figures of {@link createWorkedGround}: metres between which a place comes to be worked, 0 at the first to 1 at the second. */
export const WORKED_GROUND = Object.freeze({
  /** From the shore, */
  shore: Object.freeze([60, 140]),
  /** of higher ground under it, */
  hills: Object.freeze([6, 2]),
  /** and from a river's bank. */
  bank: Object.freeze([12, 30]),
  /** The distance from a river within which its fields are looked for; the sheet's byte holds distances up to it. */
  river: 600,
});

const NO_WATERS = Object.freeze({ bankDistance: () => Infinity, onDryBank: () => false }),
  anywhere = () => 1;

/**
 * Makes a land's worked ground.
 * @param {object} options
 * @param {ReturnType<import('../plants/irrigated-fields.js').createIrrigatedFields>} options.fields - The parcels.
 * @param {ReturnType<import('./farm-plots.js').createFarmPlots>} options.plots - The land's farms.
 * @param {import('./land-site.js').LandSite} options.site - The record of the place at hand.
 * @param {object[]} [options.frames] - The frames cities lay their fields by, read as they stand when asked.
 * @param {{ bankDistance: (x: number, z: number, far: number) => number, onDryBank: (x: number, z: number, far: number) => boolean }} [options.waters] - The land's waters (`createLandWaters`).
 * @param {(x: number, z: number) => number} [options.clearOf] - How far a place lies clear of what a land keeps its fields off, 0 to 1.
 * @param {readonly string[]} [options.taken=UNFARMED] - The names in the record of what no field is laid over.
 * @param {Partial<typeof WORKED_GROUND>} [options.shape] - Changes to {@link WORKED_GROUND}.
 * @returns {{ layOut: (land: { plotsOnly?: boolean }) => void, workAt: (x: number, z: number, inland: number, hills: number) => number,
 *   fieldAt: (sheet: object, x: number, z: number) => object, write: (worked: Uint8Array, k: number) => void, riverBytes: number, riverReach: number }}
 *   `layOut` says whether only the land's farms are worked, or its whole plain. `workAt` says how far a place is a worked parcel and leaves
 *   its `worked` and `riverD` in the record, which `write` puts into point k of a sheet's `worked` channel. `fieldAt` is the parcel read
 *   back: the fields' `field`, its `k` how far the place is one. `riverBytes` is the channel's steps to a metre of `riverReach`.
 */
export function createWorkedGround({
  fields,
  plots,
  site,
  frames = [],
  waters = NO_WATERS,
  clearOf = anywhere,
  taken = UNFARMED,
  shape = {},
}) {
  const { shore, hills: HILLS, bank, river: RIVER } = { ...WORKED_GROUND, ...shape },
    { field, fieldsAt, parcelMiddle, workOn } = fields,
    riverBytes = 255 / RIVER,
    middle = [0, 0],
    read = [0, 0]; // how far the place read last could be worked, and its metres from a river
  let plotsOnly = false;

  function workAt(x, z, inland, hills) {
    const riverD = waters.bankDistance(x, z, RIVER);
    site.riverD = riverD;
    site.worked = 0;
    // the colours still need the river's distance outside farmland, where no parcel can be worked
    const farm = plotsOnly ? plots.within(x, z) : 1;
    if (farm <= 0 || waters.onDryBank(x, z, 2 * RIVER)) return 0;
    fieldsAt(x, z, frames, riverD, plots.laid());
    if (field.best <= 0) return 0;
    const could =
      (1 - mostOf(site, taken)) *
      sstep(shore[0], shore[1], inland) *
      sstep(HILLS[0], HILLS[1], hills) *
      sstep(bank[0], bank[1], riverD) *
      clearOf(x, z) *
      plots.clearOfYards(x, z);
    site.worked = could * farm;
    return plots.laid() ? workOn(site.worked, could * plots.farmedAt(x, z)) : workOn(site.worked);
  }

  // How far a sheet says (x, z) could be worked, 0 to 1, read between its points, into `read` with the metres to a river.
  function readAt({ x0, z0, spacing, stride, worked }, x, z) {
    const cells = stride - 1,
      u = clamp((x - x0) / spacing, 0, cells - 1e-4),
      v = clamp((z - z0) / spacing, 0, cells - 1e-4),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      k = (j * stride + i) * 2,
      below = k + stride * 2;
    read[1] = lerp(lerp(worked[k + 1], worked[k + 3], a), lerp(worked[below + 1], worked[below + 3], a), b) / riverBytes;
    return (read[0] = lerp(lerp(worked[k], worked[k + 2], a), lerp(worked[below], worked[below + 2], a), b) / 255);
  }
  function fieldAt(sheet, x, z) {
    const could = readAt(sheet, x, z),
      farmed = plots.laid();
    field.k = field.best = field.net = 0;
    if (could <= 0) return field;
    fieldsAt(x, z, frames, read[1], farmed);
    if (farmed) parcelMiddle(x, z, middle); // a farm's edge takes a parcel whole
    workOn(could, farmed ? readAt(sheet, middle[0], middle[1]) : could);
    return field;
  }

  return {
    layOut: land => {
      plotsOnly = !!land.plotsOnly;
    },
    workAt,
    fieldAt,
    write: (worked, k) => {
      worked[k * 2] = 255 * site.worked;
      worked[k * 2 + 1] = clamp(site.riverD * riverBytes, 0, 255);
    },
    riverBytes,
    riverReach: RIVER,
  };
}
