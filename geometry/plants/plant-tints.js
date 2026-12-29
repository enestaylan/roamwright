/**
 * The colours every plant of the kit is made of: bark or stone mottled from place to place, foliage darker underneath and inside, and
 * the drift of a stand's colour from grove to grove. A crown's leaves are cards (leaf-cards.js). Worker-safe.
 *
 * ```js
 * const { barkTint, crownTint } = createPlantTints({ vnoise: createNoise(3).vnoise, hash: createHash(3) });
 * const bark = barkTint(0x5a4634), // each takes a point and writes its colour
 *   leaves = crownTint(0x4d6a2c);
 * ```
 *
 * @level matter
 * @need the colours of bark and leaves, mottled as in life, for a tree of my own
 * @module
 */

import { clamp, lerp } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

/**
 * The plant kit's tints bound to a world's noise and hash.
 * @param {object} o
 * @param {Function} o.vnoise - Seeded value noise (`createNoise`), which drifts a stand's colour.
 * @param {Function} o.hash - A seeded integer hash (`createHash`), which mottles bark and leaves.
 * @returns {{barkTint: Function, crownTint: Function, standColourDrift: Function}}
 *   `barkTint(hex)` and `crownTint(hex)`: a tint `(x, y, z, out)` writing a linear [r, g, b] for a vertex of a shape, the
 *   colour sRGB hex; `standColourDrift(x, z, brightnessShare, out, chromaStrength = 1)`: the warm and cool drift of a stand at world point
 *   (x, z) in metres and a tree's brightness (0..1 to 0.82..1.16), written into `out` as an [r, g, b] multiplier.
 */
export function createPlantTints({ vnoise, hash: hash2 }) {
  const STAND_BROAD_SCALE = 256, // metres across hillside moisture and aspect shifts
    STAND_GROVE_SCALE = 64, // metres across individual grove patches
    TREE_BRIGHT_MIN = 0.82,
    TREE_BRIGHT_MAX = 1.16;

  // Bark or stone: a colour mottled a little from place to place.
  function barkTint(hex) {
    const c = C(hex);
    return (x, y, z, o) => {
      const k = 0.8 + 0.4 * hash2(Math.round(x * 9), Math.round(y * 5), 61);
      o[0] = c[0] * k;
      o[1] = c[1] * k;
      o[2] = c[2] * k;
    };
  }
  // Foliage: darker underneath and inside, lighter on top, mottled leaf by leaf.
  function crownTint(hex) {
    const c = C(hex);
    return (x, y, z, o) => {
      const l = Math.hypot(x, y, z) || 1,
        k = (0.48 + 0.66 * ((y / l) * 0.5 + 0.5)) * (0.86 + 0.28 * hash2(Math.round(x * 20), Math.round(z * 20), 62));
      o[0] = c[0] * k;
      o[1] = c[1] * k;
      o[2] = c[2] * k;
    };
  }

  // Writes natural stand-wide warm/cool green-gold drift (256 m and 64 m world-space noise) and per-tree brightness (0.82-1.16)
  // into `out` ([r, g, b]) without drawing from placement RNG streams, so seeded tree layouts never move.
  function standColourDrift(x, z, brightnessShare, out, chromaStrength = 1) {
    const broad = vnoise(x / STAND_BROAD_SCALE, z / STAND_BROAD_SCALE, 419) * 2 - 1,
      grove = vnoise(x / STAND_GROVE_SCALE, z / STAND_GROVE_SCALE, 421) * 2 - 1,
      warmShift = (0.62 * broad + 0.38 * grove) * chromaStrength,
      brightness = lerp(TREE_BRIGHT_MIN, TREE_BRIGHT_MAX, clamp(brightnessShare, 0, 1)) * (1 + 0.05 * grove);
    out[0] = brightness * (1 + 0.14 * warmShift);
    out[1] = brightness * (1 + 0.03 * warmShift);
    out[2] = brightness * (1 - 0.11 * warmShift);
    return out;
  }
  return { barkTint, crownTint, standColourDrift };
}
