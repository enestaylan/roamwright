/**
 * What stands in rows on the parcels of worked fields (`irrigated-fields.js`), square of ground by square: the stooks of a reaped
 * parcel down the lanes of its strip, and the trees of an orchard or a date grove, one to each square of its rows. The parcels bend with
 * the land, and the rows with them.
 *
 * ```js
 * import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
 * import { createFieldOrchard } from 'roamwright/geometry/plants/field-rows.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 * import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const fields = createIrrigatedFields({ noise: createNoise(7).vnoise, hash: createHash(7) }),
 *   parcelAt = (x, z) => fields.fieldsAt(x, z, [], Infinity, true),
 *   plantOrchards = createFieldOrchard({ fields, parcelAt, isPlanted: parcel => parcel.use === 'grove' }),
 *   palms = [];
 * plantOrchards([9000, 9200, 9000, 9200], mulberry32(3), (kind, x, z, size) => palms.push([x, z, size]));
 * ```
 * @level place
 * @need sheaves standing in rows on reaped fields, or the trees of a planted grove
 * @module
 */
import { IRRIGATED_FIELDS } from './irrigated-fields.js';

/**
 * How stooks stand: metres between them down a lane (`along`) and between lanes (`across`), how far one strays from its row (`shake`, half to
 * each side), the room kept clear of a parcel's sides and ends; how a place is found on a bent parcel: the most `steps` toward it, the
 * share of the way each goes (`damp`: a full one overshoots where the parcel bends) and the metres it may still be off (`miss`); how far
 * its ridge is turned from its lane (`turn`, radians in all) and its size, from the least to so much more.
 */
export const STOOK_ROWS = Object.freeze({
  along: 9.5,
  across: 7.4,
  shake: 1.2,
  side: 2.2,
  end: 4,
  steps: 8,
  damp: 0.8,
  miss: 0.6,
  turn: 0.2,
  size: [0.9, 0.2],
});

/**
 * A parcel as the fields tell of it at one place (`createIrrigatedFields`): which it is (`seed`, `id`, `row`), how far the place is worked
 * land (`k`), where the place lies on the parcel's plan (`a`, `b`, and `across` its strip), the strip's `width`, metres to the parcel's
 * sides (`edge`) and ends (`end`), and the ways its plan's two axes run on the land (`axes`).
 *
 * @typedef {{ seed: number, id: number, row: number, k: number, a: number, b: number, across: number, width: number, edge: number,
 *   end: number, axes: number[] }} Parcel
 */

/**
 * Makes the planter of stooks on reaped parcels.
 *
 * @param {object} options
 * @param {(x: number, z: number) => Parcel} options.parcelAt Asks the fields about (x, z).
 * @param {number} [options.length] Metres of a parcel down its strip.
 * @param {number} [options.worked=0.5] How far a place must be worked land for a stook to stand on it.
 * @param {string} [options.kind='stook'] The name each is put by.
 * @param {Partial<typeof STOOK_ROWS>} [options.shape] Changes to {@link STOOK_ROWS}.
 * @returns {(at: { x: number, z: number }, square: [number, number, number, number], laid: Set<string>, random: () => number, put: (kind: string,
 *   x: number, z: number, size: number, sink: number, yaw: number) => void) => void} Sets out the stooks of the parcel at the place `at` that
 *   stand in the square [x0, x1, z0, z1). `laid` holds the parcels this square has had, each being laid once.
 */
