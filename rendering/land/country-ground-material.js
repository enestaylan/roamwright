/**
 * The ground of a stretch of open country, one mesh in its vertices' colours: grain and grit underfoot, plants where it is green, bare rock
 * where it is too steep for earth to lie, and the clouds' shadows over all of it.
 * ```js
 * import { DataTexture } from 'three';
 * import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
 * import { createCountryGroundMaterial } from 'roamwright/rendering/land/country-ground-material.js';
 *
 * const { uniforms, packedShadowGLSL } = createCloudField(),
 *   grain = new DataTexture(new Uint8Array(4), 1, 1),
 *   ground = createCountryGroundMaterial({ grain, clouds: { uniforms, shadeGLSL: packedShadowGLSL } });
 * ```
 *
 * @level matter
 * @need open country in one mesh: turf, bare ground and rock, near by and from the air
 * @module
 */

import * as THREE from 'three';
import { groundGritGLSL } from './ground-grit.js';
import { landscapeGrainGLSL } from './landscape-grain.js';
import { farRockGLSL, groundBumpGLSL, rockLeanGLSL } from './terrain-rock.js';

/**
 * Makes the material. Its pattern is fixed to the world, so it runs on from one mesh to the next without an edge: a square of ground and
 * the country round it share one material.
 * @param {object} look
 * @param {THREE.Texture} look.grain - The grain of the ground, with the clouds' sheet in its alpha (a cloud field's `grainTexture`).
 * @param {{ uniforms: object, shadeGLSL: string }} look.clouds - What the clouds leave of the sun's light: the uniforms, and the shader code
 *   that gives `cloudShade(xz)` from the grain (a cloud field's `uniforms` and `packedShadowGLSL`).
 * @returns {THREE.MeshStandardMaterial}
 */
export function createCountryGroundMaterial({ grain, clouds }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 0.96, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, clouds.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP, vWN;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * objectNormal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${landscapeGrainGLSL}\n${farRockGLSL}\n${groundGritGLSL}\n${clouds.shadeGLSL}\nvarying vec3 vWP, vWN; float gTH = 0.5;`,
      )
      .replace(
        '#include <map_fragment>',
        `/* glsl */
#ifdef USE_MAP
      vec3 d1, d2;
      vec3 grain = landscapeGrain(map, vWP.xz, d1, d2);
      vec3 d3 = texture2D(map, vMapUv * 5.3 + d1.rg * 0.06).rgb;
      float vd = length(vViewPosition), near = 1.0 - smoothstep(6.0, 40.0, vd), local = 1.0 - smoothstep(35.0, 165.0, vd);
      diffuseColor.rgb *= grain * mix(vec3(1.0), d3 * 1.5, near);
      // on green ground the flecks of plants and the small relief of turf; bare ground,
      // pale sand and rock above all, is left smooth: there the relief turned to a blocky stipple under a low sun
      float green = smoothstep(0.0, 0.06, vColor.g - max(vColor.r, vColor.b) * 0.92);
      float plants = smoothstep(0.32, 0.71, texture2D(map, vWP.xz * vec2(0.47, 0.63) + d2.rg * 0.2).r);
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.72, 0.79, 0.69), vec3(1.18, 1.12, 0.94), plants), 0.6 * green * local);
      gTH = (dot(d3, vec3(0.3)) * near + dot(d1, vec3(0.2)) + plants * 0.24 * local) * green;
      // where no earth can lie the ground is bare rock, in the ground's own tone (its vertices' colour is laid on after this): greyer
      // than the grass that grows about it
      vec3 upright = normalize(vWN);
      float steep = rockShare(upright.y, 0.54, 0.78, (d1.g + d2.g - 1.42) * 0.6).x;
      if (steep > 0.003) {
        vec4 rock = terrainRock(map, vWP, upright, vec3(0.6), vec3(1.0), vec3(1.0, 0.72, 0.5), vec3(1.1, 1.06, 0.98));
        vec3 stone = dot(vColor.rgb, vec3(0.35, 0.5, 0.15)) * vec3(1.06, 1.0, 0.9) / max(vColor.rgb, vec3(0.01));
        diffuseColor.rgb = mix(diffuseColor.rgb, rock.rgb * mix(vec3(1.0), stone, green), steep);
        gTH = mix(gTH, rock.a - ROCK_RELIEF + (0.43 + 0.65 * near + 0.12 * local) * green, steep);
        gRockLean *= steep;
      }
      // Within a few paces bare ground is seen for what it is made of. It is laid in the colour alone, which no low sun turns to a stipple.
      float underfoot = (1.0 - smoothstep(9.0, 30.0, vd)) * (1.0 - green) * (1.0 - steep);
      if (underfoot > 0.0) diffuseColor.rgb *= 1.0 + underfoot * groundGrit(map, vWP.xz, min(smoothstep(0.7, 0.8, d1.g) + 0.2, 1.0), gritSun());
      diffuseColor.rgb *= cloudShade(vWP.xz); // as on what stands here: else a passing cloud blackens the stones and leaves their ground in the sun
#endif
`,
      )
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${rockLeanGLSL}\n${groundBumpGLSL}`);
  };
  material.customProgramCacheKey = () => 'country-ground';
  return material;
}
