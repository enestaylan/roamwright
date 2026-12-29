/**
 * The whole sky of a world as one part: sun, moon and stars, drifting clouds, the haze over the land, wind, weather and the rain it brings,
 * all by one clock. Made of `createDayCycle`, `createSky`, `createCloudDome`, `installHeightHaze`, `createWeather` and `createRainStreaks`,
 * each of which can be had by itself.
 *
 * ```js
 * const sky = createWorldSky({ scene, camera, renderer, space: spaces.worldSpace, hour: 17 });
 * await sky.ready; // the clouds have their tiles
 * sky.update(1 / 60); // each frame
 * sky.setHour(23); // the visitor asks for the night
 * ```
 *
 * @level world
 * @need a sky with its day and night, clouds, haze, wind and rain in one call
 * @module
 */
import * as THREE from 'three';
import { cloudTextureFills } from '../../math/textures/cloud-textures.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { fillPixels } from '../../math/textures/surface-textures.js';
import { createWeather } from '../../motion/weather/weather.js';
import { createWind } from '../../motion/weather/wind.js';
import { createFirstUse } from '../../runtime/loading/first-use.js';
import { createCloudDome } from '../sky/cloud-dome.js';
import { createCloudField } from '../sky/cloud-field.js';
import { DEFAULT_DAY_SPACE } from '../sky/day-cycle-defaults.js';
import { createDayCycle } from '../sky/day-cycle.js';
import { installHeightHaze } from '../sky/height-haze.js';
import { drawOvercast } from '../sky/overcast.js';
import { createRainStreaks } from '../sky/rain-streaks.js';
import { createSkyPMREM } from '../sky/sky-pmrem.js';
import { createSky } from '../sky/sky.js';
import { createTextureFills } from '../gpu/texture-fills.js';

/**
 * How finely the clouds are drawn, by level: the map's side in texels, the steps through a cloud (`most` near the horizon) and towards the
 * light, the first of those and how much longer each next is, whether the fine billows are drawn, and the frames a whole map takes.
 */
export const CLOUD_LEVELS = Object.freeze({
  low: { size: 1024, steps: 28, most: 64, light: 3, first: 0.07, grow: 2.4, fine: 0, frames: 32 },
  medium: { size: 1536, steps: 28, most: 80, light: 4, first: 0.05, grow: 1.95, fine: 1, frames: 32 },
  high: { size: 2048, steps: 36, most: 104, light: 5, first: 0.04, grow: 1.7, fine: 1, frames: 32 },
  ultra: { size: 4096, steps: 72, most: 208, light: 8, first: 0.03, grow: 1.45, fine: 1, frames: 32 },
});

/** The weather of a temperate land: it rains a tenth of the time, nobody knows when: a shower every twenty minutes or so; and at dawn a mist in which a house a hundred metres off is half lost. As a space's `weather`. */
export const FAIR_WEATHER = Object.freeze({ spell: 'rain', every: [500, 2100], lasts: [90, 200], mist: { depth: 14, thick: 0.018 } });

const LEFT = 0.05; // what the haze leaves of a thing at the distance one sees

// How the haze thins with height, over land and under water or in the air.
const OVER_LAND = { fall: 1 / 40, floor: 0.3 },
  ELSEWHERE = { fall: 1 / 83, floor: Math.sqrt(0.2) };

function createRain({ scene, camera, sky: { env, hemi }, wind, random }) {
  const rain = createRainStreaks({ capacity: 16000, windUniforms: wind.uniforms, random });
  rain.mesh.renderOrder = 13;
  rain.mesh.layers.set(1); // no mirror shows it
  scene.add(rain.mesh);
  return {
    update(seconds, density) {
      const falls = env.rain > 0.01 ? env.rain : 0;
      rain.update(camera.position, seconds, falls, density);
      if (!falls) return;
      const { color } = rain;
      color
        .copy(hemi.color)
        .multiplyScalar(0.35 + 0.65 * env.day)
        .lerp(env.fog, 0.4)
        .multiplyScalar(0.55 + 0.9 * env.day);
      const sheen = 0.28 * (1 - env.day); // the sky's glow in it, which shows it before a dark wall
      color.r = Math.max(color.r, sheen * 0.88);
      color.g = Math.max(color.g, sheen * 0.95);
      color.b = Math.max(color.b, sheen * 1.08);
    },
    dispose() {
      rain.mesh.removeFromParent();
      rain.mesh.geometry.dispose();
      rain.mesh.material.dispose();
    },
  };
}

