/**
 * The glow of a few great fires on everything within sight of them: a quarter that burns under a castle, a line of beacons, a ship alight in a
 * harbour. Each fire adds its light to what a material gives off, turned toward it and falling off with distance. It throws no shadow and takes no
 * light of the budget, so it is for fires that stand above what they light, and reach a town rather than a room.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createFarFires } from 'roamwright/rendering/light/far-fires.js';
 *
 * const fires = createFarFires({ count: 3 });
 * const walls = fires.light(new THREE.MeshStandardMaterial({ color: 0x8a8378 }));
 * fires.set(0, { x: 40, y: 9, z: -20, power: 8 });
 * fires.flicker(1.5); // each frame, by the clock
 * ```
 *
 * @level part
 * @need a city that burns below, and its light on every wall and roof
 * @module
 */
import * as THREE from 'three';

/**
 * Makes the fires, all out until they are `set`.
 *
 * @param {object} [options]
 * @param {number} [options.count=8] How many there can be: every lit pixel reckons with each.
 * @param {number[]} [options.color] Their linear colour.
 * @returns {{ light: (material: THREE.Material) => THREE.Material, set: (i: number, fire: object) => void, flicker: (t: number) => void }}
 *   `light` lets them light a material, whatever else patches it, and gives it back; `set` lights the fire i at `{ x, y, z, power }`, with
 *   `pace` its two beats in radians a second and `phase`; `flicker` moves them all on to the clock t, seconds.
 */
export function createFarFires({ count = 8, color = [1, 0.34, 0.08] } = {}) {
  const at = { value: Array.from({ length: count }, () => new THREE.Vector4(0, -500, 0, 0)) },
    fires = [],
    glow = `vec3(${color.map(share => share.toFixed(4)).join(', ')})`;

  function light(material) {
    const before = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.uFires = at;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;').replace(
        '#include <project_vertex>',
        `/* glsl */
#include <project_vertex>
        { vec4 fw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            fw = instanceMatrix * fw;
          #endif
          vFW = (modelMatrix * fw).xyz; }`,
      );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec4 uFires[${count}]; varying vec3 vFW;`)
        .replace(
          '#include <emissivemap_fragment>',
          `/* glsl */
#include <emissivemap_fragment>
        { vec3 fwn = inverseTransformDirection(normal, viewMatrix); float fl = 0.0;
          for (int i = 0; i < ${count}; i++) { vec3 fd = uFires[i].xyz - vFW; float d2 = dot(fd, fd); fl += uFires[i].w * (0.22 + 0.78 * max(dot(fwn, fd) * inversesqrt(d2 + 0.01), 0.0)) / (1.0 + d2 * 0.004); }
          totalEmissiveRadiance += diffuseColor.rgb * ${glow} * fl; }`,
        );
    };
    material.customProgramCacheKey = () => `${key}:far-fires${count}${glow}`;
    return material;
  }

  return {
    light,
    set(i, { x, y, z, power, pace = [7, 4], phase = i * 5 }) {
      fires[i] = { power, pace, phase };
      at.value[i].set(x, y, z, power);
    },
    flicker(t) {
      fires.forEach(({ power, pace: [a, b], phase }, i) => {
        at.value[i].w =
          power * (0.66 + 0.24 * Math.sin(t * a + phase) * Math.sin(t * b + phase * 1.7) + 0.1 * Math.sin(t * 13.7 + phase * 5));
      });
    },
  };
}
