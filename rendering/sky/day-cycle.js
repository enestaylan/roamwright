/**
 * Full day/night lighting driver: advances the world clock and lunar age, positions the sun and moon,
 * blends sky, fog, hemisphere, cloud, and ground-lift lighting across hours and weather, updates the
 * sky dome and PMREM environment probe, and tracks a texel-snapped directional shadow frustum.
 *
 * ```js
 * const day = createDayCycle({ scene, camera, palette: { clearZen: [0.06, 0.12, 0.24], viewZen: [0.04, 0.18, 1.1] } });
 * ```
 *
 * @level world
 * @need a day that goes round: sun, moon, haze and shadow
 * @module
 */

import * as THREE from 'three';
import { acesToColor, luminanceOf } from '../../math/numbers/color.js';
import { approachPhase } from '../../math/numbers/periodic.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { sampleAtmosphereHorizon } from './atmosphere.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { DEFAULT_DAY_CYCLE, DEFAULT_DAY_SPACE, DEFAULT_DAY_STATE, createDayCycleState, resolveSkyPalette } from './day-cycle-defaults.js';
import { createDayHaze, createSunMoonCycle, moonShine } from './daylight.js';
import { layOwnLight, layOwnSky } from './own-sky.js';
import { createFogFarClipper, flightFogDensity } from './fog-far.js';
import { horizonDip, layRidges, spaceRidges } from './far-ridges.js';
import { SKY_MEAN, setReturnedLight } from '../materials/returned-light.js';
import { createDayShadowController } from '../shadows/shadow-alignment.js';
import { updateMatteEnvironment } from '../materials/surface-light.js';
import { createFireGlow } from './fire-glow.js';
import { createGroundRadiance } from './ground-radiance.js';
import { createTwilight } from './twilight.js';

const wrapped = value => value - Math.floor(value);

