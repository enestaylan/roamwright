import { IRRIGATED_FIELDS } from './irrigated-fields.js';

/**
 * Default ring grids and placement dimensions (in metres) for standing crop tufts over irrigated fields: three nested rings
 * around the camera (close drilled plants stepping out to wider clumps), drilled row pitch, worked-ground threshold, bund
 * footpath clearance, palm watering-basin clearance, tuft blade height normalization, maximum clump width, edge taper room,
 * and grain-ear edge margin.
 */
export const FARM_CROPS = Object.freeze({
  rings: Object.freeze([
    Object.freeze({ cell: 0.45, half: 20, refill: 2 }),
    Object.freeze({ cell: 0.9, half: 24, refill: 4 }),
    Object.freeze({ cell: 1.6, half: 25, refill: 8 }),
  ]),
  rows: 0.69,
  worked: 0.5,
  path: 0.14,
  bundExtra: 0.1,
  basinClear: 1.7,
  sink: 0.03,
  blade: 0.82,
  widest: 1.3,
  room: Object.freeze([0.3, 1.2]),
  earRoom: 1.2,
});

/**
 * Default crop stand profiles (density share, width multiplier, max height in metres, linear RGB colour, optional drilled row
 * pitch in metres and grain-ear flag) for each irrigated parcel state (`crop`, `ripe`, `cut`, `old`, `garden`, `grove`,
 * `verge`, `bund`). Callers supply their own table to match a world's ground palette and crops.
 */
export const DEFAULT_CROP_STANDS = Object.freeze({
  crop: Object.freeze({ share: 1, wide: 1.1, high: 0.62, tone: Object.freeze([0.16, 0.24, 0.08]), rows: FARM_CROPS.rows }),
  ripe: Object.freeze({ share: 1, wide: 1.1, high: 0.95, tone: Object.freeze([0.42, 0.31, 0.12]), ears: true, rows: FARM_CROPS.rows }),
  cut: Object.freeze({ share: 0.6, wide: 0.6, high: 0.16, tone: Object.freeze([0.34, 0.26, 0.13]), rows: FARM_CROPS.rows }),
  old: Object.freeze({ share: 0.4, wide: 0.8, high: 0.3, tone: Object.freeze([0.29, 0.22, 0.11]) }),
  garden: Object.freeze({ share: 0.85, wide: 0.75, high: 0.34, tone: Object.freeze([0.14, 0.22, 0.09]) }),
  grove: Object.freeze({ share: 0.2, wide: 0.7, high: 0.4, tone: Object.freeze([0.15, 0.21, 0.08]) }),
  verge: Object.freeze({ share: 0.75, wide: 0.9, high: 0.85, tone: Object.freeze([0.15, 0.2, 0.06]) }),
  bund: Object.freeze({ share: 0.45, wide: 0.6, high: 0.3, tone: Object.freeze([0.3, 0.25, 0.13]) }),
});

/**
 * Create a zero-allocation crop-tuft placer (`cropAt`) and stand resolver (`standOf`) for irrigated parcels built with
 * `createIrrigatedFields`, ready to pass directly into a scatter grid or `tuftPatch`.
 *
 * @param {object} options
 * @param {(x: number, z: number) => object} options.fieldAt - Queries the irrigated field state at `(x, z)` metres.
 * @param {() => number} options.gardenBed - Evaluates the garden bed value at the last queried field point (`< bedBare` is bare/furrow).
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler at `(x, z)` in metres.
 * @param {typeof DEFAULT_CROP_STANDS} [options.stands=DEFAULT_CROP_STANDS] - Per-state crop stand definitions and linear RGB tones.
 * @param {number} [options.ears=0] - Encoded flower/ear attribute value written to `tuft.flower` on ripe stands clear of parcel edges.
 * @param {Partial<typeof IRRIGATED_FIELDS>} [options.fieldShape=IRRIGATED_FIELDS] - Parcel geometry thresholds (`bank`, `bedBare`, `bund`, `palmPitch`, `verge`).
 * @param {Partial<typeof FARM_CROPS>} [options.shape] - Overrides for {@link FARM_CROPS}.
 * @returns {{
 *   cropAt: (x: number, z: number, h1: number, h2: number, ix: number, iz: number, tuft: object, cell: number) => boolean,
 *   standOf: (field: object) => object | null,
 *   rings: readonly { cell: number, half: number, refill: number }[]
 * }}
 */
