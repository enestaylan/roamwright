/**
 * The light of the one or two lamps somebody stands beside, on them alone: it comes from where the lamp is, so that a face has a bright and a dark side by night.
 * What else a town's lamps throw is read from their map (`putUnderLamps`, lamp-light.js), which knows no direction. No real light is made, which every surface
 * of the scene would pay for: only what is told stands in it.
 *
 * ```js
 * import * as THREE from 'three';
 *
 * const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.4), new THREE.MeshStandardMaterial()),
 *   beside = lampsBeside([{ x: 2, y: 3.5, z: 1 }], { uNight: { value: 1 } }); // the uniforms of a town (`cityUniforms`), or a night of your own
 * beside.shineOn(keeper); // once, before they are first drawn
 * ```
 *
 * @level part
 * @need a lamp beside somebody lights their face by night from its own side, and costs the rest of the scene nothing
 * @module
 */
import * as THREE from 'three';
import { ANY_WORLD, putUnderLamps } from './lamp-light.js';

const done = new WeakSet(); // the materials that stand beside some lamp already
const NEAREST = 0.4; // metres: nobody is nearer to the light of a lamp than to its glass

const shineFrom = count => /* glsl */ `
  if (uNight > 0.0)
    for (int i = 0; i < ${count}; i++) {
      vec3 toLamp = (viewMatrix * vec4(uBesideAt[i].xyz, 1.0)).xyz - geometryPosition;
      float away = length(toLamp), left = away / uBesideAt[i].w;
      if (left >= 1.0) continue;
      left *= left;
      directLight.direction = toLamp / away;
      directLight.color = uBesideLight[i] * (uNight * (1.0 - left) * (1.0 - left) / max(away * away, ${(NEAREST * NEAREST).toFixed(2)}));
      directLight.visible = true;
      RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    }
  #include <lights_fragment_end>`;

/**
 * Makes ready the light of the lamps beside somebody.
 *
 * @param {{ x: number, y: number, z: number, colour?: number, light?: number, reach?: number }[]} lamps Where each one's light is, metres in the world; its `colour`,
 *   sRGB hex (0xffd9a6); how bright its `light` is, a metre from it (14); and to where it `reach`es, metres (12).
 * @param {{ uNight: { value: number }, uLampMap?: object, uLampRect?: object, uLampColour?: object }} uniforms How far the lamps are lit, 0 by day to 1, and
 *   where there is one the map of a whole town's lamps, whose light falls on them too.
 *   A material that two share keeps the first lamps it was given: people who stand apart have materials of their own, or one set of all their lamps.
 * @returns {{ under: (material: THREE.Material) => THREE.Material, shineOn: (root: THREE.Object3D) => void }} `under` lets a material that is lit take it, over
 *   whatever it does to its shader itself, and `shineOn` all that are drawn below an object, each before it is first drawn.
 */
export function lampsBeside(lamps, { uNight, uLampMap, uLampRect, uLampColour }) {
  const count = lamps.length,
    own = {
      uBesideAt: { value: lamps.map(({ x, y, z, reach = 12 }) => new THREE.Vector4(x, y, z, reach)) },
      uBesideLight: {
        value: lamps.map(({ colour = 0xffd9a6, light = 14 }) => {
          const { r, g, b } = new THREE.Color(colour);
          return new THREE.Vector3(r, g, b).multiplyScalar(light);
        }),
      },
    };

  function besideLamps(material) {
    const compile = material.onBeforeCompile,
      key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => compile.toString();
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      Object.assign(shader.uniforms, own, { uNight });
      const night = /uniform[^;]*\buNight\b/.test(shader.fragmentShader) ? '' : 'uniform float uNight;';
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${night} uniform vec4 uBesideAt[${count}]; uniform vec3 uBesideLight[${count}];`)
        .replace('#include <lights_fragment_end>', shineFrom(count));
    };
    material.customProgramCacheKey = () => `${key.call(material)}:beside-${count}-lamps`;
  }
  function under(material) {
    if (!material.isMeshStandardMaterial || done.has(material)) return material;
    done.add(material);
    if (uLampMap) putUnderLamps(material, { uNight, uLampMap, uLampRect, uLampColour }, ANY_WORLD);
    if (count) besideLamps(material);
    return material;
  }
  return {
    under,
    shineOn: root =>
      root.traverse(({ material }) => {
        if (material) [material].flat().forEach(under);
      }),
  };
}
