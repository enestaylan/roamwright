/**
 * Procedural weathering stain decal material: sill rain runoff streaks, chimney soot washes,
 * tilled garden furrows/clods, and ragged ground wear blotches, all encoded in vertex RGB.
 * @module
 */

import * as THREE from 'three';

/**
 * Creates a single-pass transparent `MeshBasicMaterial` for procedural architectural stains and ground marks.
 * Vertex colour R/G carries local stain UVs `[0..1]`; vertex colour B selects the pattern mode:
 * `> 0.99` ragged ground wear, `> 0.984` tilled earth furrows and clods, `< 0.5` sill rain runoff streaks,
 * and `[0.5..0.984]` chimney soot streaks down roof tiles.
 *
 * @param {object} [options]
 * @param {number} [options.polygonOffsetFactor=-2] Depth bias factor keeping decals clear of host surfaces.
 * @param {number} [options.polygonOffsetUnits=-4] Depth bias units keeping decals clear of host surfaces.
 * @param {string} [options.cacheKey='kitstain'] Program cache key.
 * @returns {THREE.MeshBasicMaterial}
 */
export function createStainMaterial({ polygonOffsetFactor = -2, polygonOffsetUnits = -4, cacheKey = 'kitstain' } = {}) {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // One draw for both faces: a uniform dark pigment blends identically regardless of face order,
    // avoiding Three.js's two-pass transparent DoubleSide program check per mesh.
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor,
    polygonOffsetUnits,
  });
  material.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWxz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;').replace(
      '#include <color_fragment>',
      `/* glsl */
      vec2 duv = vColor.rg; float dk = vColor.b, da;
      if (dk > 0.99) {                                         // wear on the ground: a soft, ragged blotch, darkest in its middle
        vec2 p = duv * 2.0 - 1.0; float a = atan(p.y, p.x);
        float r = length(p) / (0.82 + 0.1 * sin(a * 3.0 + 1.3) + 0.06 * sin(a * 7.0 + 0.4));
        da = (1.0 - smoothstep(0.3, 1.0, r)) * 0.34;
      } else if (dk > 0.984) {                                 // tilled earth over a bed: three furrows down its length, and clods
        float ridge = abs(fract(duv.x * 3.0) - 0.5) * 2.0;     // 0 at a furrow's bottom, 1 on a ridge's crest
        vec2 q = vWxz * 9.0, cell = floor(q);
        float lump = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float clod = step(0.55, lump) * (1.0 - smoothstep(0.18, 0.48, length(fract(q) - 0.5)));
        float fine = clamp(1.6 - fwidth(q.x) * 3.0, 0.0, 1.0); // the clods fade before they are finer than a pixel
        da = (1.0 - smoothstep(0.0, 0.7, ridge)) * 0.46 + clod * fine * 0.4;
      } else if (dk < 0.5) {                                          // streaks of uneven length hanging from a ledge, heaviest at its ends
        float sx = duv.x * 11.0 + dk * 61.0, id = floor(sx), rr = fract(sin(id * 12.9898 + floor(dk * 97.0) * 78.233) * 43758.5453);
        float fx = abs(fract(sx) - 0.5) * 2.0, len = 0.2 + 0.8 * rr * rr;
        float across = duv.x + 0.035 * duv.y * sin(dk * 59.0 + duv.y * 3.0);
        float edge = min(abs(across - 0.23), abs(across - 0.77));
        float runoff = (1.0 - smoothstep(0.0, 0.28, edge)) * (1.0 - smoothstep(0.12, 1.0, duv.y));
        float fine = 1.0 - smoothstep(0.22, 0.8, fwidth(sx));
        float trail = (1.0 - smoothstep(0.0, len, duv.y)) * (1.0 - fx * fx) * step(0.22, rr);
        // Broad washes under the ends of a sill survive after individual rivulets become subpixel.
        da = 0.38 * runoff + 0.35 * trail * fine + 0.18 * (1.0 - smoothstep(0.0, 0.32, duv.y));
      } else {                                                 // soot washed down the tiles below a chimney
        float sx = duv.x * 7.0 + dk * 43.0, rr = fract(sin(floor(sx) * 12.9898 + floor(dk * 97.0) * 78.233) * 43758.5453), fx = abs(fract(sx) - 0.5) * 2.0;
        da = (1.0 - smoothstep(0.1, 0.35 + 0.65 * rr, duv.y)) * (0.45 + 0.55 * (1.0 - fx * fx)) * smoothstep(0.5, 0.25, abs(duv.x - 0.5)) * 0.62;
      }
      // Runoff absorbs the light already on the wall, including moonlight.
      vec3 pigment = dk < 0.5 ? vec3(0.0) : vec3(0.035, 0.03, 0.026);
      diffuseColor = vec4(pigment, da * smoothstep(0.0, 0.05, duv.x) * (1.0 - smoothstep(0.95, 1.0, duv.x)));`,
    );
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}
