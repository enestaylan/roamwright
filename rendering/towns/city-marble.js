/**
 * Polished stone in the surface shader of a town: marble in slabs with clouds and veins, no slab cut as the next, and travertine sawn along its beds and rubbed smooth. Hair joints, and a sheen that
 * feet dull.
 *
 * @level matter
 * @module
 */
import { SURFACE } from '../../geometry/builder/city-surface.js';

/** The branch of `cityColour` for `SURFACE.marble` and `SURFACE.honedTravertine`; its slabs' size is in the seed (`slabSeed`). */
export const cityMarble = /* glsl */ `
    bool sawn = kind == ${SURFACE.honedTravertine};
    vec2 size = 0.3 * max(vec2(floor(seed / 16.0), mod(seed, 16.0)), 1.0), c = q / size;
    c.x += cityHash(vec2(floor(c.y), 7.0)); // each row begun elsewhere
    float joint = cityJoints(fract(c), size, 0.0008, pixel), h = cityHash(floor(c) + 3.0), far = smoothstep(0.3, 1.1, pixel / min(size.x, size.y));
    vec2 cut_ = vec2(h * 7.0, fract(h * 13.0) * 5.0), bend = vec2(0.045, 0.03) * (mid.rg - 0.5);
    float shade, veins = 0.0;
    if (sawn) {
      // level beds along the slab, broad pale ones and thin brown ones, and a few pits that were filled
      vec4 broads = texture2D(uDetail, vec2(q.x * 0.07, q.y * 1.15) + cut_), thins = texture2D(uDetail, vec2(q.x * 0.19, q.y * 4.6) + cut_.yx);
      shade = mix(0.62 * broads.r + 0.38 * thins.r, 0.5, 0.7 * afar);
      veins = smoothstep(0.6, 0.85, thins.b) * 0.45 * (1.0 - afar);
      tone *= 1.0 + 0.34 * (shade - 0.5);
      tone *= mix(vec3(1.0), vec3(0.9, 0.84, 0.75), veins);
    } else {
      // clouds, and lines that wander through them: some fine and brown, some broad, pale and soft
      vec4 clouds = texture2D(uDetail, q * 0.31 + cut_ + bend), lines = texture2D(uDetail, q * vec2(0.52, 0.74) + cut_.yx + bend * 2.0);
      shade = mix(clouds.r * 0.7 + clouds.b * 0.3, 0.5, 0.6 * afar);
      // a vein keeps its breadth in millimetres however gently the noise it follows slopes there
      float slope = max(fwidth(lines.r), 1e-5) / max(pixel, 1e-5), wide = 0.001 + 0.006 * clouds.b * clouds.b, drawn = max(wide, 0.8 * pixel);
      veins = (1.0 - smoothstep(0.3 * drawn, drawn, abs(lines.r - 0.5) / slope)) * wide / drawn * smoothstep(0.4, 0.62, clouds.b) * (1.0 - 0.8 * afar);
      float pale = 0.6 * lines.a + 0.4 * (1.0 - smoothstep(0.0, 0.07, abs(lines.b - 0.46))) * (1.0 - 0.7 * afar);
      tone *= 1.0 + 0.24 * (shade - 0.5) + 0.07 * pale;
      tone *= mix(vec3(1.0), vec3(0.8, 0.7, 0.58), veins * 0.75);
    }
    tone *= mix(0.96 + 0.08 * h, 1.0, far) * mix(vec3(1.0), mix(vec3(0.995, 1.0, 1.01), vec3(1.012, 1.0, 0.975), fract(h * 29.0)), 1.0 - far) * (1.0 - 0.24 * joint);
    relief = 1.0 - 0.6 * joint; cityRough = (sawn ? 0.3 : 0.14) + 0.4 * wear + 0.05 * mid.r; cityStands = 0.0004;`;