export function createCropPlacer({
  fieldAt,
  gardenBed,
  ground,
  stands = DEFAULT_CROP_STANDS,
  ears = 0,
  fieldShape = IRRIGATED_FIELDS,
  shape = {},
}) {
  const bank = fieldShape.bank ?? IRRIGATED_FIELDS.bank,
    bedBare = fieldShape.bedBare ?? IRRIGATED_FIELDS.bedBare,
    bund = fieldShape.bund ?? IRRIGATED_FIELDS.bund,
    palmPitch = fieldShape.palmPitch ?? IRRIGATED_FIELDS.palmPitch,
    verge = fieldShape.verge ?? IRRIGATED_FIELDS.verge;
  const rings = shape.rings ?? FARM_CROPS.rings,
    worked = shape.worked ?? FARM_CROPS.worked,
    path = shape.path ?? FARM_CROPS.path,
    bundClear = bund + (shape.bundExtra ?? FARM_CROPS.bundExtra),
    basinClear = shape.basinClear ?? FARM_CROPS.basinClear,
    basinClearSq = basinClear * basinClear,
    sink = shape.sink ?? FARM_CROPS.sink,
    blade = shape.blade ?? FARM_CROPS.blade,
    widest = shape.widest ?? FARM_CROPS.widest,
    room = shape.room ?? FARM_CROPS.room,
    earRoom = shape.earRoom ?? FARM_CROPS.earRoom;

  // What stands in a parcel worked as `field` says, at the point it was asked about: one of `stands`, or null.
  function standOf(field) {
    switch (field.use) {
      case 'crop':
        return stands.crop;
      case 'ripe':
        return field.work > 0 ? stands.cut : stands.ripe;
      case 'stubble':
        return stands.cut;
      case 'tilled':
        return field.work > 0 ? null : stands.old; // nothing on a turned furrow
      case 'garden':
        return gardenBed() < bedBare ? null : stands.garden; // nor in a bed's furrow, or a bed left bare
      default: {
        // A grove: keep each palm's watering basin clear.
        const a = (Math.floor(field.a / palmPitch) + 0.5) * palmPitch - field.a,
          b = (Math.floor(field.b / palmPitch) + 0.5) * palmPitch - field.b;
        return a * a + b * b < basinClearSq ? null : stands.grove;
      }
    }
  }

  // Decide whether a crop tuft stands in a cell at (x, z) of width `cell` metres and write its transform/colour into `tuft`.
  function cropAt(x, z, h1, h2, ix, iz, tuft, cell) {
    const field = fieldAt(x, z);
    if (field.net < worked) return false;
    let stand = stands.verge;
    if (field.water < verge) {
      if (field.water < bank) return false; // a canal's water and its dug bank
    } else if (field.edge < bundClear || field.end < bundClear) {
      if (Math.min(field.edge, field.end) < path) return false;
      stand = stands.bund;
    } else if (field.k < worked) return false;
    else stand = standOf(field);
    if (!stand || h2 > stand.share) return false;
    if (stand.rows && cell < stand.rows) {
      // Drilled grain rows where the grid is finer than the row pitch: step across the parcel to the nearest row.
      const step = Math.round(field.a / stand.rows) * stand.rows - field.a;
      tuft.x = x + step * field.axes[0];
      tuft.z = z + step * field.axes[1];
    }
    const edgeRoom = stand === stands.verge || stand === stands.bund ? widest : room[0] + room[1] * Math.min(field.edge, field.end),
      wide = Math.min(widest, edgeRoom, cell * stand.wide * (0.8 + h1 * 0.4)),
      shade = 0.85 + h1 * 0.35;
    tuft.y = ground(tuft.x, tuft.z) - sink;
    tuft.wide = wide;
    tuft.tall = (stand.high * (0.88 + h1 * 0.24)) / blade;
    tuft.r = stand.tone[0] * shade;
    tuft.g = stand.tone[1] * shade;
    tuft.b = stand.tone[2] * shade;
    tuft.flower = stand.ears && Math.min(field.edge, field.end) > earRoom ? ears : 0;
    return true;
  }

  return { cropAt, standOf, rings };
}
