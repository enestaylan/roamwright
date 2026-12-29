/**
 * A town's lamps as a map of texels square to the world: each lamp's pool of light falling off with the square of the distance to its
 * reach, added together and held to 1, as bytes. Worker-safe.
 *
 * ```js
 * const { data, width, height } = lampTexels([0, 0, 18, 4], { reach: 9 }); // the lamps' x and z, one after another
 * ```
 *
 * @level part
 * @need pools of light on the ground under a town's lamps, without a light for each
 * @module
 */

/**
 * The lamp map of a town's lamps.
 * @param {ArrayLike<number>} lamps - The lamps' places, `x, z` after each other, in metres.
 * @param {object} [o]
 * @param {number} [o.texel] - Metres to a texel (1.5).
 * @param {number} [o.reach] - Metres a lamp's light reaches (8).
 * @param {number} [o.strength] - The map's value at a lamp, 0 to 1 (1).
 * @param {ArrayLike<number>} [o.reaches] - Metres the light of each reaches, where they differ.
 * @param {ArrayLike<number>} [o.heights] - How high each lamp hangs, metres: a texel then has four bytes, the light and after it the height it
 * comes from, that nothing over the lamps is lit.
 * @returns {{ data: Uint8Array, width: number, height: number, rect: number[], rise?: number[] }} The map's texels (one byte each, or four, row
 * by row from its least x and z), its size in texels, its frame `[x0, z0, 1 / width, 1 / depth]` in metres, and with `heights` what a height's
 * byte stands for, as a share of 1: `[lowest, metres from there to the highest]`.
 */
export function lampTexels(lamps, { texel = 1.5, reach = 8, strength = 1, heights, reaches } = {}) {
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
  const most = reaches ? Math.max(...reaches) : reach;
  x0 -= most;
  z0 -= most;
  const width = Math.ceil((x1 + most - x0) / texel),
    height = Math.ceil((z1 + most - z0) / texel),
    light = new Float32Array(width * height),
    from = heights && new Float32Array(width * height);
  for (let k = 0; k < lamps.length; k += 2) {
    const ci = (lamps[k] - x0) / texel,
      cj = (lamps[k + 1] - z0) / texel,
      r = (reaches ? reaches[k / 2] : reach) / texel;
    for (let j = Math.max(0, Math.floor(cj - r)); j <= Math.min(height - 1, cj + r); j++)
      for (let i = Math.max(0, Math.floor(ci - r)); i <= Math.min(width - 1, ci + r); i++) {
        const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / r;
        if (d >= 1) continue;
        light[j * width + i] += (1 - d) * (1 - d);
        if (from) from[j * width + i] += (1 - d) * (1 - d) * heights[k / 2];
      }
  }
  const bytes = from ? 4 : 1,
    data = new Uint8Array(width * height * bytes),
    rect = [x0, z0, 1 / (width * texel), 1 / (height * texel)];
  for (let i = 0; i < light.length; i++) data[i * bytes] = Math.round(255 * strength * Math.min(1, light[i]));
  if (!from) return { data, width, height, rect };
  const lowest = Math.min(...heights),
    span = Math.max(...heights) - lowest || 1;
  for (let i = 0; i < light.length; i++) if (light[i]) data[i * 4 + 1] = Math.round((255 * (from[i] / light[i] - lowest)) / span);
  return { data, width, height, rect, rise: [lowest, span] };
}

/**
 * A light that lies on the ground of a town by night.
 * @typedef {object} Glow
 * @property {number} x Where it stands, metres; `z` with it.
 * @property {number} z
 * @property {number} [channel] Which of the map's four bytes it is added to: lights of one colour share one (0).
 * @property {number} [strength] How bright the ground is right under or before it, 0 to 1 (1).
 * @property {number} [reach] Metres to where its light is lost (27).
 * @property {number} [height] A lamp's height over the ground, metres: the higher, the broader and softer its pool (7).
 * @property {number[]} [to] A window's other end, `[x, z]`: it lights the ground along the whole of it.
 * @property {number[]} [out] The way a window looks, `[x, z]` of length one: nothing behind it is lit.
 */

