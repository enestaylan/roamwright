/**
 * Dry stream beds and the trails herds tread, drawn on the ground's material from a small baked map.
 *
 * ```js
 * const marks = createTrailMarks({ bounds: { x0: 0, z0: 0, x1: 600, z1: 400 } });
 * ```
 *
 * @level part
 * @need herd trails and dry stream beds drawn on a ground finer than its mesh
 * @module
 */

import * as THREE from 'three';
import { LAND_TRAIL_MARKS, boundsOverlap, rasterizeTrailMarks } from '../../geometry/land/land-trails.js';

/** What `createTrailMarks` is given as `prepareGrain` for a settled ground: its marks read the grain only where one lies. */
export const TRAIL_GRAIN = `if (!hasFleck && min(mark.r, mark.g) < 0.995) fleck = textureGrad(map, fleckUv, fleckDx, fleckDy).r;
        if (!hasGrit && mark.g < 0.995) grit = textureGrad(map, gritUv, groundX * 2.4, groundY * 2.4).g;`;

/**
 * Build the GLSL fragment chunk that draws dry stream beds (gravel, silt bars, cut banks and close-up cobbles from channel G)
 * and braided herd trails (parallel worn ruts fading cleanly with pixel footprint from channel R).
 *
 * Expects uniforms `uPlain` (RG distance field `sampler2D`) and `uPlainR` (`vec4(x0, z0, 1/width, 1/height)`), world position
 * `vWP`, world normal `vWN`, baked mesh vertex colour `vColor`, detail grain samples `d2`, `d3`, `fleck`, `grit` (0.73..1),
 * view distance `vd`, and pixel footprints `groundX`, `groundY`. Updates `diffuseColor.rgb` and surface relief `gTH`.
 * Contains no screen-space derivatives so both branches can be skipped cleanly off the trails.
 *
 * @param {object} [options]
 * @param {{ trail?: number, wash?: number }} [options.reach] - Encoded distance reach per channel in metres (defaults to `LAND_TRAIL_MARKS.reach`).
 * @param {string} [options.prepareGrain] - GLSL after the mask sample. Use `mark.r` and `mark.g` to load grain only along trails or washes.
 * @returns {string} GLSL fragment snippet.
 */
