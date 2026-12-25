/**
 * Procedural equirectangular sky panoramas and a one-call daylight sky facade that sets up
 * background sky texture, directional sun light with shadows, hemisphere fill, and exponential fog.
 *
 * ```js
 * const { sun, lightDir } = createDaylightSky({ scene, renderer, seed: 7 });
 * sun.position.set(-40, 60, 30);
 * ```
 *
 * @level world
 * @need a sky, a sun with shadows, and haze
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { RENDER_LAYERS } from '../gpu/context.js';

/**
 * Wraps an RGBA pixel buffer into an equirectangular sky `THREE.DataTexture`.
 *
 * @param {Uint8Array} pixels Flat RGBA bytes (`width * height * 4`).
 * @param {number} width Texture width in pixels.
 * @param {number} height Texture height in pixels.
 * @returns {THREE.DataTexture}
 */
export function createSkyTexture(pixels, width, height) {
  const sky = new THREE.DataTexture(pixels, width, height);
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.minFilter = sky.magFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  return sky;
}

/**
 * Paints an equirectangular sky `THREE.DataTexture` with horizon-to-zenith gradient, wispy high
 * clouds, sun glow, and optional stars for dusk or night skies.
 *
 * @param {{ fbm: Function, vnoise: Function }} [noise] Seeded noise generator (`createNoise`); defaults to `createNoise(42)`.
 * @param {object} [options]
 * @param {[number, number, number]} [options.zenith=[0.27, 0.49, 0.72]] Linear-range zenith sky tint.
 * @param {[number, number, number]} [options.horizon=[0.82, 0.86, 0.84]] Horizon sky tint.
 * @param {[number, number, number]} [options.ground=[0.55, 0.56, 0.5]] Below-horizon tint.
 * @param {number} [options.groundFrom=0] The sine of the angle under the horizon at which the ground's tint begins to come in: above 0 where
 *   the land ends before the horizon and is to be lost in its haze.
 * @param {[number, number, number]} [options.cloudColor=[0.99, 0.95, 0.87]] High-cloud veil tint.
 * @param {[number, number, number]} [options.sunGlow=[1.0, 0.84, 0.58]] Solar halo tint.
 * @param {[number, number, number]} [options.sunDir=[-0.72, 0.28, -0.63]] Direction toward the sun or moon.
 * @param {number} [options.cloudCover=0.53] Cloud noise threshold in `[0, 1]`.
 * @param {number} [options.stars=0] Starfield brightness multiplier (`0` disables stars).
 * @param {number} [options.width=512] Panorama width in pixels.
 * @param {number} [options.height=256] Panorama height in pixels.
 * @returns {THREE.DataTexture}
 */
export function createSkyPanorama(
  noise = createNoise(42),
  {
    zenith = [0.27, 0.49, 0.72],
    horizon = [0.82, 0.86, 0.84],
    ground = [0.55, 0.56, 0.5],
    groundFrom = 0,
    cloudColor = [0.99, 0.95, 0.87],
    sunGlow = [1.0, 0.84, 0.58],
    sunDir = [-0.72, 0.28, -0.63],
    cloudCover = 0.53,
    stars = 0,
    width = 512,
    height = 256,
  } = {},
) {
  const pixels = new Uint8Array(width * height * 4);
  const sun = new THREE.Vector3(...sunDir).normalize();
  for (let y = 0; y < height; y++) {
    const lat = Math.PI * ((y + 0.5) / height - 0.5);
    const up = Math.sin(lat),
      ring = Math.cos(lat);
    const skyMix = THREE.MathUtils.smoothstep(up, -0.04, 0.74);
    const belowMix = THREE.MathUtils.smoothstep(-up, groundFrom, groundFrom + 0.35);
    for (let x = 0; x < width; x++) {
      const lon = 2 * Math.PI * ((x + 0.5) / width - 0.5);
      const ex = ring * Math.cos(lon),
        ez = ring * Math.sin(lon);
      const air = Math.max(0.09, up);
      const cNoise = noise.fbm((ex / air) * 1.25, (ez / air) * 2.4, 4, 71);
      const veil = THREE.MathUtils.smoothstep(cNoise, cloudCover, cloudCover + 0.24) * THREE.MathUtils.smoothstep(up, 0.01, 0.16);
      const sd = Math.max(0, ex * sun.x + up * sun.y + ez * sun.z);
      const glow = Math.pow(sd, 18) * 0.26 + Math.pow(sd, 140) * 0.65;
      let red = horizon[0] + (zenith[0] - horizon[0]) * skyMix;
      let green = horizon[1] + (zenith[1] - horizon[1]) * skyMix;
      let blue = horizon[2] + (zenith[2] - horizon[2]) * skyMix;
      if (up < 0) {
        red += (ground[0] - red) * belowMix;
        green += (ground[1] - green) * belowMix;
        blue += (ground[2] - blue) * belowMix;
      }
      red = red * (1 - veil) + cloudColor[0] * veil + sunGlow[0] * glow;
      green = green * (1 - veil) + cloudColor[1] * veil + sunGlow[1] * glow;
      blue = blue * (1 - veil) + cloudColor[2] * veil + sunGlow[2] * glow;
      if (stars > 0 && up > 0.05) {
        const twinkle = noise.vnoise(ex * 95 + 11, ez * 95 + up * 73, 19);
        if (twinkle > 0.945) {
          const s = ((twinkle - 0.945) / 0.055) * stars * THREE.MathUtils.smoothstep(up, 0.05, 0.3) * (1 - veil);
          red += s * 0.9;
          green += s * 0.94;
          blue += s;
        }
      }
      const i = (y * width + x) * 4;
      pixels[i] = Math.min(255, Math.max(0, Math.round(red * 255)));
      pixels[i + 1] = Math.min(255, Math.max(0, Math.round(green * 255)));
      pixels[i + 2] = Math.min(255, Math.max(0, Math.round(blue * 255)));
      pixels[i + 3] = 255;
    }
  }
  return createSkyTexture(pixels, width, height);
}