/**
 * Creates a self-contained day/night atmosphere, light, fog, cloud, and shadow driver bound to a Three.js scene.
 * All scratch vectors, colours, and parameter bags are pre-allocated once so `update(dt)` allocates nothing per frame.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene Scene receiving the hemisphere, sun/moon, and optional under-glow lights.
 * @param {THREE.Camera} options.camera Viewer camera used for shadow following, haze height, and horizon sampling.
 * @param {THREE.WebGLRenderer | { toneMappingExposure: number }} [options.renderer] Renderer supplying `toneMappingExposure` when tone-mapping fog directly.
 * @param {THREE.ShaderMaterial | null} [options.skyMaterial=null] Sky material from `createSky`.
 * @param {{ update: Function } | null} [options.skyPMREM=null] Incremental PMREM probe from `createSkyPMREM`.
 * @param {object | null} [options.surfaceUniforms=null] Shared surface uniform bag (`uSunLight`, `uNightSky`, `uGroundLift`, `uHorizonLight`, `uSky`, `uDamp`, `uDust`).
 * @param {(env: object, dt: number, hour: number) => void} [options.weather] Optional per-frame weather stepper updating `env.wet`, `env.rain`, `env.damp`, `env.dust`, `env.mist`, `env.cloud`.
 * @param {object} [options.clouds] Cloud field/dome hooks (`overhead`, `place`, `updateDome`, `getWindDrift`) and thresholds (`sheetSpan`, `lift`, `closedSky`, `fewer`, `sun`, `dusk`, `moon`, `lastSun`, `dustHides`, `turned`).
 * @param {object} [options.haze] Height-haze hooks (`setHaze`, `setMist`, `setClip`) and parameters (`fixedHeight`, `followSeconds`, `cutDistance`, `fogDensity`, `dustThick`, `nearFree`, `dawnHaze`).
 * @param {object} [options.clock] Clock settings (`start`, `startDay`, `dayLength`, `nightRate`, `clockTurn`, `sceneGlide`, `lunarMonth`).
 * @param {object} [options.orbit] Sun/moon orbital geometry (`sunRise`, `sunOffset`, `sunTilt`, `moonEast`, `moonRise`, `moonOffset`, `moonTilt`).
 * @param {Record<string, [number, number, number] | THREE.Color>} [options.palette] Linear RGB sky, light, overcast, and dust colours.
 *   Under a high sun, shade and reflections blend toward `clearZen` and `clearHor`, the visible sky and haze toward `viewZen` and `viewHor`.
 *   A chosen day colour covers both unless given a separate clear or view colour.
 * @param {object} [options.lighting] Light intensities and indoor scaling (`sunStrength`, `moonStrength`, `moonDark`, `moonBlue`, `twilightFill`, `noonLight`, `fullMoonNight`, `roomNight`, `roomBounce`, `roomUnshadedSun`, `sceneNightAmbient`, `groundReturn`: the share of the skylight that comes back under a high sun from the sunlit ground; `groundGives`: the share of its own light a sunlit ground gives back, against the brightness of its bounce colour).
 * @param {number} [options.lighting.groundShade=0.6] How much of the high sun the ground loses in shadow. Sets the shade in the probe and the local loss of reflected light on walls (`env.groundLoss`).
 * @param {number} [options.lighting.clearBounce=0.42] Fraction of the drop in sky radiance under a clear sun returned as diffuse light from lit surroundings. Set to zero in open country with no bounce.
 * @param {object} [options.twilight] Twilight shaping after sunset and before sunrise (twilight.js `DEFAULT_TWILIGHT`).
 * @param {object} [options.shadow] Directional shadow frustum settings (`range`, `near`, `far`, `distance`, `mapSize`, `bias`, `normalBias`, `focusStep`, `every`, `dirStep`, `stillness`).
 * @param {{ strength: number, seed: number, scale: number, mist: number, tint: [number, number, number] } | null} [options.defaultRidges] Fallback far-ridge silhouette descriptor for non-flyable open spaces.
 * @param {() => object} [options.getSpace] Returns the active space/region descriptor (`flyable`, `ground`, `water`, `waterLevel`, `env`, `weather`, `cx`, `cz`, `rim`, `hazeFloor`, `ceiling`, `flightRoom`).
 *   A flyable space with dense ground mist and clear upper air can specify `hazeFloor` (0..1) to override the upper-air haze share.
 *   A space's `env.sky` (own-sky.js's OwnSky) lays a sky of its own over the hour's: an otherworld's grey air, golden glare or green deep.
 * @param {() => { mode?: string, elapsed?: number, frame?: number }} [options.getState] Returns the viewer state (`mode`, `elapsed`, `frame`).
 * @param {(space: object, enclosed: boolean) => object | null} [options.getRidges] Optional override returning the active ridge descriptor for a space.
 * @returns {{
 *   env: object,
 *   sun: THREE.DirectionalLight,
 *   hemi: THREE.HemisphereLight,
 *   glow: THREE.DirectionalLight,
 *   shadowCfg: { range: number, far: number, every: number, nightEvery: number, dirStep: number, stillness: number, focus: { x: number, z: number, r: number, frame: number } },
 *   fitShadowCamera: (range?: number) => void,
 *   openLight: () => number,
 *   update: (dt: number) => void,
 *   dispose: () => void,
 *   SUN_STRENGTH: number,
 *   NOON_LIGHT: number
 * }}
 */
