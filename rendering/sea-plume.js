/** Suspended sediment in an open sea sheet. @module */
import { FAR } from '../geometry/stream.js';
import { clamp, lerp, sstep } from '../math/scalar.js';

/**
 * Bake one outflow into a full sea sheet before its first upload. The mouth is in the sheet's XZ
 * coordinates. The direction points out to sea, and sizes are in metres. The colour is linear RGB.
 * The water material may also serve other sheets. Only vertices on this sheet carry sediment.
 * @param {import('three').BufferGeometry} geometry - A full sheet with bank weights from `sheetDepths`.
 * @param {import('three').ShaderMaterial} material - The open sea from `landWater`.
 * @param {{mouth: {x: number, z: number}, direction: number[], length: number, halfWidths: number[], color: number[], strength?: number}} plume
 * The two half-widths are measured at the mouth and at the seaward end. Strength ranges from zero to one.
 */
export function bakeSeaPlume(geometry, material, { mouth, direction, length, halfWidths, color, strength = 1 }) {
  const [dx, dz] = direction,
    heading = Math.hypot(dx, dz),
    [near, far] = halfWidths;
  if (!(heading > 0 && length > 0 && near > 0 && far > 0)) return;
  const ux = dx / heading,
    uz = dz / heading,
    density = clamp(strength, 0, 1),
    { position, aBank } = geometry.attributes;
  material.uniforms.uPlumeColor.value.setRGB(...color);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) - mouth.x,
      z = position.getZ(i) - mouth.z,
      along = x * ux + z * uz,
      reach = along / length,
      width = lerp(near, far, clamp(reach, 0, 1)),
      side = (z * ux - x * uz) / width;
    // Leave room on both flanks for the shear to pull clear water in and suspended silt out.
    const load = density * sstep(-near, 0, along) * (1 - sstep(0.47, 1, reach)) * (1 - sstep(1.07, 1.44, Math.abs(side)));
    aBank.setY(i, 1 + load);
    // On a full sea sheet these two stream coordinates are unused. Carry them through the fringe
    // as well, so triangles crossing into clear water interpolate the same downstream flow.
    aBank.setZ(i, density ? reach : FAR);
    aBank.setW(i, density ? side : FAR);
  }
}
