/**
 * How the crops of watered fields stand: which grid they are drawn on near the eye, and the look of each.
 *
 * ```js
 * const stands = { ...DEFAULT_CROP_STANDS, ripe: DEFAULT_CROP_STANDS.ripe.filter(({ plant }) => plant === 'barley') }; // no corn grows here
 * ```
 *
 * @level whole
 * @need standing crops on fields: young, ripe, cut or gone over
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { IRRIGATED_FIELDS } from './irrigated-fields.js';
import { BED_PLANTS, BED_SIDES } from './plant-vegetable.js';

/**
 * Default ring grids and placement dimensions (in metres) for standing crop tufts over irrigated fields: three nested rings
 * around the camera (close drilled plants stepping out to wider clumps), drilled row pitch, worked-ground threshold, bund
 * footpath clearance, palm watering-basin clearance, tuft blade height normalization, maximum clump width and edge taper room.
 */
export const FARM_CROPS = Object.freeze({
  rings: Object.freeze([
    Object.freeze({ cell: 0.45, side: 7, reach: 8.6 }),
    Object.freeze({ cell: 0.9, side: 8, reach: 21 }),
    Object.freeze({ cell: 1.6, side: 12, reach: 60 }),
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
  /** Metres in from a parcel's edge within which feet and beasts have thinned and stunted what stands, and the share left at the edge. */
  trodden: Object.freeze([1.4, 0.35]),
  /** How far a drilled row wanders off its line, metres, and how long its bends are, radians a metre. */
  waver: Object.freeze([0.055, 0.7]),
  /** The share of tufts with a weed among them, where a stand names `weeds`. */
  weedy: 0.035,
});

const drilled = stand => Object.freeze({ share: 1, wide: 1.1, rows: FARM_CROPS.rows, ...stand }),
  // a kitchen garden's bed: plants of their own size, set out at their own pitch, of their own colour but for a little of the place's
  bed = plant => Object.freeze({ plant, share: 0.94, high: 1, tone: Object.freeze([0.8, 0.85, 0.75]) });
/**
 * Default crop stand profiles (density share, width multiplier, max height in metres, linear RGB colour, optional drilled row
 * pitch in metres, `plant`, what grows there: grass unless told, and `weeds`, the herbs that come up among it) for each irrigated parcel
 * state (`crop`, `ripe`, `cut`, `old`, `garden`, `grove`, `verge`, `bund`). Of a list, each parcel, and in a garden each run of a bed, has one.
 * A `plant` out of `BED_PLANTS` is set out in its rows, and its `high` is a share of its own size.
 * Callers supply their own table to match a world's ground palette and crops.
 */
export const DEFAULT_CROP_STANDS = Object.freeze({
  crop: Object.freeze([
    drilled({ high: 0.62, tone: Object.freeze([0.16, 0.24, 0.08]) }),
    drilled({ high: 0.7, tone: Object.freeze([0.2, 0.27, 0.13]), plant: 'flax' }),
    drilled({ high: 0.5, tone: Object.freeze([0.18, 0.26, 0.09]) }),
  ]),
  ripe: Object.freeze([
    drilled({ high: 0.95, tone: Object.freeze([0.42, 0.31, 0.12]), plant: 'corn', weeds: Object.freeze(['poppy', 'cornflower']) }),
    drilled({ high: 0.8, tone: Object.freeze([0.44, 0.35, 0.17]), plant: 'barley', weeds: Object.freeze(['poppy']) }),
  ]),
  cut: drilled({ share: 0.6, wide: 0.6, high: 0.16, tone: Object.freeze([0.34, 0.26, 0.13]), plant: 'stubble' }),
  old: Object.freeze({ share: 0.4, wide: 0.8, high: 0.3, tone: Object.freeze([0.29, 0.22, 0.11]), weeds: Object.freeze(['thistle']) }),
  garden: Object.freeze(['cabbage', 'onion', 'bean', 'gourd', 'onion', 'cabbage'].map(bed)),
  grove: Object.freeze({ share: 0.2, wide: 0.7, high: 0.4, tone: Object.freeze([0.15, 0.21, 0.08]) }),
  verge: Object.freeze({ share: 0.75, wide: 0.9, high: 0.85, tone: Object.freeze([0.15, 0.2, 0.06]) }),
  bund: Object.freeze({ share: 0.45, wide: 0.6, high: 0.3, tone: Object.freeze([0.3, 0.25, 0.13]) }),
});

/**
 * Create a zero-allocation crop-tuft placer (`cropAt`) and stand resolver (`standOf`) for irrigated parcels built with
 * `createIrrigatedFields`, ready to pass directly into `tuftPatch`.
 *
 * @param {object} options
 * @param {(x: number, z: number) => object} options.fieldAt - Queries the irrigated field state at `(x, z)` metres.
 * @param {() => number} options.gardenBed - Evaluates the garden bed value at the last queried field point (`< bedBare` is bare/furrow).
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler at `(x, z)` in metres.
 * @param {typeof DEFAULT_CROP_STANDS} [options.stands=DEFAULT_CROP_STANDS] - Per-state crop stand definitions and linear RGB tones.
 * @param {Partial<typeof IRRIGATED_FIELDS>} [options.fieldShape=IRRIGATED_FIELDS] - Parcel geometry thresholds (`bank`, `bedBare`, `bund`, `palmPitch`, `verge`).
 * @param {Partial<typeof FARM_CROPS>} [options.shape] - Overrides for {@link FARM_CROPS}.
 * @returns {{
 *   cropAt: (x: number, z: number, h1: number, h2: number, ix: number, iz: number, tuft: object, cell: number) => boolean,
 *   standOf: (field: object) => object | null,
 *   rings: readonly { cell: number, side: number, reach: number }[]
 * }}
 */
export function createCropPlacer({ fieldAt, gardenBed, ground, stands = DEFAULT_CROP_STANDS, fieldShape = IRRIGATED_FIELDS, shape = {} }) {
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
    trodden = shape.trodden ?? FARM_CROPS.trodden,
    waver = shape.waver ?? FARM_CROPS.waver,
    weedy = shape.weedy ?? FARM_CROPS.weedy;
  // Of a list of stands, the one that falls to `own`, 0 to 1.
  const oneOf = (stand, own) =>
    Array.isArray(stand) ? stand[Math.min(stand.length - 1, Math.max(0, Math.floor(own * stand.length)))] : stand;

  const bedOf = sown => (sown < bedBare ? null : oneOf(stands.garden, (sown - bedBare) / (1 - bedBare)));
  // What stands in a parcel worked as `field` says, at the point it was asked about: one of `stands`, or null.
  function standOf(field) {
    switch (field.use) {
      case 'crop':
        return oneOf(stands.crop, field.tone);
      case 'ripe':
        return field.work > 0 ? stands.cut : oneOf(stands.ripe, field.tone);
      case 'stubble':
        return stands.cut;
      case 'tilled':
        return field.work > 0 ? null : stands.old; // nothing on a turned furrow
      case 'garden':
        return bedOf(gardenBed()); // nor in a bed's furrow, or a bed left bare
      default: {
        // A grove: keep each palm's watering basin clear.
        const a = (Math.floor(field.a / palmPitch) + 0.5) * palmPitch - field.a,
          b = (Math.floor(field.b / palmPitch) + 0.5) * palmPitch - field.b;
        return a * a + b * b < basinClearSq ? null : stands.grove;
      }
    }
  }

  // A bed's plant for the cell (ix, iz): the place in its rows nearest the cell's middle, if that lies in the cell, so that each has one cell.
  function setOut(stand, own, ix, iz, tuft, cell) {
    const ring = Math.max(
        0,
        rings.findIndex(one => one.cell === cell),
      ),
      pitch = BED_PLANTS[stand.plant].pitch * (BED_SIDES[ring] ?? 1),
      x = (ix + 0.5) * cell,
      z = (iz + 0.5) * cell;
    let field = fieldAt(x, z);
    if (field.k < worked || field.water < verge || standOf(field) !== stand) return false;
    const a = (Math.floor(field.a / pitch) + 0.5) * pitch,
      b = (Math.floor(field.b / pitch) + 0.5) * pitch,
      [ax, az, bx, bz] = field.axes;
    tuft.x = x;
    tuft.z = z;
    // twice, for the plan is bent: so its neighbours find the same place for it
    for (let step = 0; step < 2; step++) {
      const da = a - field.a,
        db = b - field.b;
      tuft.x += da * ax + db * bx;
      tuft.z += da * az + db * bz;
      if (!step) field = fieldAt(tuft.x, tuft.z);
    }
    if (Math.floor(tuft.x / cell) !== ix || Math.floor(tuft.z / cell) !== iz) return false;
    // nobody plants to a hair, nor does all of it thrive
    const off = ring ? 0 : 0.08 * pitch;
    tuft.x += Math.sin(own * 91) * off;
    tuft.z += Math.cos(own * 57) * off;
    tuft.turn = Math.atan2(-bz, bx) + (own - 0.5) * (ring ? 0 : 0.6);
    tuft.whole = true;
    tuft.wide = 0.82 + own * 0.34;
    tuft.tall = stand.high * (0.8 + ((own * 7.7) % 1) * 0.36);
    return true;
  }

  // Decide whether a crop tuft stands in a cell at (x, z) of width `cell` metres and write its transform/colour into `tuft`.
  function cropAt(x, z, firstChance, secondChance, ix, iz, tuft, cell) {
    const field = fieldAt(x, z);
    if (field.net < worked) return false;
    const rim = Math.min(field.edge, field.end);
    let stand = stands.verge,
      grown = 1; // how much of its height and number what stands here has kept
    if (field.water < verge) {
      if (field.water < bank) return false; // a canal's water and its dug bank
    } else if (field.edge < bundClear || field.end < bundClear) {
      if (rim < path) return false;
      stand = stands.bund;
    } else if (field.k < worked) return false;
    else {
      stand = standOf(field);
      grown = trodden[1] + (1 - trodden[1]) * sstep(bundClear, bundClear + trodden[0], rim);
    }
    if (!stand || secondChance > stand.share * grown) return false;
    const shade = 0.85 + firstChance * 0.35;
    if (BED_PLANTS[stand.plant]) {
      if (!setOut(stand, firstChance, ix, iz, tuft, cell)) return false;
    } else {
      if (stand.rows && cell < stand.rows) {
        // Drilled grain rows where the grid is finer than the row pitch: step across the parcel to the nearest row, which wanders a little.
        const row = Math.round(field.a / stand.rows),
          step = row * stand.rows + waver[0] * Math.sin(field.b * waver[1] + row * 2.4) - field.a;
        tuft.x = x + step * field.axes[0];
        tuft.z = z + step * field.axes[1];
      }
      const edgeRoom = stand === stands.verge || stand === stands.bund ? widest : room[0] + room[1] * rim;
      tuft.wide = Math.min(widest, edgeRoom, cell * stand.wide * (0.8 + firstChance * 0.4));
      tuft.tall = (stand.high * (0.88 + firstChance * 0.24) * (0.6 + 0.4 * grown)) / blade;
    }
    tuft.y = ground(tuft.x, tuft.z) - sink;
    tuft.r = stand.tone[0] * shade;
    tuft.g = stand.tone[1] * shade;
    tuft.b = stand.tone[2] * shade;
    if (stand.plant) tuft.plant = stand.plant;
    const weed = (firstChance * 57.31 + secondChance * 13.7) % 1;
    if (stand.weeds && weed < weedy) tuft.among = stand.weeds[Math.floor((weed / weedy) * stand.weeds.length)];
    tuft.stalks = 0;
    return true;
  }

  return { cropAt, standOf, rings };
}
