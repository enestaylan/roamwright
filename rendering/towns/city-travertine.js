/**
 * Sawn travertine in the surface shader of a town: slabs of one shade with beds that run through each and break at its joint, and long mottled ones
 * honeycombed in patches.
 *
 * @level matter
 * @module
 */
import { SURFACE } from '../../geometry/builder/city-surface.js';

/** The travertine branch of `cityColour`, for `SURFACE.travertine` and `SURFACE.mottledTravertine`. */
export const cityTravertine = /* glsl */ `
    // The beds run the length of each slab. A fresh cut breaks them at the joint.
    bool mottled = kind == ${SURFACE.mottledTravertine};
    float high = mottled || level ? 0.6 : 0.4, row = floor(q.y / high);
    float wide = mottled ? 1.36 : level ? 1.2 : 0.66 + 0.16 * cityHash(vec2(row, seed));
    vec2 size = vec2(wide, high), c = q / size;
    c.x += mottled ? cityHash(vec2(row, seed)) : 0.5 * mod(row, 2.0);
    float joint = cityJoints(fract(c), size, mottled ? 0.004 : 0.0025, pixel), h = cityHash(floor(c) + seed);
    vec2 cut = mottled ? vec2(0.11, 1.9) : vec2(0.31, 3.7);
    float beds = afar < 1.0 ? mix(texture2D(uDetail, q * cut + h * vec2(7.0, 3.0)).r, 0.5, afar) : 0.5;
    float pits = grey < 1.0 ? smoothstep(0.74, 0.86, texture2D(uDetail, vec2(q.x * 2.3 + h * 5.0, q.y * 11.0)).g * 0.75 + 0.35 * (beds - 0.2)) * (1.0 - grey) : 0.0;
    if (mottled) {
      // In loose beds the stone is honeycombed in patches. Reuse the grains already sampled for the face.
      float loose = smoothstep(0.46, 0.72, 0.48 * beds + 0.34 * mid.r + 0.18 * fract(h * 5.0));
      float pores = loose * smoothstep(0.53, 0.79, fine.g * 0.7 + mid.g * 0.3) * (1.0 - afar);
      pits = max(pits, pores);
      tone *= (1.0 + (0.20 * (h - 0.5) + 0.28 * (beds - 0.5) + 0.12 * (mid.r - 0.5)) * (1.0 - afar));
      tone *= mix(vec3(1.0), vec3(0.92, 0.86, 0.78), pores);
    }
    tone *= mix(0.94 + 0.1 * h, 0.985, afar * 0.5) * (0.93 + 0.14 * beds) * (0.95 + 0.1 * mid.r) * (1.0 - 0.3 * joint) * (1.0 - 0.32 * pits);
    tone *= mix(vec3(1.0), h > 0.5 ? vec3(1.03, 1.0, 0.95) : vec3(0.98, 1.0, 1.02), 0.8 * uTravertine.x);
    if (uTravertine.y > 0.0) {
      // Veins that wander over several slabs, each slab cut a little out of line with the next. Where the stone is darker it is warmer.
      vec2 run = vec2(q.x * 0.045, q.y * 0.9 + q.x * 0.05 + 0.22 * (broad.g - 0.5) + 0.12 * (h - 0.5));
      float vein = 0.6 * texture2D(uDetail, run).r + 0.4 * texture2D(uDetail, run * vec2(1.7, 2.6) + 0.37).r - 0.5;
      tone *= 1.0 + uTravertine.y * vein * (1.0 - 0.6 * grey) * vec3(0.8, 0.95, 1.2);
    }
    relief = (1.0 - joint) * (0.92 + 0.08 * fine.r) * (1.0 - 0.5 * pits); cityRough = 0.72; cityStands = 0.003;`;
