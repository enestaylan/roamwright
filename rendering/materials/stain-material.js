/**
 * Procedural weathering stain decal material: sill rain runoff streaks, chimney soot washes,
 * tilled garden furrows/clods, and ragged ground wear blotches, all encoded in vertex RGB.
 *
 * ```js
 * const stain = createStainMaterial();
 * ```
 *
 * @level matter
 * @need soot, rain runs and trodden earth over a wall or a yard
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
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWxz;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vWxz;').replace(
      '#include <color_fragment>',
      `/* glsl */
      vec2 duv = vColor.rg; float dk = vColor.b, da;
      if (dk > 0.99) {                                         // wear on the ground: a soft, ragged blotch, darkest in its middle
        vec2 p = duv * 2.0 - 1.0; float a = atan(p.y, p.x);
        float r = length(p) / (0.82 + 0.1 * sin(a * 3.0 + 1.3) + 0.06 * sin(a * 7.0 + 0.4));
        da = (1.0 - smoothstep(0.3, 1.0, r)) * 0.34;
      } else if (dk > 0.984) {                                 // tilled earth over a bed: three furrows down its length, and clods
        // a rake is drawn by hand: its furrows wander, 0 at a furrow's bottom, 1 on a ridge's crest
        float ridge = abs(fract(duv.x * 3.0 + 0.09 * sin(vWxz.x * 2.3 + vWxz.y * 1.7) + 0.05 * sin(vWxz.x * 6.1 - vWxz.y * 5.3)) - 0.5) * 2.0;
        // clods of every size lying anyhow, none in a row with the next: each off its cell's middle, longer one way, and ragged
        vec2 at = vWxz * 9.0;
        float fine = clamp(1.6 - fwidth(at.x) * 3.0, 0.0, 1.0), clod = 0.0; // they fade before they are finer than a pixel
        for (int k = 0; k < 2; k++) {
          vec2 q = at * (k == 0 ? 1.0 : 0.47) + (k == 0 ? 0.0 : 7.3), cell;
          q = vec2(q.x * 0.8 - q.y * 0.6, q.x * 0.6 + q.y * 0.8) + 0.3 * sin(q.yx * 0.9 + 1.7);
          cell = mod(floor(q), 311.0); // far from the origin a larger number would lose its fraction, and the clods fall into rows
          vec2 own = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.346, 11.135)))) * 43758.5453);
          vec2 off = fract(q) - 0.5 - (own.yx - 0.5) * 0.5;
          float wide = mix(0.1, 0.36, own.y) * (1.0 + 0.25 * sin(atan(off.y, off.x) * 3.0 + own.x * 40.0));
          clod = max(clod, step(0.45, own.x) * (1.0 - smoothstep(wide * 0.4, wide, length(off * vec2(mix(0.75, 1.3, own.y), 1.0)))));
        }
        // trodden and dried, a furrow is plain in one place and gone in the next
        float worn = 0.5 + 0.5 * sin(vWxz.x * 0.9 + 1.7 * sin(vWxz.y * 1.3)) * sin(vWxz.y * 1.1 + 1.3 * sin(vWxz.x * 0.7));
        da = (1.0 - smoothstep(0.0, 0.7, ridge)) * mix(0.1, 0.4, worn) + clod * fine * 0.34;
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
