/**
 * The smokes, fires and mists of a place that go on by themselves, in one call over the engine's particles: a town's chimneys at the hour its people
 * cook, a camp's fires, mist on a marsh.
 *
 * ```js
 * const effects = createSiteEffects({ fxScene, camera, groundAt, air: sky.env, sun: sky.sun, hemi: sky.hemi, wind: sky.wind.wind, lit: () => hearthsLit(sky.getHour()) });
 * effects.sites.push({ type: 'smoke', x: 4, y: 7, z: 0, size: 0.8, rate: 3, hearth: true }); // a chimney, for as long as it is there
 * effects.update(1 / 60); // each frame, after the camera stands
 * ```
 * @level whole
 * @need smoke out of a town's chimneys, or a camp's fires, with nothing else set up
 * @cost two draws, and nothing for a place out of range
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { createSiteSchedule } from '../../runtime/towns/effect-sites.js';
import { perspectivePointScale } from '../gpu/viewport.js';
import { createEffectsFrame } from './effects-frame.js';
import { createParticleEmitters } from './particle-emitters.js';
import { createParticleSystem } from './particles.js';

const NOON = { fog: 0xc8d4dc, sun: 0xfff2dc, sky: 0xbcd0e4, ground: 0x6a604c }; // the light of a land without a sky
const NO_DEPTH = () => ({ uDepth: { value: null }, uDepthPx: { value: new THREE.Vector2(1, 1) }, uSoft: { value: 0 } });
const FAIR_DAY = () => ({
  fog: new THREE.Color(NOON.fog),
  day: 1,
  lightDir: new THREE.Vector3(0.4, 0.8, 0.3).normalize(),
  ambIntensity: 1,
});
const lightOf = color => ({ color: new THREE.Color(color), groundColor: new THREE.Color(NOON.ground), intensity: 2 });

/**
 * @param {object} options
 * @param {THREE.Object3D} options.fxScene What the particles are drawn in, after the rest (`createWorld().fxScene`).
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {{ fog: THREE.Color, day: number, lightDir: THREE.Vector3, ambIntensity: number }} [options.air] The day (`createWorldSky().env`); fair noon unless given.
 * @param {{ color: THREE.Color, intensity: number }} [options.sun]
 * @param {{ color: THREE.Color, groundColor: THREE.Color }} [options.hemi]
 * @param {{ x: number, z: number, speed: number }} [options.wind] Still air unless given.
 * @param {object} [options.sceneDepth] What the picture tells of the depth behind a particle (`createPostProcessing`), by which smoke fades into walls.
 * @param {number} [options.pool=1400] Most particles of light at once, and as many of matter.
 * @param {number} [options.range] Metres a site is seen from unless it says.
 * @param {() => number} [options.share] How many of the particles are sent, 0 to 1, for a quality.
 * @param {() => number} [options.lit] The share of the sites with `hearth` that burn now (`hearthsLit` of an hour); all unless given.
 * @param {() => number} [options.height] Texels of the picture from top to bottom; the window's unless given.
 * @param {string} [options.spaceId='world'] The place's name: a site that names another is not drawn.
 * @param {object} [options.noise] The noise of the puffs (`createNoise`).
 * @param {() => number} [options.random]
 * @returns {{ sites: object[], spawn: object, put: Function, pools: { alpha: object, additive: object }, shaken: object, sceneDepth: object, update: (dt: number) => void, clear: () => void }}
 *   `sites`: what goes on, `{ type: 'smoke' | 'fire' | 'mist', x, y, z, size, rate }` as `createParticleEmitters` reads them, to be added to and taken from; `spawn`, `put` and
 *   `pools`, for bursts of one's own; `shaken`, the record a shake of the camera is written into.
 */
export function createSiteEffects({
  fxScene,
  camera,
  groundAt,
  air = FAIR_DAY(),
  sun = lightOf(NOON.sun),
  hemi = lightOf(NOON.sky),
  wind = { x: 1, z: 0, speed: 0 },
  sceneDepth = NO_DEPTH(),
  pool = 1400,
  range,
  share = () => 1,
  lit = () => 1,
  height = () => globalThis.innerHeight || 720,
  spaceId = 'world',
  noise = createNoise(),
  random = () => Math.random(),
}) {
  let elapsed = 0;
  const pointScale = { value: 0 },
    system = createParticleSystem({
      scene: fxScene,
      pointScale,
      sceneDepth,
      elapsed: () => elapsed,
      noise,
      noiseSize: 64,
      layer: 1,
      alphaOrder: 11,
      additiveOrder: 12,
      random,
    }),
    { spawn, pSpawn: put } = system,
    pools = { alpha: system.makeParticles(pool, false), additive: system.makeParticles(pool, true) },
    sites = [],
    shaken = { add: pools.additive, alpha: pools.alpha, shake: 0, shakeT: 0, shakeDur: 1, off: new THREE.Vector3() },
    step = createEffectsFrame({
      uniforms: system.fxU,
      emitters: createParticleEmitters({ spawn, put, random }),
      schedule: createSiteSchedule({ openSpace: spaceId, range }),
      sites,
      fx: shaken,
      flush: system.pFlush,
      ...{ camera, wind, env: air, sun, hemi },
      fogDensity: () => air.fogDensity ?? 0.001,
      elapsed: () => elapsed,
      spaceId: () => spaceId,
      groundOfSite: () => groundAt,
      qualityFx: share,
      hearthShare: lit,
    });
  return {
    ...{ sites, spawn, put, pools, shaken, sceneDepth },
    update(dt) {
      elapsed += dt;
      pointScale.value = perspectivePointScale(height(), camera.fov);
      step(dt);
    },
    clear() {
      sites.length = 0;
      shaken.shake = shaken.shakeT = 0;
      system.pReset(pools.alpha);
      system.pReset(pools.additive);
    },
  };
}