/**
 * Hangs the sky over a scene. Make it before the scene's materials are first drawn: the haze and the sky's light are in their shaders.
 *
 * @param {object} options
 * @param {import('three').Scene} options.scene
 * @param {import('three').PerspectiveCamera} options.camera
 * @param {import('three').WebGLRenderer} options.renderer
 * @param {object | (() => object)} [options.space] Where the visitor is (`createSpaces`): its `waterLevel`, `ground` and own `weather` count.
 * @param {number} [options.hour=9.5] The hour it opens at, 0 to 24.
 * @param {number} [options.dayMinutes=33] How long a day of the world lasts; 0 lets the hour stand still.
 * @param {object | false} [options.weather=FAIR_WEATHER] What the space has where it says nothing itself; `false` for a sky always clear.
 * @param {keyof typeof CLOUD_LEVELS} [options.clouds='high'] How finely the clouds are drawn; `setClouds` changes it.
 * @param {number} [options.sees=1650] How far one sees by a dry day, metres: there the haze leaves a twentieth of what stands. A place that lives by its
 *   view, over water or from a height, wants several thousand.
 * @param {number} [options.fill=1] How strongly the sky and the ground light by day what the sun does not reach, times the usual: some two under a wide pale sky over open
 *   ground, where shade is soft and blue; 1 among fronts and trees that hide most of it.
 * @param {object} [options.wind] As `createWind` takes it.
 * @param {object} [options.palette] Colours over `DEFAULT_SKY_PALETTE` (rendering/sky/day-cycle-defaults.js).
 * @param {object} [options.day] More for `createDayCycle`: `orbit`, `lighting`, `shadow`, `defaultRidges` ...
 * @param {number} [options.seed=0] Decides what is left to chance; the world's own unless given.
 * @param {object | null} [options.workers=null] A pool (`createWorldWorkers`) that fills the clouds' tiles; else the page does.
 * @param {Record<string, { value: unknown }> | null} [options.surfaces=null] The uniforms of the world's surfaces (`createBuildingStuffs`): the sky tells them of
 *   rain, moonlight and what a pane mirrors.
 * @returns {object} `env`, the sky's state (`createDayCycle`), with `sun`, `hemi`, `wind` and `skyMask`; `update(seconds)`, once a
 *   drawn frame; `getHour()` and `setHour(hour)`, `turnTo(hour)`, which lets the sky
 *   run there; `isPassing()` and `letPass(passes)`; `setClouds(level)`, `holdRain(rain)`, which lets it rain so hard (0 to 1) at once, or keeps it
 *   dry with 0, until it is given null; `setRain(density)`, how thickly rain is drawn; `skyPicture(width)`, the sky as it is now
 *   in one picture, for what mirrors it by itself (`createSkyPMREM`), and `lightOfSky()`, how strongly it lights the scene; `ready`,
 *   a promise kept when the clouds can be drawn; `cycle`, all `createDayCycle` gave; `dispose()`.
 */