export function createFieldStooks({ parcelAt, length = IRRIGATED_FIELDS.cell[1], worked = 0.5, kind = 'stook', shape = {} }) {
  const told = { ...STOOK_ROWS, ...shape };
  // The place `across` and `along` on the plan of the parcel whose axes are given, looked for from (x, z); null where it bends too sharply.
  const placeOf = (across, along, [ax, az, bx, bz], x, z) => {
    let at = parcelAt(x, z);
    for (let step = 0; step < told.steps; step++) {
      const da = (across - at.a) * told.damp,
        db = (along - at.b) * told.damp;
      x += ax * da + bx * db;
      z += az * da + bz * db;
      at = parcelAt(x, z);
    }
    return Math.abs(across - at.a) + Math.abs(along - at.b) > told.miss ? null : { x, z, at };
  };
  return function plantStooks({ x, z }, square, laid, random, put) {
    const parcel = parcelAt(x, z),
      { id, row, seed } = parcel,
      key = `${seed}:${id}:${row}`;
    if (laid.has(key)) return;
    laid.add(key);
    const axes = [...parcel.axes],
      lanes = Math.max(1, Math.floor((parcel.width - 2 * told.side) / told.across)),
      firstAcross = parcel.a - parcel.across + (parcel.width - (lanes - 1) * told.across) / 2,
      count = Math.floor(length / told.along),
      firstAlong = row * length + (length - (count - 1) * told.along) / 2;
    let from = { x, z }; // where the last stook was found: the next is looked for from there, not from a search that failed
    for (let lane = 0; lane < lanes; lane++)
      for (let n = 0; n < count; n++) {
        const across = firstAcross + lane * told.across + (random() - 0.5) * told.shake,
          along = firstAlong + n * told.along + (random() - 0.5) * told.shake,
          turn = (random() - 0.5) * told.turn,
          found = placeOf(across, along, axes, from.x, from.z);
        if (!found) continue;
        const { x: px, z: pz, at } = found;
        if (px < square[0] || px >= square[1] || pz < square[2] || pz >= square[3]) continue;
        if (at.id !== id || at.row !== row || at.seed !== seed || at.k < worked || at.edge < told.side || at.end < told.end) continue;
        from = found;
        put(kind, px, pz, told.size[0] + random() * told.size[1], 0, Math.atan2(at.axes[2], at.axes[3]) + turn);
      }
  };
}

/**
 * How an orchard is found and planted: metres between the points a square of ground is searched at for its parcels (`scan`, less than a
 * parcel's least width), how far a tree stands off the middle of its place at the most (`shake`), and its size, from the least to so much
 * more.
 */
export const FIELD_ORCHARD = Object.freeze({ scan: 12, shake: 0.5, size: [0.78, 0.5] });

/**
 * Makes the planter of a land's orchards: a tree in the middle of each square of a planted parcel's rows.
 *
 * @param {object} options
 * @param {{ palmSquares: Function, planToLand: Function }} options.fields The fields (`createIrrigatedFields`).
 * @param {(x: number, z: number) => Parcel} options.parcelAt Asks the fields about (x, z), so that they hold its parcel.
 * @param {(parcel: Parcel) => boolean} options.isPlanted Whether a parcel is an orchard.
 * @param {number} [options.pitch] Metres between its trees, as the fields' own squares are.
 * @param {string} [options.kind='date'] The name each tree is put by.
 * @param {Partial<typeof FIELD_ORCHARD>} [options.shape] Changes to {@link FIELD_ORCHARD}.
 * @returns {(square: [number, number, number, number], random: () => number, put: (kind: string, x: number, z: number, size: number) => void) => void}
 *   Plants those that stand in the square [x0, x1, z0, z1).
 */
export function createFieldOrchard({
  fields: { palmSquares, planToLand },
  parcelAt,
  isPlanted,
  pitch = IRRIGATED_FIELDS.palmPitch,
  kind = 'date',
  shape = {},
}) {
  const { scan, shake, size } = { ...FIELD_ORCHARD, ...shape },
    squares = [0, 0, 0, 0],
    spot = [0, 0];
  return function plantOrchards([x0, x1, z0, z1], random, put) {
    const found = new Set();
    for (let z = z0 + scan / 2; z < z1; z += scan)
      for (let x = x0 + scan / 2; x < x1; x += scan) {
        const parcel = parcelAt(x, z);
        if (!isPlanted(parcel)) continue;
        const key = `${parcel.seed}:${parcel.id}:${parcel.row}`;
        if (found.has(key)) continue;
        found.add(key);
        const [a0, a1, b0, b1] = palmSquares(squares);
        for (let b = b0; b < b1; b++)
          for (let a = a0; a < a1; a++) {
            // from the point the parcel was found at, which the fields still hold: nothing in this loop asks of another
            const [px, pz] = planToLand((a + 0.5) * pitch, (b + 0.5) * pitch, x, z, spot);
            if (px < x0 || px >= x1 || pz < z0 || pz >= z1) continue; // the next square of ground stands its own
            put(kind, px + (random() - 0.5) * 2 * shake, pz + (random() - 0.5) * 2 * shake, size[0] + random() * size[1]);
          }
      }
  };
}
