/**
 * Suspended sediment in the open sea off a river's mouth.
 *
 * ```js
 * setSeaPlume(sea, { mouth: { x: 0, z: 0 }, direction: [1, 0], length: 900, halfWidths: [40, 260], color: [0.2, 0.16, 0.1] });
 * ```
 *
 * @level matter
 * @need brown water where a river runs into the sea
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * Let one outflow run into the sea. The water works out the silt from the place alone, so every mesh drawn in this material
 * (a sheet, its tiles, the water raised round a hull) carries the same at the same place. Water more than a couple of metres
 * over the sea's level, as a lake's in the same material, has none.
 * @param {import('three').ShaderMaterial} material - The open sea from `landWater`.
 * @param {{mouth: {x: number, z: number}, direction: number[], length: number, halfWidths: number[], color: number[], strength?: number}} plume
 * The mouth in world metres, the direction out to sea, and sizes in metres: the two half-widths are measured at the mouth and at the
 * seaward end. The colour is linear RGB. Strength ranges from zero to one.
 */
export function setSeaPlume(material, { mouth, direction, length, halfWidths, color, strength = 1 }) {
  const [dx, dz] = direction,
    heading = Math.hypot(dx, dz),
    [near, far] = halfWidths,
    { uPlumeColor, uPlumeAt, uPlumeSize } = material.uniforms;
  if (!(heading > 0 && length > 0 && near > 0 && far > 0)) return;
  uPlumeColor.value.setRGB(...color);
  uPlumeAt.value.set(mouth.x, mouth.z, dx / heading, dz / heading);
  uPlumeSize.value.set(length, near, far, clamp(strength, 0, 1));
}

/** Declarations of the outflow for the sea's fragment shader, which must have its own `vW` and `uLevel`. */
export const SEA_PLUME_PARS = /* glsl */ `
      uniform vec3 uPlumeColor; uniform vec4 uPlumeAt, uPlumeSize; // mouth and heading; length, half-widths at both ends, strength
      // how far down the outflow this water lies, how far to its side (1 at its own width), and how much silt it can carry there
      vec3 seaPlume() {
        if (uPlumeSize.w <= 0.0 || vW.y > uLevel + 2.0) return vec3(0.0);
        vec2 from = vW.xz - uPlumeAt.xy;
        float along = dot(from, uPlumeAt.zw), reach = along / uPlumeSize.x;
        float side = (from.y * uPlumeAt.z - from.x * uPlumeAt.w) / mix(uPlumeSize.y, uPlumeSize.z, clamp(reach, 0.0, 1.0));
        // room on both flanks for the shear to pull clear water in and suspended silt out
        return vec3(reach, side, uPlumeSize.w * smoothstep(-uPlumeSize.y, 0.0, along) * (1.0 - smoothstep(0.47, 1.0, reach))
                               * (1.0 - smoothstep(1.07, 1.44, abs(side))));
      }`;
