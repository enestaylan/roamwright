/**
 * Pure placing of the billows of a cloud bank: a heavy mass of cloud that stands over one place (an island's cap cloud, the
 * bank over a peak or a haunted shore), its underside near level and its body heaped highest over its middle. Worker-safe
 * and free of Three.js.
 *
 * ```js
 * const puffs = cloudBankPuffs({ x: 200, z: -900, radius: 300, count: 40 });
 * ```
 *
 * @level part
 * @need one heavy cloud that stands on a peak or an island
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

/** Default shape of a cloud bank, in metres and billows. */
export const CLOUD_BANK_DEFAULTS = {
  radius: 400,
  base: 150,
  depth: 120,
  count: 80,
  size: 140,
  inner: 0,
  seed: 1,
};

// The billows along the rim are smaller and lower than those over the middle: a bank thins and lifts towards its edge.
const RIM_SIZE = 0.55, // of the middle's size, at the rim
  SIZE_SPREAD = 0.35, // each billow up to this share bigger or smaller than its place gives
  BASE_RAGGED = 0.12; // of the depth: how far a billow's underside wanders from the level base

/**
 * Places the billows of a cloud bank over (x, z): each a sphere of cloud `[x, y, z, radius]`, its underside at or above
 * `base`, the mass heaped highest over the middle (a dome of `depth`) and thinning to smaller, lower billows at the rim.
 * Billows are listed from the highest down, so a bank seen from under it is drawn far side first.
 * @param {object} [options]
 * @param {number} [options.x=0] - The bank's middle, world X in metres.
 * @param {number} [options.z=0] - The bank's middle, world Z in metres.
 * @param {number} [options.radius=400] - How far the bank reaches from its middle, in metres.
 * @param {number} [options.base=150] - The height of its underside, in metres.
 * @param {number} [options.depth=120] - How high it heaps over its base at the middle, in metres.
 * @param {number} [options.count=80] - Billows in it.
 * @param {number} [options.size=140] - A middle billow's width, in metres.
 * @param {number} [options.inner=0] - The share of the radius within which no billow has its middle: over 0 the bank is a wreath
 *   round what stands there.
 * @param {number} [options.seed=1] - Seed of its shape.
 * @returns {Float32Array} `count` billows of four floats: x, y, z and radius.
 */
export function cloudBankPuffs({
  x = 0,
  z = 0,
  radius = CLOUD_BANK_DEFAULTS.radius,
  base = CLOUD_BANK_DEFAULTS.base,
  depth = CLOUD_BANK_DEFAULTS.depth,
  count = CLOUD_BANK_DEFAULTS.count,
  size = CLOUD_BANK_DEFAULTS.size,
  inner = CLOUD_BANK_DEFAULTS.inner,
  seed = CLOUD_BANK_DEFAULTS.seed,
} = {}) {
  const random = mulberry32(seed),
    puffs = [];
  for (let i = 0; i < count; i++) {
    const out = Math.sqrt(inner * inner + (1 - inner * inner) * random()), // evenly over the disc
      angle = random() * Math.PI * 2,
      dome = 1 - out * out, // the mass is heaped over the middle
      r = (size / 2) * (RIM_SIZE + (1 - RIM_SIZE) * dome) * (1 + (random() * 2 - 1) * SIZE_SPREAD),
      foot = base + depth * BASE_RAGGED * random(),
      // a billow's middle stands over its underside by its radius, and higher towards the dome's top
      y = foot + r + Math.max(0, depth * dome - 2 * r) * random();
    puffs.push([x + Math.cos(angle) * out * (radius - r * 0.5), y, z + Math.sin(angle) * out * (radius - r * 0.5), r]);
  }
  puffs.sort((a, b) => b[1] - a[1]);
  return Float32Array.from(puffs.flat());
}