const WINDOW_FALL = 1.9; // metres before a window at which its light has fallen to half
const BEHIND = 0.25; // metres behind a window's glass that still catch its light, for the map's texels are coarse
const ROWS = 64; // sum a band at a time, so a long road never needs a second full map of floats

// How bright a place before a window is: brightest at the glass and less with the square of the way, dim to one side.
function windowLight({ x, z, to, out, reach }, px, pz) {
  const [ex, ez] = [to[0] - x, to[1] - z],
    long = ex * ex + ez * ez || 1e-6,
    before = (px - x) * out[0] + (pz - z) * out[1];
  if (before < -BEHIND) return 0;
  const t = Math.max(0, Math.min(1, ((px - x) * ex + (pz - z) * ez) / long)),
    away = Math.hypot(px - x - ex * t, pz - z - ez * t);
  if (away >= reach) return 0;
  const facing = away < 0.5 ? 1 : Math.max(0, before) / away,
    end = 1 - away / reach;
  return (facing * Math.min(1, end * 2)) / (1 + (away / WINDOW_FALL) ** 2);
}

// How bright a place under a lamp is: a pool as wide as the lamp is high, a quarter as bright at its rim, dim
// between it and the next.
function lampLight({ x, z, height, reach }, px, pz) {
  const away = Math.hypot(px - x, pz - z);
  return away < reach ? Math.min(1, (1 - away / reach) * 3) / (1 + (away / height) ** 2) ** 2 : 0;
}

/**
 * The light of a town's lamps, windows and signs on its ground, as a map of four kinds of light, one to a byte.
 *
 * @param {readonly Glow[]} glows What shines, at least one.
 * @param {object} [o]
 * @param {number} [o.texel] - Metres to a texel (0.75).
 * @param {boolean} [o.compact=false] Store one byte per texel if all light is in channel zero.
 * @returns {{ data: Uint8Array, width: number, height: number, rect: number[] }} As {@link lampTexels} gives it, four bytes per texel unless compacted.
 */
export function glowTexels(glows, { texel = 0.75, compact = false } = {}) {
  const whole = glows.map(glow => ({ channel: 0, strength: 1, reach: 27, height: 7, ...glow })),
    span = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, z, to = [x, z], reach } of whole) {
    span[0] = Math.min(span[0], x - reach, to[0] - reach);
    span[1] = Math.min(span[1], z - reach, to[1] - reach);
    span[2] = Math.max(span[2], x + reach, to[0] + reach);
    span[3] = Math.max(span[3], z + reach, to[1] + reach);
  }
  const [x0, z0, x1, z1] = span,
    width = Math.ceil((x1 - x0) / texel),
    height = Math.ceil((z1 - z0) / texel),
    channels = compact && whole.every(glow => glow.channel === 0) ? 1 : 4,
    stride = width * channels,
    data = new Uint8Array(stride * height),
    light = new Float32Array(stride * Math.min(ROWS, height)),
    cell = (metres, from) => Math.floor((metres - from) / texel);
  for (const glow of whole) {
    const { x, z, to, reach } = glow,
      [tx, tz] = to ?? [x, z];
    glow.left = Math.max(0, cell(Math.min(x, tx) - reach, x0));
    glow.right = Math.min(width - 1, cell(Math.max(x, tx) + reach, x0));
    glow.first = Math.max(0, cell(Math.min(z, tz) - reach, z0));
    glow.last = Math.min(height - 1, cell(Math.max(z, tz) + reach, z0));
  }
  for (let start = 0; start < height; start += ROWS) {
    const end = Math.min(start + ROWS, height);
    light.fill(0);
    for (const glow of whole) {
      if (glow.last < start || glow.first >= end) continue;
      const lightAt = glow.to ? windowLight : lampLight;
      for (let j = Math.max(start, glow.first); j < end && j <= glow.last; j++)
        for (let i = glow.left; i <= glow.right; i++)
          light[(j - start) * stride + i * channels + glow.channel] +=
            glow.strength * lightAt(glow, x0 + (i + 0.5) * texel, z0 + (j + 0.5) * texel);
    }
    for (let i = 0; i < (end - start) * stride; i++) data[start * stride + i] = Math.round(255 * Math.min(1, light[i]));
  }
  return { data, width, height, rect: [x0, z0, 1 / (width * texel), 1 / (height * texel)] };
}