/**
 * Sets up a daylight sky backdrop, directional sun light with shadow frustum, hemisphere ambient
 * fill, and exponential distance fog on `scene` in one call.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene Scene receiving background, fog, sun, and hemisphere light.
 * @param {THREE.WebGLRenderer} [options.renderer] Optional renderer whose shadow map is enabled and configured.
 * @param {{ fbm: Function, vnoise: Function }} [options.noise] Seeded noise for the sky panorama; defaults to `createNoise(seed)`.
 * @param {number} [options.seed=42] Fallback seed when `noise` is not provided.
 * @param {object|THREE.Texture|false} [options.sky={}] Options passed to `createSkyPanorama`, a prebuilt `THREE.Texture`, or `false` to skip `scene.background`.
 * @param {[number, number, number]} [options.sunPosition=[-65, 38, 48]] World position of the directional sun light (metres).
 * @param {number} [options.sunColor=0xffe2b8] Directional sun light colour (sRGB hex).
 * @param {number} [options.sunIntensity=2.6] Directional sun light intensity.
 * @param {number} [options.skyColor=0xddeaf5] Hemisphere sky colour (sRGB hex).
 * @param {number} [options.groundColor=0x6b6752] Hemisphere ground bounce colour (sRGB hex).
 * @param {number} [options.hemiIntensity=1.25] Hemisphere light intensity.
 * @param {boolean} [options.castShadow=true] Whether the directional sun casts shadows.
 * @param {number} [options.shadowRadius=70] Half-extent of the orthographic shadow frustum (metres).
 * @param {number} [options.shadowFar=240] Far plane of the orthographic shadow frustum (metres).
 * @param {number} [options.shadowMapSize=2048] Shadow map resolution in pixels (square).
 * @param {number} [options.normalBias=0.045] Shadow normal bias (metres).
 * @param {boolean} [options.staticShadows=false] When true, renders the shadow map once instead of every frame.
 * @param {number} [options.fogColor=0xd4ded9] Exponential fog colour (sRGB hex).
 * @param {number} [options.fogDensity=0.002] Exponential fog density (`0` omits fog).
 * @returns {{ sky: THREE.Texture|null, sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, fog: THREE.FogExp2|null, lightDir: THREE.Vector3, dispose: () => void }}
 */
export function createDaylightSky({
  scene,
  renderer = null,
  noise = null,
  seed = 42,
  sky: skyOptions = {},
  sunPosition = [-65, 38, 48],
  sunColor = 0xffe2b8,
  sunIntensity = 2.6,
  skyColor = 0xddeaf5,
  groundColor = 0x6b6752,
  hemiIntensity = 1.25,
  castShadow = true,
  shadowRadius = 70,
  shadowFar = 240,
  shadowMapSize = 2048,
  normalBias = 0.045,
  staticShadows = false,
  fogColor = 0xd4ded9,
  fogDensity = 0.002,
} = {}) {
  let sky = null;
  let ownsSky = false;
  if (skyOptions && skyOptions.isTexture) {
    sky = skyOptions;
    scene.background = sky;
  } else if (skyOptions !== false) {
    sky = createSkyPanorama(noise ?? createNoise(seed), skyOptions);
    ownsSky = true;
    scene.background = sky;
  }

  let fog = null;
  if (fogDensity > 0) {
    fog = new THREE.FogExp2(fogColor, fogDensity);
    scene.fog = fog;
  }

  if (renderer && castShadow) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  const hemi = new THREE.HemisphereLight(skyColor, groundColor, hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.set(...sunPosition);
  sun.castShadow = castShadow;
  if (castShadow) {
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    Object.assign(sun.shadow.camera, {
      left: -shadowRadius,
      right: shadowRadius,
      top: shadowRadius,
      bottom: -shadowRadius,
      near: 1,
      far: shadowFar,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.camera.layers.enable(RENDER_LAYERS.unmirrored);
    sun.shadow.camera.layers.enable(RENDER_LAYERS.shadowOnly);
    sun.shadow.normalBias = normalBias;
  }
  scene.add(sun);

  if (renderer && castShadow && staticShadows) {
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }

  const lightDir = sun.position.clone().normalize();

  function dispose() {
    if (ownsSky && sky) sky.dispose();
    scene.remove(sun, hemi);
    sun.dispose();
    hemi.dispose();
  }

  return { sky, sun, hemi, fog, lightDir, dispose };
}
