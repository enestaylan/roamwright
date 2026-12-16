import { createNoise } from '../math/noise.js';
import { lerp, sstep } from '../math/scalar.js';

const rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255];

/**
 * Continue a square's authored relief into a seeded landscape. Heights are in metres and colours
 * are sRGB bytes. All samples use local coordinates, so moving a set does not move its ridges.
 * The edge and the whole inner square keep both original functions. This module needs no renderer.
 * @param {object} grid Square with centerX, centerZ, size, heightAt(x,z) and tint(x,z,height).
 * @param {object} [options] Landscape measurements and palette.
 * @param {number} [options.seed] Integer seed.
 * @param {number[]} [options.palette] Packed RGB colours for hollows, open ground and exposed crests.
 * @param {number} [options.relief] Local hill height.
 * @param {number} [options.range] Height of distant ranges.
 * @param {number} [options.scale] Typical hill spacing.
 * @param {number} [options.bearing] Angle of the valley axis from positive Z, in radians.
 * @param {number} [options.valley] Half-width of the valley bottom. Zero leaves the hills uncut.
 * @param {number} [options.dunes] Windblown crest height.
 * @param {number} [options.fracture] Depth of broken rock or ice.
 * @param {number} [options.blend] Width of the transition from the original ground.
 * @param {number} [options.setback] Extra clear ground before the transition starts.
 * @param {(x:number, z:number, height:number)=>number} [options.cover] Share of land at local coordinates, e.g. zero over water.
 * @returns {{heightAt:Function,tint:Function}} Samplers for a skirt, map or point on the surface.
 */
export function createFarTerrain(
  { centerX, centerZ, size, heightAt, tint },
  {
    seed = 1,
    palette = [0x526044, 0xaa995e, 0x857b70],
    relief = 70,
    range = 240,
    scale = 300,
    bearing = 0.4,
    valley = 0,
    dunes = 0,
    fracture = 0,
    blend = 155,
    setback = 0,
    cover,
  } = {},
) {
  const { fbm, vnoise, ridged } = createNoise(seed);
  const [low, open, summit] = palette.map(rgb);
  const sin = Math.sin(bearing),
    cos = Math.cos(bearing),
    edge = size / 2 + setback;
  // Round off the corners of the transition without changing any point on the shared boundary.
  function weight(x, z, base) {
    const d = Math.max(Math.abs(x), Math.abs(z)) - edge;
    if (d < 0.02) return 0;
    const shore = cover ? cover(x, z, base) : 1;
    if (d >= blend * 1.45) return shore;
    return shore * sstep(0, blend * (0.55 + 0.9 * vnoise(x / 98, z / 98, 37)), d);
  }
  function landHeight(x, z) {
    const base = heightAt(x, z),
      dx = x - centerX,
      dz = z - centerZ;
    const w = weight(dx, dz, base);
    if (!w) return base;
    const u = dx * cos - dz * sin,
      v = dx * sin + dz * cos;
    // Bend both the drainage and the beds. The long waves span many cells even at the coarsest LOD.
    const warp = fbm(u / scale, v / (scale * 1.6), 3, 41) - 0.5;
    const cross = u + scale * 0.72 * warp;
    const p = cross / scale,
      q = v / scale + 0.37 * warp;
    const hills = fbm(p * 1.25, q * 0.85, 4, 63);
    const ridge = ridged(p * 0.86, q * 0.67, 4, 11);
    const flank = valley ? sstep(valley * 0.45, valley * 1.9, Math.abs(cross)) : 1;
    const folds = relief * (flank * (0.18 + hills * 0.76 + ridge * ridge * 0.74) - (valley ? 0.08 : 0.54));
    const distance = Math.hypot(dx, dz);
    const far = sstep(edge + 210, edge + 1320, distance);
    const mountains = range * far * ridged(p * 0.51 + 0.17 * q, q * 0.44, 5, 109) ** 2;
    let small = 0;
    if (dunes) {
      const crest = cross / 84 + 0.8 * fbm(u / 141, v / 186, 3, 433);
      const phase = crest - Math.floor(crest);
      small += dunes * (sstep(0, 0.73, phase) * sstep(1, 0.73, phase) - 0.32) * (0.33 + hills);
    }
    if (fracture) {
      const split = ridged(cross / 42, v / 83, 3, 137);
      small += fracture * (split * split - 0.3) * (0.5 + ridge);
    }
    return base + w * (folds + mountains + small * (1 - far));
  }
  function landTint(x, z, h) {
    const dx = x - centerX,
      dz = z - centerZ;
    const base = heightAt(x, z);
    const w = weight(dx, dz, base);
    if (!w) return tint(x, z, base);
    const pocket = fbm((dx + dz * 0.36) / 142, (dz - dx * 0.36) / 97, 4, 213);
    const coverMix = sstep(0.31, 0.68, pocket + (h - base) / (5 * relief + 50));
    const grain = vnoise(dx / 29, dz / 29, 67) - 0.5;
    const rock = sstep(0.28, 1.02, (h - base) / (relief + 8) + 0.48 * grain);
    const tone = 0.9 + grain * 0.25 + 0.21 * pocket;
    const inside = w < 1 ? tint(x, z, base) : low;
    const color = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const biome = lerp(lerp(low[i], open[i], coverMix), summit[i], rock);
      color[i] = lerp(inside[i], biome * tone, w);
    }
    return color;
  }
  return { heightAt: landHeight, tint: landTint };
}
