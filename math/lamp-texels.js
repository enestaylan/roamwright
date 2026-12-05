// A town's lamps as a map of texels square to the world: each lamp's pool of light falling off with the square of the distance to
// its reach, added together and held to 1, as bytes. Worker-safe.

/**
 * The lamp map of a town's lamps.
 * @param {ArrayLike<number>} lamps - The lamps' places, `x, z` after each other, in metres.
 * @param {object} [o]
 * @param {number} [o.texel] - Metres to a texel (1.5).
 * @param {number} [o.reach] - Metres a lamp's light reaches (8).
 * @param {number} [o.strength] - The map's value at a lamp, 0 to 1 (1).
 * @returns {{ data: Uint8Array, width: number, height: number, rect: number[] }} The map's texels (one byte each, row by row from
 * its least x and z), its size in texels, and its frame `[x0, z0, 1 / width, 1 / depth]` in metres.
 */
export function lampTexels(lamps, { texel = 1.5, reach = 8, strength = 1 } = {}) {
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (let i = 0; i < lamps.length; i += 2) {
    x0 = Math.min(x0, lamps[i]);
    x1 = Math.max(x1, lamps[i]);
    z0 = Math.min(z0, lamps[i + 1]);
    z1 = Math.max(z1, lamps[i + 1]);
  }
  x0 -= reach;
  z0 -= reach;
  const w = Math.ceil((x1 + reach - x0) / texel),
    h = Math.ceil((z1 + reach - z0) / texel),
    light = new Float32Array(w * h),
    r = reach / texel;
  for (let k = 0; k < lamps.length; k += 2) {
    const ci = (lamps[k] - x0) / texel,
      cj = (lamps[k + 1] - z0) / texel;
    for (let j = Math.max(0, Math.floor(cj - r)); j <= Math.min(h - 1, cj + r); j++)
      for (let i = Math.max(0, Math.floor(ci - r)); i <= Math.min(w - 1, ci + r); i++) {
        const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / r;
        if (d < 1) light[j * w + i] += (1 - d) * (1 - d);
      }
  }
  const data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = Math.round(255 * strength * Math.min(1, light[i]));
  return { data, width: w, height: h, rect: [x0, z0, 1 / (w * texel), 1 / (h * texel)] };
}
