/**
 * Exterior building glass, doorway lamp, and live-flame material with Fresnel sky reflection
 * and procedural interior-mapped rooms visible behind lit panes at night.
 *
 * ```js
 * const glass = createFacadeGlassMaterial();
 * ```
 *
 * @level matter
 * @need windows with rooms behind them at night
 * @module
 */

import * as THREE from 'three';
import { mappedRoom } from './interior-mapping.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/**
 * An unlit pane, as the kit's glass and a far wall's windows (surface-snippets.js's facadeColorGLSL) both draw it: its colour
 * under diffuse light; the sky it mirrors and how much of that mirror it shows, looked at straight and at a slant; and how the
 * mirror's light falls from the zenith to the horizon, and from there down the lane and the walls across it.
 */
export const PANE = Object.freeze({
  colour: Object.freeze([0.022, 0.03, 0.04]),
  sky: Object.freeze([0.5, 0.62, 0.78]),
  mirror: Object.freeze({ headOn: 0.06, edge: 0.66 }),
  high: Object.freeze([1.35, 0.8]), // the mirror's light toward the zenith, and at the horizon
  low: Object.freeze([0.55, 0.16]), // and under the horizon, at it and `reach` below
  reach: 0.25,
});
/**
 * The mirror of {@link PANE} for a material that keeps how much of a pane each pixel shows (`gGlass`, a far wall's facade): GLSL
 * functions `paneMirror(normal)` and `paneShare(normal)`, the sky a pane mirrors on a face of that view-space normal, and the
 * share of it the pane shows. Reads `vViewPosition` and `viewMatrix`.
 */
export const PANE_MIRROR_GLSL = `/* glsl */
vec3 paneMirror(vec3 n) {
  float ry = (vec4(reflect(normalize(vViewPosition), normalize(n)), 0.0) * viewMatrix).y;
  return ${glslVec3(PANE.sky)} * (ry > 0.0 ? mix(${glslFloat(PANE.high[0])}, ${glslFloat(PANE.high[1])}, sqrt(ry)) : mix(${glslFloat(PANE.low[0])}, ${glslFloat(PANE.low[1])}, smoothstep(0.0, ${glslFloat(PANE.reach)}, -ry)));
}
float paneShare(vec3 n) { return ${glslFloat(PANE.mirror.headOn)} + ${glslFloat(PANE.mirror.edge)} * pow(1.0 - abs(dot(normalize(vViewPosition), normalize(n))), 4.0); }
`;

/**
 * Default interior-mapping shading body used by `createFacadeGlassMaterial` inside `mappedRoom(...)`:
 * back wall with panelled wainscot and furniture silhouette, timber floor, ceiling lamp pool, and receding side walls.
 */
export const DEFAULT_ROOM_SHADE = /* glsl */ `
  vec3 toLamp = h - vec3(0.5, 0.95, 0.55);
  float k = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453),
    lamp = exp(-dot(toLamp, toLamp) * 5.0), // the lamp's own pool on the ceiling,
    reach = exp(-dot(toLamp, toLamp) * 1.7); // and its light falling off across the room: the far corners and the floor are dim
  vec3 c;
  if (tm == tt.z) {
    c = vec3(mix(0.62, 1.0, step(0.3, h.y))); // the back wall, its foot panelled darker
    // and in two rooms of three something stands against it (a cupboard, a dresser, a settle), dark against the lit wall
    float fx = 0.08 + 0.6 * fract(k * 5.3), fw = 0.2 + 0.16 * fract(k * 9.1), fh = 0.4 + 0.32 * fract(k * 3.7);
    c *= 1.0 - 0.62 * step(0.34, k) * step(fx, h.x) * step(h.x, fx + fw) * step(h.y, fh);
  } else if (tm == tt.y && d.y < 0.0) c = vec3(0.62, 0.5, 0.38) * (1.0 - 0.35 * h.z); // the floor
  else if (tm == tt.y) c = vec3(0.9 + 0.9 * lamp); // the ceiling, bright round the lamp
  else c = vec3(0.85 - 0.3 * h.z); // a side wall
  c *= (0.4 + 0.85 * reach) * (0.8 + 0.45 * k) * vec3(1.0, 0.94 + 0.08 * k, 0.9 + 0.12 * fract(k * 7.0));
  return mix(c * 1.12, vec3(1.0), smoothstep(0.08, 0.3, fine));`;

/**
 * Creates a facade glass `MeshStandardMaterial` supporting dark sky-reflecting panes by day,
 * time-staggered lit windows with interior-mapped rooms at night, matte doorways, and live flames.
 *
 * @param {object} [options]
 * @param {{ uNight?: { value: number }, uSky?: { value: THREE.Color }, uLitShare?: { value: number }, uLampTint?: { value: THREE.Color } }} [options.uniforms] Shared atmosphere and
 *   night-window uniforms; `uLampTint` colours the light of all lamps, white leaves it as each window has it.
 * @param {string} [options.roomDimensions='3.6, 3.2, 3.4'] Interior room box dimensions `width, height, depth` in metres.
 * @param {string} [options.roomShade=DEFAULT_ROOM_SHADE] GLSL shading body passed to `mappedRoom`.
 * @param {number} [options.roughness=0.08] Pane specular roughness.
 * @param {number} [options.polygonOffsetFactor=-1] Depth bias factor keeping panes clear of facade walls.
 * @param {number} [options.polygonOffsetUnits=-2] Depth bias units keeping panes clear of facade walls.
 * @param {string} [options.cacheKey='kitglass-rooms'] Program cache key.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createFacadeGlassMaterial({
  uniforms = {},
  roomDimensions = '3.6, 3.2, 3.4',
  roomShade = DEFAULT_ROOM_SHADE,
  roughness = 0.08,
  polygonOffsetFactor = -1,
  polygonOffsetUnits = -2,
  cacheKey = 'kitglass-rooms',
} = {}) {
  const uNight = uniforms.uNight ?? { value: 0 };
  const uSky = uniforms.uSky ?? { value: new THREE.Color(...PANE.sky) };
  const uLitShare = uniforms.uLitShare ?? { value: 1 };
  const uLampTint = uniforms.uLampTint ?? { value: new THREE.Color(0xffffff) };
  const roomBehind = mappedRoom({ dimensions: roomDimensions, shade: roomShade });

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness,
    polygonOffset: true,
    polygonOffsetFactor,
    polygonOffsetUnits,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uNight = uNight;
    shader.uniforms.uSky = uSky;
    shader.uniforms.uLitShare = uLitShare;
    shader.uniforms.uLampTint = uLampTint;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight, uLitShare; uniform vec3 uSky, uLampTint;')
      .replace('#include <normal_pars_fragment>', '#include <normal_pars_fragment>\n' + roomBehind)
      .replace(
        '#include <color_fragment>',
        `/* glsl */ vec3 litC = vColor.rgb;
        float fl = step(0.99, litC.r) * step(0.97, litC.g);          // a colour saturated in red and green is a live flame (torch, brazier, beacon), not a pane: it burns by day too
        vec3 flC = vec3(1.0, 0.46 + 0.3 * litC.b, 0.1 + 0.22 * litC.b);
        // the lamp's own step (world/house-openings.js, litAt): lit once the clock's share of lit windows passes it. A doorway's lamp
        // takes the eleven steps below a window's, and its doorway is dark and dull by day as any open doorway, with no sky in it
        float litStep = floor((litC.g / max(litC.r, 0.05) - 0.55) / 0.025 + 0.5),
          door = step(-11.5, litStep) * step(litStep, -0.5);
        litStep += 11.0 * door;
        litC.g += 0.275 * litC.r * door;
        diffuseColor.rgb = mix(mix(${glslVec3(PANE.colour)}, vec3(0.045, 0.036, 0.025), door), flC * 0.4, fl);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, door);')
      .replace(
        '#include <emissivemap_fragment>',
        `/* glsl */
#include <emissivemap_fragment>
        float fr = pow(1.0 - abs(dot(normalize(vViewPosition), nonPerturbedNormal)), 4.0);
        // what the pane mirrors, by where its reflection looks (in the world): the sky brightening to its horizon, and under the
        // horizon the lane and the walls across it, so an upper window seen from the street is dark and a pane is never one colour
        float ry = (vec4(reflect(normalize(vViewPosition), nonPerturbedNormal), 0.0) * viewMatrix).y;
        vec3 mirrored = ry > 0.0 ? uSky * mix(${glslFloat(PANE.high[0])}, ${glslFloat(PANE.high[1])}, sqrt(ry)) : uSky * mix(${glslFloat(PANE.low[0])}, ${glslFloat(PANE.low[1])}, smoothstep(0.0, ${glslFloat(PANE.reach)}, -ry));
        float on = step(fract(litStep * 0.618034 + 0.07), uLitShare);
        // the room is worked out only for a lit pane at night, where the rooms are larger than a few pixels (fwidth outside the branch)
        float fine = length(fwidth(vViewPosition)) / ROOM.x;
        vec3 room = on * uNight > 0.01 && fine < 0.3 ? roomBehind(fine, nonPerturbedNormal) : vec3(1.0);
        totalEmissiveRadiance += mix(litC * uLampTint * room * (0.015 + 1.3 * uNight) * on + mirrored * (${glslFloat(PANE.mirror.headOn)} + ${glslFloat(PANE.mirror.edge)} * fr) * (1.0 - door), mix(flC * 1.6, litC * 1.515, uNight), fl);`,
      );
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}
