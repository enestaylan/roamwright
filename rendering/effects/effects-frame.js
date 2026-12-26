/**
 * Per-frame particle effects driver: synchronises sky, sun, fog, and wind uniforms for particle shaders, runs the effect-site
 * schedule (`createSiteSchedule`), applies camera shake (`shakeCamera`), runs optional post-step hooks (e.g. smoke shadows), and
 * flushes the additive and alpha particle pools. Zero per-frame allocations.
 *
 * ```js
 * const pools = { uniforms, emitters, schedule, sites, fx, flush },
 *   sky = { camera, wind, env, sun, hemi, fogDensity: () => 0.0004, elapsed: () => seconds },
 *   place = { spaceId: () => 'world', groundOfSite: () => heightAt, qualityFx: () => 1, hearthShare: () => 1 },
 *   updateEffects = createEffectsFrame({ ...pools, ...sky, ...place });
 * updateEffects(1 / 60);
 * ```
 *
 * @level part
 * @need smoke, fires and mist driven once a frame by the sky and the wind
 * @module
 */

import { shakeCamera } from './particle-emitters.js';

/**
 * Copies the current frame's clock, fog, daylight, sun, hemisphere, and wind values into a particle system's uniform map.
 *
 * @param {object} uniforms Particle uniform table (`uTime`, `uFog`, `uFogD`, `uLight`, `uSunW`, `uSunC`, `uSkyC`, `uGndC`, `uWind`).
 * @param {object} frame
 * @param {number} frame.elapsed World clock in seconds.
 * @param {import('three').Color} frame.fogColor Fog colour.
 * @param {number} frame.fogDensity Exponential fog density.
 * @param {number} frame.day Daylight share in `[0, 1]`.
 * @param {import('three').Vector3} frame.lightDir Unit direction toward the primary light.
 * @param {import('three').Color} frame.sunColor Direct light colour.
 * @param {number} frame.sunIntensity Direct light intensity scalar.
 * @param {import('three').Color} frame.skyColor Hemisphere sky colour.
 * @param {import('three').Color} frame.groundColor Hemisphere ground bounce colour.
 * @param {number} frame.ambientIntensity Ambient hemisphere intensity scalar.
 * @param {number} frame.windX Wind unit x direction.
 * @param {number} frame.windZ Wind unit z direction.
 * @param {number} frame.windSpeed Wind speed in metres per second.
 */
export function syncEffectsUniforms(
  uniforms,
  {
    elapsed,
    fogColor,
    fogDensity,
    day,
    lightDir,
    sunColor,
    sunIntensity,
    skyColor,
    groundColor,
    ambientIntensity,
    windX,
    windZ,
    windSpeed,
  },
) {
  uniforms.uTime.value = elapsed;
  uniforms.uFog.value.copy(fogColor);
  uniforms.uFogD.value = fogDensity;
  uniforms.uLight.value = 0.22 + 0.78 * day;
  uniforms.uSunW.value.copy(lightDir);
  uniforms.uSunC.value.copy(sunColor).multiplyScalar(sunIntensity);
  uniforms.uSkyC.value.copy(skyColor).multiplyScalar(ambientIntensity);
  uniforms.uGndC.value.copy(groundColor).multiplyScalar(ambientIntensity);
  uniforms.uWind.value.set(windX * windSpeed, windZ * windSpeed);
}

/**
 * Builds the per-frame effects tick that updates particle uniforms, dispatches nearby effect sites into the particle emitters,
 * shakes the camera, runs an optional `after` callback, and flushes the particle pools.
 *
 * @param {object} options
 * @param {object} options.uniforms Particle uniforms (`uTime`, `uFog`, `uFogD`, `uLight`, `uSunW`, `uSunC`, `uSkyC`, `uGndC`, `uWind`).
 * @param {{ mist: Function, smoke: Function, fire: Function }} options.emitters Emitters created by `createParticleEmitters`.
 * @param {{ run: Function }} options.schedule Site scheduler created by `createSiteSchedule`.
 * @param {object[]} options.sites World effect sites list.
 * @param {{ add: object, alpha: object, shake: number, shakeT: number, shakeDur: number, off: import('three').Vector3 }} options.fx Shared particle pools and camera shake state.
 * @param {(pool: object) => void} options.flush Flushes a particle pool to the GPU.
 * @param {{ position: import('three').Vector3 }} options.camera Viewer camera.
 * @param {{ x: number, z: number, speed: number }} options.wind Wind state.
 * @param {{ fog: import('three').Color, day: number, lightDir: import('three').Vector3, ambIntensity: number }} options.env Environment state.
 * @param {{ color: import('three').Color, intensity: number }} options.sun Sun directional light.
 * @param {{ color: import('three').Color, groundColor: import('three').Color }} options.hemi Hemisphere light.
 * @param {() => number} options.fogDensity Current scene fog density getter.
 * @param {() => number} options.elapsed World clock getter in seconds.
 * @param {() => string} options.spaceId Current space id getter.
 * @param {() => (x: number, z: number) => number} options.groundOfSite Returns the ground height sampler for the active space.
 * @param {() => number} options.qualityFx Current particle rate multiplier getter.
 * @param {() => number} options.hearthShare Share of hearth sites active at the current hour in `[0, 1]`.
 * @param {number} [options.shakeReach=0.18] Camera shake displacement scale in metres per unit strength.
 * @param {(() => void) | null} [options.after=null] Optional post-shake hook (e.g. smoke shadow update).
 * @returns {(dt: number) => void}
 */
export function createEffectsFrame({
  uniforms,
  emitters,
  schedule,
  sites,
  fx,
  flush,
  camera,
  wind,
  env,
  sun,
  hemi,
  fogDensity,
  elapsed,
  spaceId,
  groundOfSite,
  qualityFx,
  hearthShare,
  shakeReach = 0.18,
  after = null,
}) {
  const send = site =>
    site.type === 'mist'
      ? emitters.mist(site, groundOfSite(), env.day, fx.alpha)
      : site.type === 'smoke'
        ? emitters.smoke(site, fx.alpha)
        : emitters.fire(site, fx.add, fx.alpha);

  const frame = {
    elapsed: 0,
    fogColor: env.fog,
    fogDensity: 0,
    day: 0,
    lightDir: env.lightDir,
    sunColor: sun.color,
    sunIntensity: 0,
    skyColor: hemi.color,
    groundColor: hemi.groundColor,
    ambientIntensity: 0,
    windX: 0,
    windZ: 0,
    windSpeed: 0,
  };

  return function updateEffectsFrame(dt) {
    frame.elapsed = elapsed();
    frame.fogColor = env.fog;
    frame.fogDensity = fogDensity();
    frame.day = env.day;
    frame.lightDir = env.lightDir;
    frame.sunColor = sun.color;
    frame.sunIntensity = sun.intensity;
    frame.skyColor = hemi.color;
    frame.groundColor = hemi.groundColor;
    frame.ambientIntensity = env.ambIntensity;
    frame.windX = wind.x;
    frame.windZ = wind.z;
    frame.windSpeed = wind.speed;
    syncEffectsUniforms(uniforms, frame);
    schedule.run(sites, spaceId(), camera.position.x, camera.position.z, dt, qualityFx(), hearthShare(), send);
    shakeCamera(fx, camera.position, dt, shakeReach);
    if (after) after();
    flush(fx.add);
    flush(fx.alpha);
  };
}
