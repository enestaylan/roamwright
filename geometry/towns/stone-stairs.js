/**
 * Outdoor stone stair flights: builds straight flights of grounded masonry treads (each solid down to `footY` so sloping
 * ground never shows daylight beneath them), optional flanking cheek walls and collider callbacks, and returns the flight
 * metrics needed to bind a walkable ramp deck. Works in standard builder `(x, z)` coordinates (for a town's `(u, v)`
 * frame pass `[u, -v]`). Worker-safe.
 *
 * ```js
 * const { steps } = stoneStairFlight(into, { from: [0, -10], to: [14, -10], width: 6, baseY: 0, topY: 4.5, color: [0.4, 0.37, 0.32] });
 * ```
 *
 * @level part
 * @need a flight of stone steps up a slope or to a podium
 * @module
 */

import { dim } from '../../math/numbers/color.js';

/**
 * Default configuration for {@link stoneStairFlight}.
 */
export const STONE_STAIR_DEFAULTS = Object.freeze({
  maxRiser: 0.3,
  minSteps: 1,
  overlap: 0.002,
  topStep: true,
  order: 'up',
  shade: 1,
  shadeStep: 0,
  cheekWidth: 0.7,
  cheekLift: 1.1,
});

/**
 * Builds a straight outdoor stone stair flight from `from` (foot) to `to` (top) in builder `(x, z)` coordinates.
 * @param {{ box: Function }} builder - Target geometry builder exposing `box(x, y, z, w, h, d, col, rot?)`.
 * @param {object} spec
 * @param {[number, number]} spec.from - Foot-edge centre `[x, z]` in metres.
 * @param {[number, number]} spec.to - Top-edge centre `[x, z]` in metres.
 * @param {number} spec.width - Flight width across the treads, metres.
 * @param {number} spec.baseY - Ground elevation at the foot of the flight, metres.
 * @param {number} spec.topY - Elevation at the top landing or podium, metres.
 * @param {number} [spec.footY=spec.baseY] - Bottom elevation of each solid tread block, metres.
 * @param {number} [spec.steps] - Explicit tread count; derived from `maxRiser` and `minSteps` when omitted.
 * @param {number} [spec.maxRiser=0.3] - Tallest riser allowed before adding another tread when `steps` is omitted, metres.
 * @param {number} [spec.minSteps=1] - Fewest treads when `steps` is omitted.
 * @param {boolean} [spec.topStep=true] - When `true` the top tread reaches `topY`; when `false` the landing itself is the top riser.
 * @param {'up'|'down'} [spec.order='up'] - Emit treads from foot to top (`'up'`) or top to foot (`'down'`).
 * @param {number} [spec.overlap=0.002] - Extra tread depth to prevent hairline seams between adjacent steps, metres.
 * @param {number[] | ((index: number, count: number) => number[])} spec.color - Linear `[r, g, b]` colour or per-step colour callback.
 * @param {number} [spec.shade=1] - Starting brightness multiplier when `color` is an array.
 * @param {number} [spec.shadeStep=0] - Per-step brightness delta added to `shade` for each emitted step.
 * @param {number} [spec.rot] - The boxes' rotation about the vertical, radians; inferred from `from -> to` when omitted.
 * @param {object | null} [spec.cheeks=null] - Optional flanking cheek walls `{ width?, lift?, color?, solid? }`.
 * @returns {{ steps: number, riser: number, tread: number, run: number, width: number, baseY: number, topY: number }}
 */
export function stoneStairFlight(
  builder,
  {
    from,
    to,
    width,
    baseY,
    topY,
    footY = baseY,
    steps,
    maxRiser = STONE_STAIR_DEFAULTS.maxRiser,
    minSteps = STONE_STAIR_DEFAULTS.minSteps,
    topStep = STONE_STAIR_DEFAULTS.topStep,
    order = STONE_STAIR_DEFAULTS.order,
    overlap = STONE_STAIR_DEFAULTS.overlap,
    color,
    shade = STONE_STAIR_DEFAULTS.shade,
    shadeStep = STONE_STAIR_DEFAULTS.shadeStep,
    rot,
    cheeks = null,
  },
) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const run = Math.hypot(dx, dz);
  const rise = topY - baseY;
  const count = steps ?? Math.max(minSteps, Math.ceil(rise / maxRiser) - (topStep ? 0 : 1));
  const risers = topStep ? count : count + 1;
  const riser = rise / risers;
  const tread = run / count;
  const sink = baseY - footY;
  const alongX = rot === undefined && dz === 0 && dx !== 0;
  const alongZ = rot === undefined && dx === 0 && dz !== 0;
  const yaw = rot !== undefined ? rot : alongX || alongZ ? 0 : Math.atan2(dx, dz);
  const ux = run > 0 ? dx / run : 0;
  const uz = run > 0 ? dz / run : 0;
  const useShade = typeof color !== 'function' && (shade !== 1 || shadeStep !== 0);

  for (let i = 0; i < count; i++) {
    const col = typeof color === 'function' ? color(i, count) : useShade ? dim(color, shade + i * shadeStep) : color;
    const dist = order === 'down' ? run - (i + 0.5) * tread : (i + 0.5) * tread;
    const cx = from[0] + ux * dist;
    const cz = from[1] + uz * dist;
    const h = order === 'down' ? topY - (topStep ? i : i + 1) * riser - footY : ((i + 1) * rise) / risers + sink;
    if (alongX) builder.box(cx, footY, cz, tread + overlap, h, width, col);
    else if (alongZ) builder.box(cx, footY, cz, width, h, tread + overlap, col);
    else builder.box(cx, footY, cz, width, h, tread + overlap, col, yaw);
  }

  if (cheeks) {
    const cheekWidth = cheeks.width ?? STONE_STAIR_DEFAULTS.cheekWidth;
    const cLift = cheeks.lift ?? STONE_STAIR_DEFAULTS.cheekLift;
    const cCol = cheeks.color ?? (typeof color === 'function' ? color(0, count) : color);
    const cheekHeight = rise + sink + cLift;
    const mx = (from[0] + to[0]) / 2;
    const mz = (from[1] + to[1]) / 2;
    // Perpendicular unit vector across the flight's width.
    const px = alongX ? 0 : alongZ ? 1 : -uz;
    const pz = alongX ? -1 : alongZ ? 0 : ux;
    const sideOff = width / 2 + cheekWidth / 2;
    for (const s of [-1, 1]) {
      const cx = mx + px * s * sideOff;
      const cz = mz + pz * s * sideOff;
      if (alongX) {
        builder.box(cx, footY, cz, run, cheekHeight, cheekWidth, cCol);
        cheeks.solid?.(cx, cz, run / 2, cheekWidth / 2, 0);
      } else if (alongZ) {
        builder.box(cx, footY, cz, cheekWidth, cheekHeight, run, cCol);
        cheeks.solid?.(cx, cz, cheekWidth / 2, run / 2, 0);
      } else {
        builder.box(cx, footY, cz, cheekWidth, cheekHeight, run, cCol, yaw);
        cheeks.solid?.(cx, cz, cheekWidth / 2, run / 2, yaw);
      }
    }
  }

  return { steps: count, riser, tread, run, width, baseY, topY };
}
