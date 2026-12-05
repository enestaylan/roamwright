/**
 * Military and caravan camp layout builders: pitched tent grids with interspersed cookfires and
 * frame-budgeted wagon lines with box colliders. Pure layout calling caller-supplied prop kits;
 * worker-safe (no Three.js imports).
 * @module
 */

import { TAU } from '../math/scalar.js';
import { C as defaultColor } from './primitives.js';

/** Default spacing, gap probabilities and sun-bleached sailcloth palette for camp layouts. */
export const CAMP_DEFAULTS = Object.freeze({
  canvasPalette: Object.freeze([0xb8a988, 0xa89878, 0xc4b494, 0x9a8a6c]),
  tentSkip: 0.12,
  fileSpacing: 6.2,
  rowSpacing: 8.4,
  tentCollider: Object.freeze({ hx: 1.7, hz: 2.3 }),
  wagonCollider: Object.freeze({ hx: 1.4, hz: 2.6 }),
  coveredChance: 0.7,
  wagonsPerBreath: 2,
});

/**
 * Lay out a rotated `rows` × `files` grid of pitched tents around `(x, z)` in a local spot frame,
 * skipping occasional gaps, pushing box colliders into `solid`, and placing a cookfire beside every
 * fourth tent.
 *
 * @param {object} options
 * @param {object} options.kit - Destination kit builders passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Grid centre local X in metres.
 * @param {number} [options.z=0] - Grid centre local Z in metres.
 * @param {number} [options.turn=0] - Grid yaw bearing in radians.
 * @param {number} options.rows - Number of tent rows.
 * @param {number} options.files - Number of tent files per row.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function, rng: () => number) => void} options.placeKit - Prop placement helper (`kitAt`).
 * @param {(B: object, rng: () => number, canvas: number[]) => void} options.buildTent - Single tent geometry builder.
 * @param {(B: object, rng: () => number) => void} [options.buildCookfire] - Optional cookfire geometry builder.
 * @param {((x: number, y: number, z: number, size: number, smoke: number) => void) | null} [options.onFire=null] - Callback invoked for each placed cookfire in world coordinates.
 * @param {readonly number[]} [options.canvasPalette=CAMP_DEFAULTS.canvasPalette] - Tent canvas sRGB hex tones.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 */
export function buildTentLines({
  kit,
  spot,
  random,
  x = 0,
  z = 0,
  turn = 0,
  rows,
  files,
  solid = null,
  placeKit,
  buildTent,
  buildCookfire = null,
  onFire = null,
  canvasPalette = CAMP_DEFAULTS.canvasPalette,
  color = defaultColor,
}) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < files; j++) {
      if (random() < CAMP_DEFAULTS.tentSkip) continue;
      const dx = (j - (files - 1) / 2) * CAMP_DEFAULTS.fileSpacing + (random() - 0.5);
      const dz = (i - (rows - 1) / 2) * CAMP_DEFAULTS.rowSpacing + (random() - 0.5);
      const px = x + dx * c + dz * s;
      const pz = z - dx * s + dz * c;
      const py = spot.Y(px, pz);
      placeKit(
        kit,
        spot.x0 + px,
        py,
        spot.z0 + pz,
        turn + (random() - 0.5) * 0.12,
        false,
        (B, r) => buildTent(B, r, color(canvasPalette[(random() * canvasPalette.length) | 0], 0.06, random)),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.tentCollider.hx, hz: CAMP_DEFAULTS.tentCollider.hz, rot: turn });
      if ((i * files + j) % 4 === 1) {
        const qx = px + 3.1 * c + 0.4 * s;
        const qz = pz - 3.1 * s + 0.4 * c;
        if (buildCookfire) placeKit(kit, spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, random() * TAU, false, buildCookfire, random);
        if (onFire) onFire(spot.x0 + qx, spot.Y(qx, qz), spot.z0 + qz, 0.3, 0.6);
      }
    }
}

/**
 * Draw up a line of `count` wagons starting at `(x, z)` spaced `gap` metres apart along bearing
 * `turn`, pushing box colliders into `solid` and optionally yielding between small batches via
 * `breathe` so streaming frames stay smooth.
 *
 * @param {object} options
 * @param {object} options.kit - Destination kit builders passed to `placeKit`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Start local X in metres.
 * @param {number} [options.z=0] - Start local Z in metres.
 * @param {number} [options.turn=0] - Line heading in radians.
 * @param {number} options.count - Number of wagons to place.
 * @param {number} options.gap - Spacing between wagons in metres.
 * @param {Array<object> | null} [options.solid=null] - Optional collider output list.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function, rng: () => number) => void} options.placeKit - Prop placement helper (`kitAt`).
 * @param {(B: object, rng: () => number, covered: boolean) => void} options.buildWagon - Single wagon geometry builder.
 * @param {(() => Promise<void>) | null} [options.breathe=null] - Optional async frame-yield callback between batches.
 * @param {number} [options.batchSize=CAMP_DEFAULTS.wagonsPerBreath] - Wagons built before calling `breathe`.
 * @returns {Promise<void>}
 */
export async function buildWagonLine({
  kit,
  spot,
  random,
  x = 0,
  z = 0,
  turn = 0,
  count,
  gap,
  solid = null,
  placeKit,
  buildWagon,
  breathe = null,
  batchSize = CAMP_DEFAULTS.wagonsPerBreath,
}) {
  for (let first = 0; first < count; first += batchSize) {
    const past = Math.min(first + batchSize, count);
    for (let i = first; i < past; i++) {
      const px = x + Math.sin(turn) * i * gap + (random() - 0.5) * 0.8;
      const pz = z + Math.cos(turn) * i * gap + (random() - 0.5) * 0.8;
      const yaw = turn + (random() - 0.5) * 0.25;
      placeKit(
        kit,
        spot.x0 + px,
        spot.Y(px, pz),
        spot.z0 + pz,
        yaw,
        false,
        (B, r) => buildWagon(B, r, random() < CAMP_DEFAULTS.coveredChance),
        random,
      );
      if (solid)
        solid.push({ x: spot.x0 + px, z: spot.z0 + pz, hx: CAMP_DEFAULTS.wagonCollider.hx, hz: CAMP_DEFAULTS.wagonCollider.hz, rot: yaw });
    }
    if (breathe) await breathe();
  }
}
