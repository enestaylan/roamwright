/**
 * Build continuous planked wooden floors and decks that conform to sagged, cambered, or uneven height functions without radial gaps.
 *
 * @level part
 * @need a floor or a deck of planks that follows the ground under it
 * @module
 */
import { sineHashOfThree } from '../../math/numbers/random.js';

/**
 * Lay parallel tongue-and-groove floorboards across a rectangular footprint, subdividing each board along its run so
 * sagged bowls, settled rooms, or cambered decks stay watertight with bevelled dark seams and staggered butt joints.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{xMin: number, xMax: number, zMin: number, zMax: number}} bounds - Floor rectangle in builder space (metres).
 * @param {(x: number, z: number) => number} heightAt - Floor top height at `(x, z)` in metres.
 * @param {{
 *   plankWidth?: number,
 *   lengthStep?: number,
 *   seamWidth?: number,
 *   seamDrop?: number,
 *   buttStride?: number,
 *   alongZ?: boolean,
 *   seed?: number,
 *   toneVariation?: number,
 *   color: ArrayLike<number>
 * }} options - Plank dimensions, seam bevel depth, butt-joint spacing, orientation, and base linear RGB colour.
 * @example
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildPlankedFloor } from 'roamwright/geometry/towns/planked-floor.js';
 *
 * const wood = new GeometryBuilder();
 * buildPlankedFloor(wood, { xMin: -4, xMax: 4, zMin: -4, zMax: 4 }, (x, z) => -0.2 * Math.exp(-(x * x + z * z) * 0.1), {
 *   color: [0.35, 0.26, 0.18],
 * });
 * ```
 */
export function buildPlankedFloor(builder, bounds, heightAt, options) {
  const alongZ = options.alongZ !== false,
    acrossMin = alongZ ? bounds.xMin : bounds.zMin,
    acrossMax = alongZ ? bounds.xMax : bounds.zMax,
    runMin = alongZ ? bounds.zMin : bounds.xMin,
    runMax = alongZ ? bounds.zMax : bounds.xMax,
    plankPitch = Math.max(0.08, options.plankWidth ?? 0.26),
    lengthStep = Math.max(0.12, options.lengthStep ?? 0.48),
    seamHalf = Math.min(plankPitch * 0.2, (options.seamWidth ?? 0.014) * 0.5),
    seamDrop = Math.max(0.002, options.seamDrop ?? 0.012),
    buttStride = Math.max(1.2, options.buttStride ?? 3.1),
    seed = options.seed ?? 17,
    toneVariation = options.toneVariation ?? 0.16,
    baseColor = options.color;

  const plankCount = Math.max(1, Math.round((acrossMax - acrossMin) / plankPitch)),
    stepAcross = (acrossMax - acrossMin) / plankCount,
    runCount = Math.max(1, Math.ceil((runMax - runMin) / lengthStep)),
    stepRun = (runMax - runMin) / runCount;

  const evalPoint = (across, run, drop, out) => {
    const x = alongZ ? across : run,
      z = alongZ ? run : across;
    out[0] = x;
    out[1] = heightAt(x, z) - drop;
    out[2] = z;
  };

  const evalNormal = (across, run, out) => {
    const eps = 0.12,
      x = alongZ ? across : run,
      z = alongZ ? run : across,
      hx0 = heightAt(x - eps, z),
      hx1 = heightAt(x + eps, z),
      hz0 = heightAt(x, z - eps),
      hz1 = heightAt(x, z + eps),
      nx = -(hx1 - hx0) / (2 * eps),
      ny = 1,
      nz = -(hz1 - hz0) / (2 * eps),
      len = Math.hypot(nx, ny, nz) || 1;
    out[0] = nx / len;
    out[1] = ny / len;
    out[2] = nz / len;
  };

  const p00 = [0, 0, 0],
    p10 = [0, 0, 0],
    p11 = [0, 0, 0],
    p01 = [0, 0, 0],
    n00 = [0, 1, 0],
    n10 = [0, 1, 0],
    n11 = [0, 1, 0],
    n01 = [0, 1, 0];

  const emitQuad = (u0, u1, v0, v1, drop0, drop1, color) => {
    evalPoint(u0, v0, drop0, p00);
    evalPoint(u1, v0, drop1, p10);
    evalPoint(u1, v1, drop1, p11);
    evalPoint(u0, v1, drop0, p01);
    evalNormal(u0, v0, n00);
    evalNormal(u1, v0, n10);
    evalNormal(u1, v1, n11);
    evalNormal(u0, v1, n01);

    if (alongZ) {
      // u = X (+X right), v = Z (+Z forward): (p00 -> p01 -> p11) has (+Z) x (+X) = +Y upward normal.
      builder.raw(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], color[0], color[1], color[2]);
      builder.raw(p01[0], p01[1], p01[2], n01[0], n01[1], n01[2], color[0], color[1], color[2]);
      builder.raw(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], color[0], color[1], color[2]);

      builder.raw(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], color[0], color[1], color[2]);
      builder.raw(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], color[0], color[1], color[2]);
      builder.raw(p10[0], p10[1], p10[2], n10[0], n10[1], n10[2], color[0], color[1], color[2]);
    } else {
      // u = Z (+Z), v = X (+X): (p00 -> p10 -> p11) has (+Z) x (+X) = +Y upward normal.
      builder.raw(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], color[0], color[1], color[2]);
      builder.raw(p10[0], p10[1], p10[2], n10[0], n10[1], n10[2], color[0], color[1], color[2]);
      builder.raw(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], color[0], color[1], color[2]);

      builder.raw(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], color[0], color[1], color[2]);
      builder.raw(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], color[0], color[1], color[2]);
      builder.raw(p01[0], p01[1], p01[2], n01[0], n01[1], n01[2], color[0], color[1], color[2]);
    }
  };

  const seamColor = [baseColor[0] * 0.36, baseColor[1] * 0.34, baseColor[2] * 0.32];

  for (let plank = 0; plank < plankCount; plank++) {
    const uLeft = acrossMin + plank * stepAcross,
      uRight = uLeft + stepAcross,
      uInnerLeft = uLeft + seamHalf,
      uInnerRight = uRight - seamHalf,
      buttPhase = sineHashOfThree(plank, 11, seed) * buttStride;

    for (let s = 0; s < runCount; s++) {
      const v0 = runMin + s * stepRun,
        v1 = v0 + stepRun,
        boardIndex = Math.floor((v0 - runMin + buttPhase) / buttStride),
        nextBoardIndex = Math.floor((v1 - runMin + buttPhase) / buttStride),
        shade = 1 + (sineHashOfThree(plank, boardIndex, seed) - 0.5) * 2 * toneVariation,
        buttDarken = boardIndex !== nextBoardIndex ? 0.84 : 1,
        plankColor = [baseColor[0] * shade * buttDarken, baseColor[1] * shade * buttDarken, baseColor[2] * shade * buttDarken];

      // Left bevel into tongue-and-groove seam, main plank crown, and right bevel closing tightly against the neighbour.
      emitQuad(uLeft, uInnerLeft, v0, v1, seamDrop, 0, seamColor);
      emitQuad(uInnerLeft, uInnerRight, v0, v1, 0, 0, plankColor);
      emitQuad(uInnerRight, uRight, v0, v1, 0, seamDrop, seamColor);
    }
  }
}