export function createWorldSky({
  scene,
  camera,
  renderer,
  space = null,
  hour = 9.5,
  dayMinutes = 33,
  weather = FAIR_WEATHER,
  clouds = 'high',
  sees,
  fill = 1,
  wind: windOptions = {},
  palette = {},
  day = {},
  seed = 0,
  workers = null,
  surfaces = null,
}) {
  if (!(hour >= 0 && hour <= 24)) throw new TypeError(`createWorldSky: hour is a number from 0 to 24 (it is ${hour})`);
  if (sees !== undefined && !(sees > 0)) throw new TypeError(`createWorldSky: sees is a distance in metres (it is ${sees})`);
  if (!(fill > 0)) throw new TypeError(`createWorldSky: fill is a number over 0 (it is ${fill})`);
  if (!Object.hasOwn(CLOUD_LEVELS, clouds))
    throw new TypeError(`createWorldSky: there are no clouds "${clouds}", only: ${Object.keys(CLOUD_LEVELS).join(', ')}`);
  const random = mulberry32(seed + 9127),
    spaceNow = typeof space === 'function' ? space : () => space,
    programs = createFirstUse({ renderer }),
    field = createCloudField({}),
    dome = createCloudDome({
      renderer,
      field,
      warmProgram: material => programs.putToUse([renderer.properties.get(material).currentProgram]),
    }),
    definitions = cloudTextureFills({ seed }),
    { filledTexture, texturesFilled } = createTextureFills({
      definitions,
      fillPixels: name => fillPixels(definitions[name]),
      request: workers && ((name, cost) => workers.run('cloud texture', { name, seed }, [], null, cost)),
      available: () => !!workers?.pooled(),
    });
  field.fillTextures(filledTexture, { sheet: 'cloud field', volume: 'cloud volume' });
  dome.setDetail(CLOUD_LEVELS[clouds]);
  const sky = createSky({ field, dome }),
    { mesh, mask: skyMask, material: skyMaterial } = sky,
    skyPMREM = createSkyPMREM({ renderer, skyMaterial, dome });
  scene.add(mesh);
  scene.environment = skyPMREM.init();
  scene.fog = new THREE.FogExp2(0xffffff, 0); // its colour and density are the hour's

  const haze = installHeightHaze(),
    wind = createWind(windOptions),
    stepWeather = weather && createWeather({ random }),
    around = { region: null, weather, x: 0, z: 0, running: true, quiet: false, ambientDust: 0, rain: 0, rainComes: 3 },
    state = { mode: 'play', elapsed: 0, frame: 0 };
  let rainDensity = 1,
    weathered = null,
    heldRain = null, // what a view holds, whatever the weather would be
    here = null; // the space with this sky's weather

  const cycle = createDayCycle({
      surfaceUniforms: surfaces,
      ...day,
      scene,
      camera,
      renderer,
      skyMaterial,
      skyPMREM,
      palette,
      clock: { nightRate: 2, ...day.clock, start: hour / 24, dayLength: dayMinutes > 0 ? dayMinutes * 60 : 2000 },
      weather(env, seconds, clock) {
        if (!stepWeather) return;
        around.region = spaceNow()?.id ?? 'world';
        around.weather = spaceNow()?.weather ?? weather;
        around.x = camera.position.x;
        around.z = camera.position.z;
        // and what a film calls for while it plays
        around.rain = heldRain ?? env.sceneRain;
        around.rainComes = heldRain ? 0 : env.sceneRainComes;
        around.ambientDust = env.sceneDust;
        around.quiet = !!env.sceneCalm || heldRain === 0;
        stepWeather(env, seconds, clock, around);
        env.wet = Math.max(env.wet, env.sceneOvercast ?? 0);
      },
      clouds: {
        ...day.clouds,
        sheetSpan: field.sheetSpan,
        overhead: field.overhead,
        place: field.place,
        updateDome: (seconds, light, threshold, elapsed, brightness) =>
          dome.update(seconds, light, threshold, elapsed, brightness, spaceNow() ?? DEFAULT_DAY_SPACE),
        getWindDrift: () => wind.uniforms.uWindDrift.value,
      },
      haze: {
        ...(sees && { fogDensity: Math.sqrt(Math.log(1 / LEFT)) / sees }),
        ...day.haze,
        setHaze: (sun, base, isLand, zenith, sunColour, low, x, z, edge, atmos) =>
          haze.setHaze(sun, base, isLand ? OVER_LAND : ELSEWHERE, zenith, sunColour, low, x, z, edge, atmos),
        setMist: haze.setMist,
        setClip: haze.setClip,
      },
      getSpace: () => {
        const now = spaceNow() ?? DEFAULT_DAY_SPACE;
        if (now.weather || !weather) return now;
        if (now !== weathered) {
          weathered = now;
          here = Object.assign(Object.create(now), { weather }); // all else as the space has it at any time
        }
        return here;
      },
      getState: () => state,
    }),
    { env } = cycle,
    lights = { sun: cycle.sun, hemi: cycle.hemi, scene },
    veil = { cloud: 0, snow: 0, day: 1 }, // the cloud a film calls for
    rain = weather ? createRain({ scene, camera, sky: cycle, wind, random }) : null;
  env.flow = dayMinutes > 0;
  env.fill = fill;

  return {
    env,
    sun: cycle.sun,
    hemi: cycle.hemi,
    wind,
    skyMask,
    cycle,
    skyPicture: skyPMREM.picture,
    lightOfSky: () => scene.environmentIntensity,
    ready: texturesFilled(),
    update(seconds) {
      state.elapsed += seconds;
      state.frame++;
      programs.useAtFrameStart();
      wind.update(state.elapsed, env.gust, env.sceneCalm);
      cycle.update(seconds);
      veil.cloud = env.sceneOvercast;
      veil.snow = env.sceneSnow;
      veil.day = env.day;
      drawOvercast(lights, veil);
      rain?.update(state.elapsed, rainDensity);
    },
    getHour: () => (((env.time % 1) + 1) % 1) * 24,
    setHour(to) {
      env.time = clamp(to / 24, 0, 1) % 1;
      env.goal = -1;
    },
    turnTo(to) {
      env.goal = clamp(to / 24, 0, 1) % 1;
    },
    isPassing: () => env.flow,
    letPass(passes) {
      env.flow = passes;
    },
    setClouds: level => dome.setDetail(CLOUD_LEVELS[level]),
    holdRain(rain) {
      heldRain = rain;
      if (rain === 0) env.wet = env.rain = env.damp = env.gust = 0;
    },
    setRain(density) {
      rainDensity = density;
    },
    dispose() {
      cycle.dispose();
      haze.dispose();
      skyPMREM.dispose();
      void dome.dispose();
      scene.environment = scene.fog = null;
      mesh.removeFromParent();
      sky.dispose();
      rain?.dispose();
    },
  };
}