export function trailMarksGLSL({ reach, prepareGrain = '' } = {}) {
  const trail = reach?.trail ?? LAND_TRAIL_MARKS.reach.trail,
    wash = reach?.wash ?? LAND_TRAIL_MARKS.reach.wash;
  return `/* glsl */
      vec2 pu = (vWP.xz - uPlainR.xy) * uPlainR.zw;
      if (min(pu.x, pu.y) > 0.0 && max(pu.x, pu.y) < 1.0) {
        vec2 mark = textureLod(uPlain, pu, 0.0).rg;${prepareGrain ? `\n        ${prepareGrain}` : ''}
        float level = smoothstep(0.55, 0.8, vWN.y);
        vec3 baked = max(vColor.rgb, vec3(0.02));
        if (mark.g < 0.995) {                                                                        // a dry stream bed
          float reach = smoothstep(0.76, 0.94, d3.r), swing = smoothstep(0.74, 0.96, d2.g);      // from the grain samples the shader already holds: no further reads
          float from = mark.g * ${wash.toFixed(1)} + (swing - 0.5) * 2.4, width = 2.0 + 3.8 * reach;      // metres from the bed's middle, and its half width, which comes and goes
          float bed = (1.0 - smoothstep(width - 0.6, width + 0.25, from)) * level;
          float lip = (1.0 - smoothstep(0.0, 0.7, abs(from - width - 0.15))) * level;                // the cut bank: a lip of bare earth and its shade
          float stones = smoothstep(0.8, 0.93, fleck * 0.55 + grit * 0.45);
          float bar = smoothstep(0.35, 0.75, reach * 0.5 + swing * 0.5 + (from / width - 0.5) * 0.5);       // silt laid down in bars
          vec3 gravel = mix(vec3(0.33, 0.275, 0.19), vec3(0.7, 0.63, 0.49), stones) * (0.8 + 0.3 * smoothstep(0.74, 0.96, d2.g));
          vec3 silt = vec3(0.62, 0.52, 0.35) * (0.82 + 0.3 * smoothstep(0.74, 0.96, fleck));
          // near the eye the gravel is cobbles: rounded stones a hand or two across, some pale, some dark, thinner on the silt
          float close = 1.0 - smoothstep(18.0, 55.0, vd);
          vec2 q = vWP.xz * 3.1 + (d3.rg - 0.86) * 6.0, cell = floor(q);
          float pick = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453), pick2 = fract(pick * 57.3), pick3 = fract(pick * 131.7);
          vec2 in_ = fract(q) - 0.5 - (vec2(pick2, pick3) - 0.5) * 0.44;                                // each stone lies where it fell in its square, and is its own size and shape
          float girth = (0.5 + 0.45 * pick) * 0.27;
          float cobble = smoothstep(girth, girth * 0.6, length(in_ * vec2(0.8 + pick2 * 0.5, 1.2 - pick3 * 0.4))) * step(0.3 + 0.45 * bar, pick3) * close;
          vec3 floor_ = mix(gravel, silt, bar);
          floor_ = mix(floor_ * (1.0 - 0.25 * close), vec3(0.3, 0.27, 0.23) + 0.5 * fract(pick * 7.3) * vec3(0.95, 0.9, 0.8), cobble);
          diffuseColor.rgb = mix(diffuseColor.rgb, floor_ / baked, bed * 0.94);
          diffuseColor.rgb *= 1.0 - 0.4 * lip;
          gTH = mix(gTH, 0.3 + stones * (1.0 - bar) * 0.22 + 0.12 * fleck + cobble * (0.45 - dot(in_, in_) * 2.0), bed);
        }
        if (mark.r < 0.995) {                                                                        // herd trails: a path down the middle and others worn beside it, a pace apart, where the herd spreads
          float spread = smoothstep(0.76, 0.94, d3.r), wander = smoothstep(0.76, 0.94, d3.g) - 0.5;
          float mid = mark.r * ${trail.toFixed(1)}, from = mid + wander * 1.1 * smoothstep(0.6, 2.2, mid), lane = from / 1.3;
          float lanes = (1.0 - smoothstep(0.8, 2.2 + 3.2 * spread, mid)) * level;
          float seen = 1.0 - smoothstep(0.12, 0.4, (length(groundX) + length(groundY)) / 1.3);
          float rut = max(1.0 - smoothstep(0.5, 0.85, mid), 1.0 - smoothstep(0.13, 0.27, abs(fract(lane + 0.5) - 0.5))) * lanes;
          vec3 dust = vec3(0.27, 0.2, 0.125) * (0.8 + 0.4 * smoothstep(0.74, 0.96, fleck));
          diffuseColor.rgb = mix(diffuseColor.rgb, dust / baked, mix(0.3 * lanes, rut, seen) * 0.8);
          gTH -= rut * seen * 0.2;
        }
      }`;
}

/**
 * Create a Three.js uniform holder (`tex`, `rect`), bounds overlap test (`reaches`), `DataTexture` baker (`bake`), and
 * matching GLSL fragment chunk (`glsl`) for fine herd trails and dry stream beds over a region of terrain.
 *
 * @param {object} options
 * @param {{ x0: number, z0: number, x1: number, z1: number }} options.bounds - World-space XZ extent in metres.
 * @param {Partial<typeof LAND_TRAIL_MARKS>} [options.shape] - Overrides for `LAND_TRAIL_MARKS`.
 * @param {string} [options.prepareGrain] - Optional grain loading code for the trail fragment.
 * @returns {{
 *   uniforms: { tex: { value: THREE.DataTexture | null }, rect: { value: THREE.Vector4 } },
 *   reaches: (x0: number, z0: number, x1: number, z1: number) => boolean,
 *   bake: (inputs: { paths: { trails: number[][][], washes: number[][][] }, road?: Function, river?: Function, siteDistance?: Function, siteRoom?: number }) => THREE.DataTexture,
 *   glsl: string }}
 */
export function createTrailMarks({ bounds, shape = {}, prepareGrain }) {
  const uniforms = { tex: { value: null }, rect: { value: new THREE.Vector4() } },
    reaches = (x0, z0, x1, z1) => boundsOverlap(bounds, x0, z0, x1, z1),
    glsl = trailMarksGLSL({ reach: shape.reach, prepareGrain });

  function bake({ paths, road, river, siteDistance, siteRoom }) {
    const { data, width, height, rect } = rasterizeTrailMarks({ paths, bounds, road, river, siteDistance, siteRoom, shape });
    const tex = new THREE.DataTexture(data, width, height, THREE.RGFormat);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    uniforms.tex.value = tex;
    uniforms.rect.value.set(rect[0], rect[1], rect[2], rect[3]);
    return tex;
  }

  return { uniforms, reaches, bake, glsl };
}
