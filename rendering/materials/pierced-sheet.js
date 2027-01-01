/**
 * Sheet metal with round holes punched in rows, seen through close by and grown even with distance: a stand's seats, a balustrade, a screen before a machine. It reads the geometry's
 * `uv` as metres.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createPiercedSheet } from 'roamwright/rendering/materials/pierced-sheet.js';
 *
 * const panel = new THREE.PlaneGeometry(1, 1);
 * const enamel = { color: 0xe8e6de, hole: 0.008, pitch: 0.012 };
 * const outside = new THREE.Mesh(panel, createPiercedSheet(enamel));
 * // The same paint under an awning. Only the light arriving indirectly is dimmer.
 * const sheltered = new THREE.Mesh(panel, createPiercedSheet({ ...enamel, sky: [0.55, 0.6, 0.65] }));
 * ```
 *
 * @level matter
 * @need perforated metal, wire net or a fine grille one can see through
 * @module
 */
import * as THREE from 'three';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';
import { throughCloth } from './light-through-cloth.js';

/**
 * @param {object} [o]
 * @param {THREE.ColorRepresentation} [o.color=0xdedbd0] Its paint, sRGB.
 * @param {number} [o.hole=0.008] Metres across a hole. @param {number} [o.pitch=0.0125] From one to the next.
 * @param {number} [o.roughness=0.55]
 * @param {number} [o.dusty=0.35] How uneven dust and rain have left it, 0 to 1.
 * @param {number[]} [o.sky=[1, 1, 1]] Red, green and blue multipliers for indirect diffuse light and reflections. Direct sunlight keeps its colour and strength.
 * @param {readonly number[] | null} [o.cloth=null] For a sheet under a stretched cloth, in place of `sky`: red, green and blue, linear, of the light in the open that reaches it (`throughCloth`, light-through-cloth.js).
 * @returns {THREE.MeshStandardMaterial} Seen from both sides.
 */
export function createPiercedSheet({
  color = 0xdedbd0,
  hole = 0.008,
  pitch = 0.0125,
  roughness = 0.55,
  dusty = 0.35,
  sky = [1, 1, 1],
  cloth = null,
} = {}) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide }),
    open = (Math.PI * hole * hole) / 4 / (pitch * pitch * 0.866); // the share of it that is hole
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSheet;\nvarying float vOwn;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vSheet = uv;
        vOwn = 0.0;
        #ifdef USE_INSTANCING
          vOwn = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 437.5453);
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSheet;\nvarying float vOwn;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec2 q = vSheet / vec2(${glslFloat(pitch)}, ${glslFloat(pitch * 0.866)});
          float line = floor(q.y);
          vec2 cell = fract(vec2(q.x + 0.5 * mod(line, 2.0), q.y)) - 0.5;
          float fine = max(fwidth(q.x), fwidth(q.y)),
            // holes are cut out only while a pixel is well under one of them, then grow into an even, darker sheet
            sharp = 1.0 - smoothstep(0.25, 0.6, fine),
            away = length(cell * vec2(1.0, 0.866)) - ${glslFloat(hole / pitch / 2)};
          if (sharp > 0.5 && away < 0.0) discard;
          diffuseColor.rgb *= mix(${glslFloat(1 - open * 0.55)}, 1.0, sharp * smoothstep(0.0, 0.12, away));
          // dust lies in the hollow of the seat, each one its own
          float stain = 0.5 + 0.5 * sin(vSheet.x * 17.0 + vOwn * 40.0) * sin(vSheet.y * 11.0 + vOwn * 23.0);
          diffuseColor.rgb *= 1.0 - ${glslFloat(dusty)} * (0.12 * vOwn + 0.22 * stain * stain);
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n        reflectedLight.indirectDiffuse *= ${cloth ? throughCloth(cloth) : glslVec3(sky)}; reflectedLight.indirectSpecular *= ${glslVec3(cloth ?? sky)};`,
      );
  };
  material.customProgramCacheKey = () => `pierced ${hole} ${pitch} ${dusty} ${sky} ${cloth}`;
  return material;
}