export function createDayCycle({
  scene,
  camera,
  renderer = null,
  skyMaterial = null,
  skyPMREM = null,
  surfaceUniforms = null,
  weather = null,
  clouds = {},
  haze = {},
  clock = {},
  orbit = {},
  palette = {},
  lighting = {},
  shadow = {},
  twilight = {},
  defaultRidges = DEFAULT_DAY_CYCLE.defaultRidges,
  getSpace = () => DEFAULT_DAY_SPACE,
  getState = () => DEFAULT_DAY_STATE,
  getRidges = null,
} = {}) {
  const clockCfg = { ...DEFAULT_DAY_CYCLE.clock, ...clock };
  const orbitCfg = { ...DEFAULT_DAY_CYCLE.orbit, ...orbit };
  const lightCfg = { ...DEFAULT_DAY_CYCLE.lighting, ...lighting };
  const cloudCfg = { ...DEFAULT_DAY_CYCLE.clouds, ...clouds };
  const hazeCfg = { ...DEFAULT_DAY_CYCLE.haze, ...haze };
  const shadowInit = { ...DEFAULT_DAY_CYCLE.shadow, ...shadow };
  const sky = resolveSkyPalette(palette);
  // As the air clears, the surroundings in direct sun still scatter light into shade. The hemisphere
  // light takes irradiance (pi times mean radiance), leaving the sky and its reflections clear.
  const lostSky = (luminanceOf(sky.dayZen) + luminanceOf(sky.dayHor) - luminanceOf(sky.clearZen) - luminanceOf(sky.clearHor)) / 2;
  const clearBounce = Math.PI * Math.max(0, lostSky) * lightCfg.clearBounce;
  const env = createDayCycleState(clockCfg);
  const { update: layTwilight } = createTwilight(sky, twilight);

  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x6b5c48, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowInit.mapSize, shadowInit.mapSize);
  sun.shadow.bias = shadowInit.bias;
  sun.shadow.normalBias = shadowInit.normalBias;
  sun.shadow.camera.layers.enable(RENDER_LAYERS.unmirrored);
  sun.shadow.camera.layers.enable(RENDER_LAYERS.shadowOnly);
  scene.add(sun);
  scene.add(sun.target);

  const { light: glow, burn } = createFireGlow(scene);

  const wholeFar = camera.far, // as the world set it: scenes and the fog draw it in
    fogFar = createFogFarClipper(camera);
  const {
    shadowCfg,
    fitShadowCamera,
    detectClockJump,
    update: updateShadow,
    direction: shadowDir,
  } = createDayShadowController({ sun, camera, config: shadowInit });
  env.shadowDir = shadowDir;
  const updateHaze = createDayHaze(hazeCfg, camera);
  const positionLights = createSunMoonCycle({
    month: clockCfg.lunarMonth,
    sunRise: orbitCfg.sunRise,
    sunOffset: orbitCfg.sunOffset,
    sunTilt: orbitCfg.sunTilt,
    moonEast: orbitCfg.moonEast,
    moonRise: orbitCfg.moonRise,
    moonOffset: orbitCfg.moonOffset,
    moonTilt: orbitCfg.moonTilt,
  });

  // Pre-allocated scratch objects reused every frame.
  const _ov = new THREE.Color();
  const _bounce = new THREE.Color();
  const _height = new THREE.Color(); // the sky overhead as windows have it
  const _returned = new THREE.Vector4();
  const ground = createGroundRadiance(lightCfg);
  env.groundLoss = ground.loss;
  const _groundNow = {
    closed: 0,
    laid: hemi.groundColor,
    returned: _returned,
    colour: _bounce,
    horizon: env.horizon,
    zenith: env.zenith,
    light: 0,
    openSun: 0,
    high: 0,
  };
  const _matteNow = { scale: 1, day: 0, indoor: null, returned: _returned, glow: ground.sunlit };
  const _lookDir = new THREE.Vector3();
  const _atmosParams = {
    sunDir: env.sunDir,
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    sunCol: env.sunCol,
    day: 1,
    low: 0,
    dusk: 0,
  };
  const _hazeAtmos = {
    glow: null,
    glowDir: null,
    directExposure: 0,
    day: 1,
    low: 0,
    dusk: 0,
    dust: 0,
    closed: 0,
    nearFree: hazeCfg.nearFree,
    floor: null,
  };
  const _pmremParams = {
    elapsedSeconds: 0,
    zenith: env.zenith,
    horizon: env.horizon,
    sunDir: env.sunDir,
    cloud: 0,
    wet: 0,
    dust: 0,
    bounceColor: ground.sunlit,
    shadeColor: ground.shaded,
    returnedLight: _returned,
    indoorColor: null,
    indoorBlend: 0,
  };

  function veilSky(night, zenith, horizon, day, above, across, strength) {
    _ov.copy(night).lerp(zenith, day).multiplyScalar(strength);
    env.zenith.lerp(_ov, above);
    _height.lerp(_ov, above);
    _atmosParams.zenith.lerp(_ov, above);
    _ov.copy(night).lerp(horizon, day).multiplyScalar(strength);
    env.horizon.lerp(_ov, across);
    env.window.lerp(_ov, across);
    _atmosParams.horizon.lerp(_ov, across);
  }

  function reachedClockHour() {
    env.goal = -1;
  }

  function reachedSceneHour() {
    env.ovTarget = -1;
  }

  function adjustCloudThreshold(threshold, closed) {
    if (!cloudCfg.fewer) return threshold;
    return lerp(threshold, cloudCfg.fewer[0] * threshold + cloudCfg.fewer[1], 1 - closed);
  }

  const openLight = () => env.ambIntensity * luminanceOf(hemi.color) + sun.intensity * Math.max(0, env.lightDir.y) * luminanceOf(sun.color);

  function update(dt) {
    const space = getSpace() ?? DEFAULT_DAY_SPACE;
    const state = getState() ?? DEFAULT_DAY_STATE;
    const mode = state.mode ?? 'play';
    const elapsed = state.elapsed ?? 0;
    const frame = state.frame ?? 0;

    const overrideOn = env.override >= 0;
    const clockJumped = detectClockJump(env, space);
    const hadGlide = (env.goal >= 0 && !overrideOn) || (env.ovTarget >= 0 && overrideOn);

    if (env.goal >= 0 && env.override < 0) {
      env.time = approachPhase(env.time, env.goal, dt * clockCfg.clockTurn, reachedClockHour);
    } else if (env.flow && env.override < 0 && mode !== 'title') {
      const next = env.time + (dt / clockCfg.dayLength) * (1 + (clockCfg.nightRate - 1) * env.night);
      if (next >= 1) env.days++;
      env.time = next % 1;
    }
    if (env.ovTarget >= 0 && env.override >= 0) {
      env.override = approachPhase(env.override, env.ovTarget, dt * (env.ovPace || clockCfg.sceneGlide), reachedSceneHour);
    }
    const t = env.override >= 0 ? env.override : env.time;
    const glideEnded = hadGlide && ((overrideOn && env.ovTarget < 0) || (!overrideOn && env.goal < 0));
    if (weather) weather(env, dt, t);

    env.moonLit = positionLights(t, env.days, space.env?.moonTurn, env.sunDir, env.moonDir);
    const sy = env.sunDir.y;
    const day = (env.day = sstep(-0.12, 0.22, sy));
    const dusk = (env.dusk = Math.exp(-(sy * sy) / 0.045));
    env.night = 1 - sstep(-0.2, 0.02, sy);
    const low = (env.low = sstep(0.46, 0.05, sy) * day);
    const sundown = Math.exp(-(sy * sy) / 0.014);

    env.zenith
      .copy(sky.nightZen)
      .lerp(sky.dayZen, day)
      .lerp(sky.duskZen, sundown * 0.6);
    env.horizon
      .copy(sky.nightHor)
      .lerp(sky.dayHor, day)
      .lerp(sky.goldHor, low * 0.8)
      .lerp(sky.duskHor, dusk * 0.78 * sstep(-0.3, 0.0, sy));
    env.sunCol.copy(sky.sunLow).lerp(sky.sunNoon, sstep(0.08, 0.6, sy));
    // After sunset the sky's own light: a deep blue, lighter toward the afterglow, fading to night by astronomical twilight's
    // end. The sky, its reflection and the haze see the glow and low-sun shading the twilight leaves (skyDusk, skyLow).
    const twilight = layTwilight(sy, env.zenith, env.horizon);
    const skyDusk = dusk * twilight.duskShare;
    const skyLow = Math.max(low, twilight.arch);

    const wet = env.wet;
    const dust = env.dust;
    const indoorRoom = !!(space.env && (space.env.amb || space.env.indoor));
    const threshold = env.cloud + cloudCfg.lift;
    const closed = sstep(cloudCfg.closedSky[0], cloudCfg.closedSky[1], threshold);
    // Shade also receives light from sunlit walls and ground. Keep that softer colour in the probe
    // and on surfaces while the view looks straight into blue air.
    const high = sstep(0.35, 0.7, sy);
    const clear = indoorRoom ? 0 : high * (1 - closed) * (1 - wet) * (1 - dust);
    const own = space.env?.sky;
    _atmosParams.zenith.copy(env.zenith).lerp(sky.viewZen, clear);
    _atmosParams.horizon.copy(env.horizon).lerp(sky.viewHor, clear);
    _height.copy(env.zenith);
    env.window.copy(env.horizon);
    env.zenith.lerp(sky.clearZen, clear);
    env.horizon.lerp(sky.clearHor, clear);
    if (wet > 0) {
      const rainDark = 1 - 0.25 * env.rain;
      veilSky(sky.ovNight, sky.ovZen, sky.ovHor, day, wet * 0.85, wet * 0.85, rainDark);
    }
    if (dust > 0) {
      veilSky(sky.dustNight, sky.dustZen, sky.dustHor, day, dust * 0.9, dust * 0.95, 1);
      env.sunCol.lerp(sky.dustSun, dust * 0.7);
    }
    if (own) {
      layOwnSky(env, own, day);
      _height.copy(env.zenith);
      env.window.copy(env.horizon);
      _atmosParams.zenith.copy(env.zenith);
      _atmosParams.horizon.copy(env.horizon);
    }

    env.window.lerp(_height, SKY_MEAN);

    const ownLight = own?.followHour ? lerp(1, own.light ?? 1, day) : (own?.light ?? 1);
    const sunI = lightCfg.sunStrength * sstep(-0.04, 0.3, sy) * (1 - 0.8 * wet) * (1 - 0.62 * dust) * ownLight;
    const moonUp = sstep(-0.05, 0.25, env.moonDir.y) * moonShine(env.moonLit);
    // the moon's light tells only as the twilight's own fades: in the blue hour the sky outshines it
    const moonI = lightCfg.moonStrength * moonUp * twilight.moonShare * (1 - day) * (1 - 0.85 * wet) * (1 - 0.7 * dust) * ownLight;
    if (surfaceUniforms?.uSunLight) surfaceUniforms.uSunLight.value = sunI >= moonI ? 1 : 0;
    if (sunI >= moonI) {
      env.lightDir.copy(env.sunDir);
      sun.color.copy(env.sunCol);
      sun.intensity = sunI;
    } else {
      env.lightDir.copy(env.moonDir);
      sun.color.copy(sky.moon);
      sun.intensity = moonI;
    }

    hemi.color.copy(sky.ambNight).lerp(sky.ambDay, day).lerp(sky.ambLow, low);
    const bounce = space.env?.bounce;
    if (bounce) _bounce.setRGB(bounce[0], bounce[1], bounce[2]);
    else _bounce.copy(sky.gndDay);
    hemi.groundColor.copy(sky.gndNight).lerp(_bounce, day).lerp(sky.gndLow, low);

    let ambIntensity = lerp(0.7, 0.95, day) * (1 - 0.22 * low) + (mode === 'scene' ? lightCfg.sceneNightAmbient * (1 - day) : 0);
    ambIntensity *= lerp(lightCfg.moonDark + (1 - lightCfg.moonDark) * moonUp, 1, day);
    // the twilight sky's own soft light, which the moon's takes over as the sky darkens
    ambIntensity += lightCfg.twilightFill * twilight.under * (1 - twilight.moonShare);
    hemi.color.lerp(sky.moon, lightCfg.moonBlue * moonUp * (1 - day));
    if (wet > 0) {
      hemi.color.lerp(sky.ovAmb, wet * 0.7 * day);
      ambIntensity += 0.25 * wet * day;
    }
    if (dust > 0) hemi.color.lerp(sky.dustAmb, dust * 0.75 * day);
    if (space.env && space.env.under) {
      const under = space.env.under;
      hemi.groundColor.setRGB(under[0], under[1], under[2]);
      ambIntensity += 0.55;
    }
    if (space.env && space.env.amb) {
      hemi.color.setRGB(1.0, 0.76, 0.52);
      hemi.groundColor.setRGB(0.45, 0.32, 0.22);
      ambIntensity = space.env.amb;
    }
    if (space.env && space.env.indoor) {
      const inside = space.env.indoor;
      ambIntensity = lerp(lightCfg.roomNight, ambIntensity * inside, day);
      hemi.color.lerp(_ov.setRGB(1.0, 0.72, 0.46), 1 - day);
      hemi.groundColor.copy(hemi.color).multiplyScalar(lightCfg.roomBounce);
      if (!sun.castShadow) sun.intensity *= lightCfg.roomUnshadedSun;
    }
    if (own) ambIntensity = layOwnLight(hemi, own, ambIntensity, day);
    env.ambIntensity = ambIntensity;
    hemi.intensity = indoorRoom ? ambIntensity * 0.65 : ambIntensity * lerp(0.55, 0.14, day);
    scene.environmentIntensity = indoorRoom ? 0.25 : lerp(1.15, 0.42, day) * (1 - 0.15 * wet) * lerp(1, env.fill, day);
    if (!own) hemi.intensity += clearBounce * clear * scene.environmentIntensity;

    if (surfaceUniforms) {
      if (surfaceUniforms.uNightSky) surfaceUniforms.uNightSky.value = Math.min(1, openLight() / lightCfg.fullMoonNight);
      if (surfaceUniforms.uGroundLift) surfaceUniforms.uGroundLift.value = indoorRoom ? 0 : lerp(0.13, 0.46, low) * day * (1 - 0.55 * wet);
      if (surfaceUniforms.uHorizonLight) {
        surfaceUniforms.uHorizonLight.value.set(
          env.lightDir.x,
          env.lightDir.y,
          env.lightDir.z,
          sunI >= moonI && !indoorRoom ? sstep(-0.01, 0.09, sy) * (1 - 0.85 * wet) * (1 - 0.75 * dust) : 0,
        );
      }
    }

    let lowHaze = 1;
    if (space.flyable && scene.fog && 'density' in scene.fog) {
      const density = (space.env?.fog ?? hazeCfg.fogDensity) * (1 + 1.2 * wet + 1.3 * env.rain) * (1 + hazeCfg.dustThick * dust);
      scene.fog.density =
        space.flight && mode !== 'scene' ? flightFogDensity(density, camera.position.y - (space.origin?.y ?? 0)) : density;
      const pulse = hazeCfg.dawnHaze;
      if (pulse && (!pulse.active || pulse.active(space))) {
        lowHaze +=
          pulse.dawnGain * Math.exp(-(((t - pulse.dawnHour) / pulse.dawnWidth) ** 2)) +
          pulse.duskGain * Math.exp(-(((t - pulse.duskHour) / pulse.duskWidth) ** 2));
      }
    }
    fogFar.update(space, scene.fog, day);
    // an open land runs on past the far plane, drawn in or not: it is lost in the haze before the plane cuts it. The horizon is
    // reckoned from the plane where it stands when nothing draws it in, which is done in steps: it would jump with each.
    const dip = horizonDip(space, camera.position, wholeFar);
    if (hazeCfg.setClip) {
      const drawnIn = fogFar.clip();
      hazeCfg.setClip(drawnIn || (space.flyable && !space.rim ? camera.far : 0), dip, !drawnIn);
    }
    const mist = space.flyable && space.weather ? space.weather.mist : null;
    if (hazeCfg.setMist)
      hazeCfg.setMist(mist ? (space.waterLevel ?? space.origin?.y ?? 0) : 0, mist ? mist.depth : 1, mist ? mist.thick * env.mist : 0);

    const cloudThreshold = lerp(lerp(adjustCloudThreshold(threshold, closed), 0.02, wet), cloudCfg.dustHides, dust);
    const u = skyMaterial?.uniforms ?? null;
    if (u) {
      u.uSunDir.value.copy(env.sunDir);
      u.uMoonDir.value.copy(env.moonDir);
      u.uMoonLit.value = moonShine(env.moonLit);
      u.uZenith.value.copy(_atmosParams.zenith);
      u.uHorizon.value.copy(_atmosParams.horizon);
      u.uSunCol.value.copy(env.sunCol);
      if (u.uDip) u.uDip.value = dip;
      u.uNight.value = twilight.dark;
      u.uDusk.value = skyDusk;
      u.uDay.value = day;
      u.uLow.value = skyLow;
      u.uTime.value = elapsed;
      u.uCloud.value = cloudThreshold;
      u.uWet.value = wet;
      u.uDust.value = dust;
      if (u.uCloudTurned) u.uCloudTurned.value = cloudCfg.turned * skyLow;
      const sunOnClouds = sstep(cloudCfg.lastSun, -0.02, sy);
      if (sy > cloudCfg.lastSun) {
        u.uCloudDir.value.copy(env.sunDir);
        u.uCloudLight.value
          .copy(env.sunCol)
          .lerp(sky.cloudRose, sstep(0.06, -0.07, sy))
          .multiplyScalar(cloudCfg.sun * (1 + cloudCfg.dusk * dusk) * sunOnClouds * (1 - 0.8 * wet));
      } else {
        u.uCloudDir.value.copy(env.moonDir);
        u.uCloudLight.value
          .copy(sky.moon)
          .multiplyScalar(cloudCfg.moon * moonUp * sstep(cloudCfg.lastSun, cloudCfg.lastSun - 0.07, sy) * (1 - 0.85 * wet));
      }
      if (cloudCfg.place) {
        cloudCfg.place(
          camera.position.x,
          camera.position.z,
          cloudCfg.getWindDrift ? cloudCfg.getWindDrift() : null,
          env.sunDir,
          u.uCloud.value,
          space.flyable && !space.env?.sky ? sstep(0.0, 0.2, sy) * (1 - wet) * (1 - dust) : 0,
        );
      }
      if (cloudCfg.overhead) {
        u.uCloudAt.value.set(wrapped(cloudCfg.overhead.x / cloudCfg.sheetSpan), wrapped(cloudCfg.overhead.z / cloudCfg.sheetSpan));
      }
      if (cloudCfg.updateDome) {
        const cloudLight = u.uCloudLight.value;
        cloudCfg.updateDome(dt, u.uCloudDir.value, u.uCloud.value, elapsed, Math.max(cloudLight.r, cloudLight.g, cloudLight.b));
      }
      u.uThin.value = closed * (1 - wet);
    }

    burn(space.env?.glow, elapsed, camera.position, u);

    if (u) {
      const enclosed = indoorRoom || !!space.flightRoom || !!space.ceiling;
      layRidges(u, getRidges ? getRidges(space, enclosed) : spaceRidges(space, enclosed, defaultRidges), camera, mode === 'scene');
    }

    _atmosParams.sunDir = env.sunDir;
    _atmosParams.sunCol = env.sunCol;
    _atmosParams.day = day;
    _atmosParams.low = skyLow;
    _atmosParams.dusk = skyDusk;
    camera.getWorldDirection(_lookDir);
    sampleAtmosphereHorizon(_lookDir.x, _lookDir.z, _atmosParams, env.fog);
    if (surfaceUniforms?.uSky) {
      const reflected = surfaceUniforms.uSky.value;
      if (clear > 0) sampleAtmosphereHorizon(_lookDir.x, _lookDir.z, env, reflected);
      else reflected.copy(env.fog);
      reflected.multiplyScalar(0.55);
    }
    if (scene.fog) scene.fog.color.copy(_atmosParams.horizon);
    const exposure = renderer?.toneMappingExposure ?? 1;
    if (env.direct) acesToColor(env.fog, exposure);

    if (hazeCfg.setHaze) {
      _hazeAtmos.glow = u ? u.uGlow.value : null;
      _hazeAtmos.glowDir = u ? u.uGlowDir.value : null;
      _hazeAtmos.directExposure = env.direct ? exposure : 0;
      _hazeAtmos.day = day;
      _hazeAtmos.low = skyLow;
      _hazeAtmos.dusk = skyDusk;
      _hazeAtmos.dust = dust;
      _hazeAtmos.closed = wet;
      updateHaze(dt, space, _atmosParams, lowHaze, _hazeAtmos);
    }

    // a sky of its own, a room and a hidden sun throw nothing back: their light stays as it was laid; a low sun lights the
    // ground less, and the walls still
    const openSun = own || indoorRoom ? 0 : day * (1 - wet) * (1 - dust);
    setReturnedLight(_returned, _bounce, lightCfg.groundReturn * openSun * (1 - 0.4 * low));
    _groundNow.light = openLight() / Math.max(scene.environmentIntensity, 0.05);
    _groundNow.openSun = openSun;
    _groundNow.high = high;
    _groundNow.closed = closed;
    ground.lay(_groundNow);
    if (skyPMREM) {
      _pmremParams.elapsedSeconds = elapsed;
      _pmremParams.sunDir = env.sunDir;
      _pmremParams.cloud = u ? u.uCloud.value : cloudThreshold;
      _pmremParams.wet = wet;
      _pmremParams.dust = dust;
      _pmremParams.indoorColor = indoorRoom ? hemi.color : null;
      _pmremParams.indoorBlend = indoorRoom ? (space.env?.amb ? 0.92 : 1 - 0.75 * day) : 0;
      skyPMREM.update(_pmremParams);
    }

    if (surfaceUniforms?.uEnvSky || surfaceUniforms?.uEnvGround) {
      _matteNow.scale = Math.PI * (scene.environmentIntensity ?? 1);
      _matteNow.day = day;
      _matteNow.indoor = indoorRoom ? (space.env?.amb ? 0.92 : 1 - 0.75 * day) : null;
      updateMatteEnvironment(surfaceUniforms, env, hemi, _matteNow);
    }

    if (surfaceUniforms?.uDamp) surfaceUniforms.uDamp.value = env.damp;
    if (surfaceUniforms?.uDust) surfaceUniforms.uDust.value = dust;

    updateShadow(env, space, frame, day, t, sunI >= moonI ? 1 : 2, clockJumped || glideEnded);
  }

  function dispose() {
    scene.remove(hemi, sun, sun.target, glow, glow.target);
  }

  return {
    env,
    sun,
    hemi,
    glow,
    shadowCfg,
    fitShadowCamera,
    setFogFar: fogFar.set,
    openLight,
    update,
    dispose,
    SUN_STRENGTH: lightCfg.sunStrength,
    NOON_LIGHT: lightCfg.noonLight,
  };
}
