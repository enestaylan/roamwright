/**
 * The hedges on the headlands of rain-fed fields (`irrigated-fields.js`), planted bush by bush on the lines the ground's shader draws
 * them along, square of ground by square. Each bush is found from its own place in the hedge, so the squares on either side of a border,
 * and the parcels on either side of a hedge, plant one hedge between them.
 *
 * ```js
 * import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
 * import { createFieldHedges } from 'roamwright/geometry/land/field-hedges.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash } from 'roamwright/math/numbers/random.js';
 *
 * const hash = createHash(7),
 *   fields = createIrrigatedFields({ noise: createNoise(7).vnoise, hash }),
 *   parcelAt = (x, z) => fields.fieldsAt(x, z, [], Infinity, true),
 *   hedges = createFieldHedges({ fields, parcelAt, hash }),
 *   bushes = [];
 * hedges([9000, 9200, 9000, 9200], (kind, x, z, size) => bushes.push([kind, x, z, size]));
 * ```
 * @level place
 * @need hedges between my fields, the same bushes from either side
 * @module
 */

/** How a hedge is planted: `tree`, how many of its bushes stand by a tree; metres between the bushes (`pitch`), and between the points a square is searched at for its parcels (`scan`). */
export const FIELD_HEDGES = Object.freeze({ tree: 0.045, pitch: 2.2, scan: 12 });

/**
 * Makes the planter of a land's hedges.
 * @param {object} options
 * @param {{ hedgePoints: Function, planToLand: Function }} options.fields - The fields (`createIrrigatedFields`).
 * @param {(x: number, z: number) => { seed: number, id: number, row: number, net: number } | null} options.parcelAt - Asks the fields about
 *   (x, z), so that they hold its parcel, and returns it; null where nothing is worked.
 * @param {(ix: number, iz: number, seed: number) => number} options.hash - Seeded coordinate hash, each bush's chances.
 * @param {number} [options.seed] - The seed of those chances.
 * @param {Partial<typeof FIELD_HEDGES>} [options.look] - Changes to {@link FIELD_HEDGES}.
 * @returns {(square: [number, number, number, number], put: (kind: 'bush' | 'broadleaf', x: number, z: number, size: number, sink: number, yaw: number) => void) => void}
 *   Plants the hedges that stand in the square [x0, x1, z0, z1).
 */
export function createFieldHedges({ fields: { hedgePoints, planToLand }, parcelAt, hash, seed = 1271, look = {} }) {
  const { tree, pitch, scan } = { ...FIELD_HEDGES, ...look },
    points = [],
    spot = [0, 0];
  return function plantHedges([x0, x1, z0, z1], put) {
    const stood = new Set(),
      found = new Set();
    for (let z = z0 - scan / 2; z < z1 + scan; z += scan)
      for (let x = x0 - scan / 2; x < x1 + scan; x += scan) {
        const parcel = parcelAt(x, z);
        if (!parcel) continue;
        const key = `${parcel.seed}:${parcel.id}:${parcel.row}`;
        if (found.has(key)) continue;
        found.add(key);
        points.length = 0;
        hedgePoints(pitch, (a, b) => points.push(...planToLand(a, b, x, z, spot)));
        for (let n = 0; n < points.length; n += 2) {
          const px = points[n],
            pz = points[n + 1];
          if (px < x0 || px >= x1 || pz < z0 || pz >= z1) continue;
          const i = Math.round(px),
            j = Math.round(pz),
            place = i * 65536 + j;
          if (stood.has(place)) continue; // the parcel over the hedge has planted it
          stood.add(place);
          const chance = hash(i, j, seed),
            size = hash(j, i, seed),
            yaw = chance * Math.PI * 2 * 7;
          put('bush', px + (chance - 0.5) * 1.1, pz + (size - 0.5) * 1.1, 0.85 + size * 0.7, 0, yaw);
          if (chance < tree) put('broadleaf', px, pz, 0.6 + size * 0.55, 0, yaw);
        }
      }
  };
}
