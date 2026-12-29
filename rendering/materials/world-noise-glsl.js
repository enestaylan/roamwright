/**
 * A world's seeded hash and value noise in GLSL, to the bit what `createHash` and `createNoise` give on the page: whole-number
 * arithmetic, so that what a shader draws from them is where the page plants, walks and builds. A shader may take the block from
 * several of its parts: it declares itself once.
 *
 * ```js
 * const glsl = worldNoiseGLSL(7); // of the world with seed 7
 * ```
 *
 * @level matter
 * @need noise in a shader that agrees with the noise the page builds by
 * @module
 */

/**
 * The declarations.
 * @param {number} worldSeed - The world's seed, as its hash and noise were made with.
 * @returns {string} GLSL: `fieldHash(ix, iz, seed)`, `fieldHash4(h)`, `fieldNoise(p, seed)`, `fieldNoise2(p, seed)` (that seed's and the next
 *   one's at one point) and `fieldFbm(p, octaves, seed)`.
 */
export const worldNoiseGLSL = worldSeed => /* glsl */ `
#ifndef WORLD_NOISE
#define WORLD_NOISE
      float fieldHash(int ix, int iz, int seed) {                 // a coordinate hash, to the bit, as the page's
        uint h = uint(ix) * 374761393u + uint(iz) * 668265263u + uint(seed + ${worldSeed}) * 1442695041u;
        h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16;
        return float(h) * 2.3283064365386963e-10;
      }
      vec4 fieldHash4(uvec4 h) {
        h = (h ^ (h >> 13u)) * 1274126177u; h ^= h >> 16u;
        return vec4(h) * 2.3283064365386963e-10;
      }
      float fieldNoise(vec2 p, int seed) {                        // value noise, as the page's
        vec2 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u); ivec2 c = ivec2(i);
        uint cx = uint(c.x) * 374761393u, cy = uint(c.y) * 668265263u, s = uint(seed + ${worldSeed}) * 1442695041u;
        vec4 v = fieldHash4(uvec4(cx, cx + 374761393u, cx, cx + 374761393u) + uvec4(cy, cy, cy + 668265263u, cy + 668265263u) + s);
        return v.x + (v.y - v.x) * u.x + (v.z - v.x) * u.y + (v.x - v.y - v.z + v.w) * u.x * u.y;
      }
      vec2 fieldNoise2(vec2 p, int seed) {                        // two consecutive seeds at the same point, sharing corner hashes and weights
        vec2 i = floor(p), u = p - i; u = u * u * (3.0 - 2.0 * u); ivec2 c = ivec2(i);
        uint cx = uint(c.x) * 374761393u, cy = uint(c.y) * 668265263u, s0 = uint(seed + ${worldSeed}) * 1442695041u;
        uvec4 base = uvec4(cx, cx + 374761393u, cx, cx + 374761393u) + uvec4(cy, cy, cy + 668265263u, cy + 668265263u);
        vec4 v0 = fieldHash4(base + s0), v1 = fieldHash4(base + (s0 + 1442695041u));
        return vec2(v0.x + (v0.y - v0.x) * u.x + (v0.z - v0.x) * u.y + (v0.x - v0.y - v0.z + v0.w) * u.x * u.y,
                    v1.x + (v1.y - v1.x) * u.x + (v1.z - v1.x) * u.y + (v1.x - v1.y - v1.z + v1.w) * u.x * u.y);
      }
      float fieldFbm(vec2 p, int octaves, int seed) {             // layers of it, each half the weight of the last
        float sum = 0.0, weight = 0.5, whole = 0.0;
        for (int i = 0; i < octaves; i++) {
          sum += weight * fieldNoise(p, seed + i * 17); whole += weight; weight *= 0.5;
          p = p * 2.03 + vec2(11.7, -5.3);
        }
        return sum / whole;
      }
#endif`;
