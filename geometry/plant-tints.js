// The colours and crown lumps every plant of the kit is made of: bark or stone mottled from place to place, an irregular crown
// lump, foliage darker underneath and inside, and the drift of a stand's colour from grove to grove. Worker-safe.
import * as THREE from 'three';
import { clamp, lerp } from '../math/scalar.js';
import { C } from './primitives.js';

/**
 * The plant kit's tints bound to a world's noise and hash.
 * @param {object} o
 * @param {Function} o.fbm - Seeded fractal noise (`createNoise`), which shapes a crown lump.
 * @param {Function} o.vnoise - Seeded value noise (`createNoise`), which drifts a stand's colour.
 * @param {Function} o.hash - A seeded integer hash (`createHash`), which mottles bark and leaves.
 * @returns {{barkTint: Function, crownBlob: Function, crownTint: Function, standColourDrift: Function}}
 *   `barkTint(hex)` and `crownTint(hex)`: a tint `(x, y, z, out)` writing a linear [r, g, b] for a vertex of a shape, the
 *   colour sRGB hex; `crownBlob(seed, detail = 1)`: a displaced icosahedron of radius about 0.5 m with smooth normals;
 *   `standColourDrift(x, z, brightnessShare, out, chromaStrength = 1)`: the warm and cool drift of a stand at world point
 *   (x, z) in metres and a tree's brightness (0..1 to 0.82..1.16), written into `out` as an [r, g, b] multiplier.
 */
export function createPlantTints({ fbm, vnoise, hash: hash2 }) {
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
  // An irregular crown lump: a displaced sphere with smooth normals.
  function crownBlob(seed, detail = 1) {
    const g = new THREE.IcosahedronGeometry(0.5, detail),
      a = g.attributes.position.array,
      nn = g.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) {
      const l = Math.hypot(a[i], a[i + 1], a[i + 2]),
        dx = a[i] / l,
        dy = a[i + 1] / l,
        dz = a[i + 2] / l,
        r = 0.5 * (0.7 + 0.6 * fbm(dx * 1.8 + seed * 3.1, dz * 1.8 + dy * 1.4 + seed, 2, 210));
      a[i] = dx * r;
      a[i + 1] = dy * r;
      a[i + 2] = dz * r;
      nn[i] = dx;
      nn[i + 1] = dy;
      nn[i + 2] = dz;
    }
    return g;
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
  return { barkTint, crownBlob, crownTint, standColourDrift };
}
