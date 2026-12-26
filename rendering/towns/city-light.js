/**
 * The light of a town of today: a clear day, a wet one and a night, each with its sky, its sun and what the panes mirror.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   light = createCityLight({ scene, renderer, noise: createNoise(5), uniforms, glassUniforms: cityGlassUniforms(uniforms, null) });
 * light.set({ rain: false, night: true });
 * light.follow(camera); // each frame
 * ```
 *
 * @level world
 * @need the light of a town of today: a clear day, a wet one, a night
 * @module
 */

import * as THREE from 'three';
import { awakeAt } from './city-glass.js';
import { createDaylightSky } from '../sky/daylight-sky.js';

const SUN = [-0.62, 0.62, 0.48]; // the way to the sun by day

const LAND_ENDS = 0.14; // the sine of the angle under the horizon at which one still sees over the land's end, from the height of its towers

const HOURS = {
  day: {
    sky: {
      zenith: [0.24, 0.42, 0.64],
      horizon: [0.74, 0.81, 0.86],
      ground: [0.42, 0.41, 0.38],
      cloudCover: 0.5,
      cloudColor: [0.98, 0.97, 0.95],
      sunGlow: [1, 0.88, 0.68],
    },
    sun: 0xffeeda,
    strength: 4.6,
    ambient: 1.25,
    haze: 0.0009,
    daylight: [0.8, 0.86, 0.92],
    facing: [0.24, 0.21, 0.18],
    exposure: 1.08,
  },
  rain: {
    sky: {
      zenith: [0.46, 0.49, 0.52],
      horizon: [0.6, 0.625, 0.645],
      ground: [0.32, 0.32, 0.31],
      cloudColor: [0.56, 0.58, 0.6],
      cloudCover: 0.3,
      sunGlow: [0.12, 0.12, 0.12],
    },
    sun: 0xdfe6ee,
    strength: 0.45,
    ambient: 1.35,
    haze: 0.0034,
    daylight: [0.5, 0.54, 0.58],
    facing: [0.12, 0.115, 0.11],
    exposure: 1.55,
  },
  night: {
    sky: {
      zenith: [0.045, 0.065, 0.13],
      horizon: [0.2, 0.18, 0.21],
      ground: [0.03, 0.03, 0.035],
      cloudColor: [0.17, 0.155, 0.18],
      cloudCover: 0.5,
      sunGlow: [0.05, 0.05, 0.07],
    },
    sun: 0x8fa6d8,
    strength: 0.16,
    ambient: 2.6,
    haze: 0.0016,
    daylight: [0.012, 0.015, 0.024],
    facing: [0.02, 0.017, 0.016],
    exposure: 1.2,
  },
};

/**
 * Lights a town.
 *
 * @param {object} o
 * @param {THREE.Scene} o.scene The scene.
 * @param {THREE.WebGLRenderer} o.renderer The renderer.
 * @param {object} o.noise Seeded noise (`createNoise`).
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} o.uniforms What the town's surfaces share.
 * @param {ReturnType<typeof import('./city-glass.js').cityGlassUniforms>} o.glassUniforms What its windows share.
 * @returns {{ way: THREE.Vector3, sun: THREE.DirectionalLight, set: (hour: { rain: boolean, night: boolean }) => object, tell: (hour: number) => void, follow: (camera: THREE.Camera) => boolean }} `way` leads to the sun; `set` changes the
 *   hour and returns what the river needs of it; `tell` says what time it is, hours, past midnight 24 and over, by which windows go on and off; `follow` keeps the shadows round what is looked at, and is true when they were drawn anew.
 */
export function createCityLight({ scene, renderer, noise, uniforms, glassUniforms }) {
  const pmrem = new THREE.PMREMGenerator(renderer),
    way = new THREE.Vector3(...SUN).normalize(),
    middle = new THREE.Vector3(1e9, 0, 0),
    ahead = new THREE.Vector3(),
    { sun, hemi } = createDaylightSky({ scene, renderer, noise, sky: false, shadowMapSize: 4096, normalBias: 0.06, fogDensity: 0.001 }),
    kept = new Map();
  hemi.intensity = 0;
  scene.add(sun.target);
  renderer.shadowMap.autoUpdate = false;
  let radius = 0;

  const skyOf = name => {
    if (!kept.has(name)) {
      const holder = new THREE.Scene(),
        { sky } = createDaylightSky({
          scene: holder,
          noise,
          sky: { ...HOURS[name].sky, groundFrom: LAND_ENDS, sunDir: SUN, width: 1024, height: 512 },
          castShadow: false,
        });
      kept.set(name, { sky, light: pmrem.fromEquirectangular(sky).texture });
    }
    return kept.get(name);
  };

  return {
    way,
    sun,
    set({ rain, night }) {
      const name = night ? 'night' : rain ? 'rain' : 'day',
        hour = HOURS[name],
        { sky, light } = skyOf(name);
      scene.background = sky;
      scene.environment = light;
      scene.environmentIntensity = hour.ambient;
      // what is far off is lost in the colour the sky has at its foot, or the ground's own edge stands against it
      scene.fog.color.setRGB(...hour.sky.horizon, THREE.SRGBColorSpace);
      scene.fog.density = hour.haze * (night && rain ? 2 : 1);
      sun.color.set(hour.sun);
      sun.intensity = hour.strength;
      renderer.toneMappingExposure = hour.exposure;
      uniforms.uWet.value = rain ? 1 : 0;
      uniforms.uNight.value = night ? 1 : 0;
      glassUniforms.uSkyMap.value = sky;
      glassUniforms.uDaylight.value = hour.daylight;
      glassUniforms.uFacing.value = hour.facing;
      return {
        sun: way,
        colour: sun.color.clone().multiplyScalar(hour.strength * 0.3),
        horizon: hour.sky.horizon,
        zenith: hour.sky.zenith,
        rain: rain ? 1 : 0,
      };
    },
    tell(hour) {
      glassUniforms.uHour.value = hour;
      glassUniforms.uAwake.value = awakeAt(hour);
    },
    follow(camera) {
      const reach = THREE.MathUtils.clamp(90 + camera.position.y * 2.4, 100, 420);
      camera.getWorldDirection(ahead);
      ahead.y = 0;
      ahead
        .normalize()
        .multiplyScalar(reach * 0.62)
        .add(camera.position);
      ahead.y = 0;
      if (ahead.distanceTo(middle) < reach * 0.12 && Math.abs(reach - radius) < reach * 0.1) return false;
      middle.copy(ahead);
      radius = reach;
      sun.target.position.copy(middle);
      sun.position.copy(way).multiplyScalar(600).add(middle);
      sun.target.updateMatrixWorld();
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 40, far: 1300 });
      sun.shadow.camera.updateProjectionMatrix();
      // a texel of the shadow is wider the farther it reaches, and must not shade the face it lies on
      sun.shadow.normalBias = 0.03 + ((2 * reach) / sun.shadow.mapSize.x) * 1.7;
      return true;
    },
  };
}
