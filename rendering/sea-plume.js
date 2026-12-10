/** Suspended sediment in an open sea sheet. @module */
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
    widest = Math.max(near, far) * 1.2,
    density = clamp(strength, 0, 1),
    { position, aBank } = geometry.attributes;
  material.uniforms.uPlumeColor.value.setRGB(...color);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) - mouth.x,
      z = position.getZ(i) - mouth.z,
      along = x * ux + z * uz,
      across = z * ux - x * uz;
    let weight = 0;
    if (along > -near && along < length && Math.abs(across) < widest) {
      const t = clamp(along / length, 0, 1),
        width = lerp(near, far, t),
        bend = width * t * (0.12 * Math.sin(t * 9) + 0.07 * Math.sin(t * 17)),
        side = Math.abs(across - bend) / width;
      weight = sstep(-near, 0, along) * (1 - sstep(0.18, 1, t)) * (1 - sstep(0.05, 1, side));
    }
    // A full sheet has coverage one. Its excess carries the concentration without another vertex buffer.
    aBank.setY(i, 1 + weight * density);
  }
}
