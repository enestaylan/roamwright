/**
 * The two tiles a sky's clouds are cut from, worked out in code: a flat field of cover and a block of billows for volumetric clouds.
 *
 * ```js
 * const { field } = createCloudTextures({ seed: 42 });
 * const cover = [0, 0, 0, 0];
 * field()(0.25, 0.5, cover); // at a quarter across and half way down the tile
 * ```
 *
 * @level matter
 * @need the noise my sky's clouds are made of
 * @module
 */

import { clamp } from '../numbers/scalar.js';
import { createNoise } from '../numbers/noise.js';
import { createHash, mulberry32 } from '../numbers/random.js';

/**
 * Makers of the cloud tiles, all of them seamless in every direction.
 *
 * @param {object} [options]
 * @param {number} [options.seed=0] Seed of the flat field.
 * @param {object} [options.noise=createNoise(seed)] The noise it is made of (`createNoise`).
 * @param {Function} [options.hash2=createHash(seed)] The hash that places its cells (`createHash`).
 * @param {number} [options.volumeSeed=seed] Seed of the block, so that it can change while the field stays.
 * @returns {object} `field` fills the flat tile and `volume` the block, for a texture maker; `coverage(u, v)` gives how much cloud the
 *   field holds at one place, for what has to know it off the screen. The fills are slow to work out (every texel sums several
 *   octaves), so make them in a worker or behind a loading screen.
 */
export function createCloudTextures({ seed = 0, noise = createNoise(seed), hash2 = createHash(seed), volumeSeed = seed } = {}) {
  const { tfbm, tnoise } = noise;
  // A sheet of round domes, one over each of `per` x `per` jittered cells (it tiles): 1 at a dome's middle, 0 where it meets
  // its neighbours in a crease.
  function domes(u, v, per, seed) {
    const gx = u * per,
      gz = v * per,
      ix = Math.floor(gx),
      iz = Math.floor(gz);
    let near = 9;
    for (let offsetZ = -1; offsetZ <= 1; offsetZ++)
      for (let offsetX = -1; offsetX <= 1; offsetX++) {
        const cx = ix + offsetX,
          cz = iz + offsetZ,
          wx = ((cx % per) + per) % per,
          wz = ((cz % per) + per) % per,
          distanceSquared = (cx + 0.15 + 0.7 * hash2(wx, wz, seed) - gx) ** 2 + (cz + 0.15 + 0.7 * hash2(wx, wz, seed + 1) - gz) ** 2;
        if (distanceSquared < near) near = distanceSquared;
      }
    return Math.max(0, 1 - near * 2.2);
  }
  // Rounded lumps with creases between them, as a cloud's top is made of: domes at three sizes, from `per` to a sheet.
  function lumps(u, v, per, seed) {
    let s = 0,
      amplitude = 0.5,
      n = 0;
    for (let i = 0; i < 3; i++) {
      s += amplitude * domes(u, v, per, seed + i * 13);
      n += amplitude;
      amplitude *= 0.5;
      per *= 2;
    }
    return s / n;
  }
  // Streaks four times as long as they are wide, at three scales.
  function wisps(u, v) {
    let s = 0,
      amplitude = 0.5,
      n = 0;
    for (let i = 0, per = 3; i < 3; i++, per *= 2, amplitude *= 0.5) {
      s += amplitude * tnoise(u * per, v * per * 4, per, 1259 + i * 13, per * 4);
      n += amplitude;
    }
    return s / n;
  }
  // How much cloud stands at (u, v) of the sheet, 0 to 1, spread as the sky's threshold expects: half the sheet over 0.49, a
  // tenth over 0.63. Everything is bent by one slow noise (bendU, bendV), so no two masses run alike.
  function cloudAmount(u, v, bendU, bendV) {
    const bu = u + bendU * 0.08,
      bv = v + bendV * 0.08;
    return clamp(0.485 + (tfbm(bu, bv, 5, 3, 1223) - 0.5) * 0.63 + (lumps(bu, bv, 11, 1237) - 0.68) * 0.42, 0, 1);
  }
  const cloudBend = (u, v, seed) => tfbm(u, v, 4, 3, seed) - 0.5;
  const cloudField = () => (u, v, o) => {
    const bendU = cloudBend(u, v, 1201),
      bendV = cloudBend(u, v, 1213),
      field = 255 * cloudAmount(u, v, bendU, bendV),
      whole = Math.round(field);
    o[0] = whole;
    o[3] = (field - whole + 0.5) * 255;
    o[1] = 255 * lumps(u + bendV * 0.02, v - bendU * 0.02, 40, 1249);
    o[2] = 255 * clamp(wisps(u + bendU * 0.03, v + bendV * 0.03) * 1.5 - 0.25, 0, 1);
  };
  // The clouds' billows (the cloud dome): a block of round lumps with creases between them, in three dimensions, which
  // repeats every way. A cloud's smooth body, cut from the field, is eaten back in the creases and left standing in the lumps,
  // so its sides and top swell like a cauliflower's. R, G, B: lumps a quarter, an eighth and a sixteenth of the block across;
  // A: broad ones, half the block.
  const CLOUD_VOLUME_LUMPS = [4, 8, 16, 2];
  // Round lumps, one in each of `per` x `per` x `per` jittered cells: 1 at a lump's middle, 0 where it meets its neighbours.
  function lumpBlock(per, seed) {
    const R = mulberry32(seed),
      middles = new Float32Array(per * per * per * 3).map(() => 0.12 + 0.76 * R()),
      wrap = i => ((i % per) + per) % per;
    return (u, v, w) => {
      const x = u * per,
        y = v * per,
        z = w * per,
        ix = Math.floor(x),
        iy = Math.floor(y),
        iz = Math.floor(z);
      let near = 9;
      for (let offsetZ = -1; offsetZ <= 1; offsetZ++)
        for (let offsetY = -1; offsetY <= 1; offsetY++)
          for (let offsetX = -1; offsetX <= 1; offsetX++) {
            const k = ((wrap(iz + offsetZ) * per + wrap(iy + offsetY)) * per + wrap(ix + offsetX)) * 3,
              distanceSquared =
                (ix + offsetX + middles[k] - x) ** 2 + (iy + offsetY + middles[k + 1] - y) ** 2 + (iz + offsetZ + middles[k + 2] - z) ** 2;
            if (distanceSquared < near) near = distanceSquared;
          }
      return Math.max(0, 1 - near * 1.7);
    };
  }
  function cloudVolume() {
    const blocks = CLOUD_VOLUME_LUMPS.map((per, i) => lumpBlock(per, volumeSeed + i * 7));
    return (u, v, o, w) => {
      for (let i = 0; i < 4; i++) o[i] = 255 * blocks[i](u, v, w);
    };
  }
  return {
    field: cloudField,
    volume: cloudVolume,
    coverage: (u, v) => cloudAmount(u, v, cloudBend(u, v, 1201), cloudBend(u, v, 1213)),
  };
}

/**
 * The two tiles as fills by name, as `createTextureFills` (rendering/gpu/texture-fills.js) and a worker's `fillPixels` take them.
 *
 * @param {object} [options] As {@link createCloudTextures} takes them.
 * @returns {{ 'cloud field': object, 'cloud volume': object }} Each with its `size` in texels, a block's `depth`, what `make`s it, and its
 *   `cost` beside an ordinary job's.
 */
export function cloudTextureFills(options) {
  const { field, volume } = createCloudTextures(options);
  return { 'cloud field': { size: 512, make: field, cost: 12 }, 'cloud volume': { size: 64, depth: 64, make: volume, cost: 8 } };
}
