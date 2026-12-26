/**
 * The slow part of a wild country (`wild-country-surface.js`) drawn once into a small map on the card: how lush the ground lies, how
 * well it suits a wood, how far it lies in a farmed reach and how its fields' lines bend. All change over tens to hundreds of metres, and
 * are a dozen layers of noise at every pixel otherwise; the ground's shader reads them here, and what is finer from a small tile of
 * chance, the grain. A second layer holds the country itself as it looks from far off, for the pixels as wide as a point of the map, and a
 * third the middle of it with its points closer together.
 *
 * ```js
 * const country = createWildCountry({ noise: createNoise(7) }),
 *   tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
 *   map = createWildCountryMap({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
 * ```
 *
 * @level place
 * @need wild country to the horizon at the price of one small map
 * @module
 */
import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';
import { WILD_GRAIN_POINTS, WILD_MAP_NEAR, WILD_MAP_POINTS, wildCountryDrawnGLSL, wildCountryMapGLSL } from './wild-country-surface.js';

const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

// Chance itself, a point by a point, its coarser levels going over into the mean.
function grainTexture(worldSeed) {
  const hash = createHash(worldSeed),
    points = Uint8Array.from(
      { length: WILD_GRAIN_POINTS ** 2 },
      (_, k) => 256 * hash(k % WILD_GRAIN_POINTS, Math.floor(k / WILD_GRAIN_POINTS), 0),
    ),
    texture = new THREE.DataTexture(points, WILD_GRAIN_POINTS, WILD_GRAIN_POINTS, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.name = 'wild country grain';
  texture.needsUpdate = true;
  return texture;
}

/**
 * Makes the map of one country. It is drawn the first time a ground that reads it is.
 * @param {object} options - What the ground's shader is made with (`wildCountryGLSL`), with:
 * @param {{ centre: [number, number], reach: number }} options.map - The square it covers: its middle at world X and Z, and metres to its
 *   sides. Past them the country goes on mirrored.
 * @returns {{ uniforms: { uWildMap: { value: THREE.Texture }, uWildGrain: { value: THREE.Texture } }, drawWith: (material: THREE.Material) => void, dispose: () => void }}
 *   `uniforms` are the ground shader's; `drawWith` has the map drawn just before `material` first is.
 */
export function createWildCountryMap(options) {
  const layers = {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.MirroredRepeatWrapping,
      wrapT: THREE.MirroredRepeatWrapping,
    },
    target = new THREE.WebGLArrayRenderTarget(WILD_MAP_POINTS, WILD_MAP_POINTS, 3, layers);
  target.texture.name = 'wild country';
  const grain = grainTexture(options.worldSeed);
  let drawn = false;
  function draw(renderer) {
    // the other layers are drawn from the first, which they cannot read out of the texture they are drawn into
    const slow = new THREE.WebGLArrayRenderTarget(WILD_MAP_POINTS, WILD_MAP_POINTS, 1, layers),
      programs = [
        [wildCountryMapGLSL(options), slow, 0],
        [wildCountryMapGLSL(options), target, 0],
        [wildCountryDrawnGLSL(options), target, 1],
        [wildCountryDrawnGLSL(options, WILD_MAP_NEAR), target, 2],
      ],
      plane = new THREE.PlaneGeometry(2, 2),
      camera = new THREE.Camera(),
      previous = renderer.getRenderTarget(),
      face = renderer.getActiveCubeFace(),
      mip = renderer.getActiveMipmapLevel(),
      { autoClear } = renderer,
      { autoUpdate } = renderer.shadowMap;
    drawn = true;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      for (const [fragmentShader, into, layer] of programs) {
        const material = new THREE.ShaderMaterial({
            vertexShader: VERTEX,
            fragmentShader,
            uniforms: { uWildMap: { value: into === slow ? null : slow.texture }, uWildGrain: { value: grain } },
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
          }),
          sheet = new THREE.Mesh(plane, material),
          scene = new THREE.Scene();
        sheet.frustumCulled = false;
        scene.add(sheet);
        renderer.setRenderTarget(into, layer);
        renderer.render(scene, camera);
        material.dispose();
      }
    } finally {
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = autoUpdate;
      renderer.setRenderTarget(previous, face, mip);
      plane.dispose();
      slow.dispose();
    }
  }
  return {
    uniforms: { uWildMap: { value: target.texture }, uWildGrain: { value: grain } },
    drawWith(material) {
      const before = material.onBeforeRender;
      material.onBeforeRender = function drawMapFirst(renderer, ...rest) {
        if (!drawn) draw(renderer);
        material.onBeforeRender = before;
        before.call(this, renderer, ...rest);
      };
    },
    dispose() {
      target.dispose();
      grain.dispose();
    },
  };
}
