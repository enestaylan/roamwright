/**
 * All that a film throws into the air and leaves on the ground: bursts of dust, sparks, blood and fire, columns of smoke, the stains and
 * prints they leave, and the shake of the camera, in one call over the engine's particles.
 *
 * ```js
 * import { createFilmEffects } from 'roamwright/rendering/films/film-effects.js';
 *
 * const effects = createFilmEffects({ parent: scene, camera, groundAt });
 * effects.burst('sparks', 2, 1, 0, 20, 0.08, 4);
 * effects.sites.push({ type: 'smoke', x: 4, y: 0, z: 0, size: 1, rate: 6 }); // a column, for as long as it is there
 * effects.update(1 / 60); // each frame, after the camera stands
 * ```
 * @level whole
 * @need dust, sparks, blood and smoke in a film, with nothing else set up
 * @module
 */
import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { createSiteSchedule } from '../../runtime/towns/effect-sites.js';
import { createEffectsFrame } from '../effects/effects-frame.js';
import { createParticleBursts } from '../effects/particle-bursts.js';
import { createParticleEmitters } from '../effects/particle-emitters.js';
import { createParticleSystem } from '../effects/particles.js';
import { perspectivePointScale } from '../gpu/viewport.js';
import { createGroundMarks } from '../land/ground-marks.js';

const EARTH = [0.17, 0.13, 0.085], // linear: the dust of a land that does not tell its colour
  POOL = 1400; // particles of light, and as many of matter
const MARKS = { fire: 'scorch', ice: 'frost' }; // what a burst leaves on the ground, where it is not called by its own name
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
 * @param {THREE.Object3D} options.parent What the marks lie in.
 * @param {THREE.Object3D} [options.fxScene=parent] What the particles are drawn in, after the rest, where a world has one.
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {(x: number, z: number, out: number[]) => void} [options.groundColour] Writes the ground's linear colour: its dust and mud are of it.
 * @param {{ fog: THREE.Color, day: number, lightDir: THREE.Vector3, ambIntensity: number }} [options.air] The day (`createWorldSky().env`); fair noon unless given.
 * @param {{ color: THREE.Color, intensity: number }} [options.sun]
 * @param {{ color: THREE.Color, groundColor: THREE.Color }} [options.hemi]
 * @param {{ x: number, z: number, speed: number }} [options.wind] Still air unless given.
 * @param {object} [options.sceneDepth] What the picture tells of the depth behind a particle (`createPostProcessing`), by which smoke fades into walls.
 * @param {() => number} [options.share] How many of the particles are thrown, 0 to 1, for a quality.
 * @param {() => number} [options.height] Texels of the picture from top to bottom; the window's unless given.
 * @param {string} [options.spaceId='world'] The place's name: a site that names another is not drawn.
 * @param {Record<string, number[]>} [options.glows] More colours for bursts of light, as `createParticleBursts` takes them.
 * @param {Record<string, number[]>} [options.bloods] Bloods of other colours than red.
 * @param {() => number} [options.random]
 * @returns {{ burst: Function, darkPuff: Function, scar: Function, marks: object, sites: object[], shaken: object, motes: object, sceneDepth: object, update: (dt: number) => void,
 *   clear: () => void }} `burst(kind, x, y, z, count, size, speed)`; `scar`, what a burst of a kind leaves on the ground there;
 *   `marks` (`createGroundMarks`); `sites`, the smokes and fires that go on; `shaken`,
 *   the record a shake of the camera is written into; `motes`, for `createFightEffects`.
 */
export function createFilmEffects({
  parent,
  fxScene = parent,
  camera,
  groundAt,
  groundColour = (_x, _z, out) => void ([out[0], out[1], out[2]] = EARTH),
  air = FAIR_DAY(),
  sun = lightOf(NOON.sun),
  hemi = lightOf(NOON.sky),
  wind = { x: 1, z: 0, speed: 0 },
  sceneDepth = NO_DEPTH(),
  share = () => 1,
  height = () => globalThis.innerHeight || 720,
  spaceId = 'world',
  glows,
  bloods,
  random = () => Math.random(),
}) {
  let elapsed = 0;
  const pointScale = { value: 0 },
    noise = createNoise(),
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
    pools = { alpha: system.makeParticles(POOL, false), additive: system.makeParticles(POOL, true) },
    { burst, darkPuff } = createParticleBursts({
      spawn,
      put,
      pools,
      groundColor: groundColour,
      share,
      random,
      ...(glows && { glows }),
      bloods,
    }),
    marks = createGroundMarks({ parent, ground: groundAt, groundColor: groundColour, noise: noise.tfbm, random }),
    sites = [],
    shaken = { add: pools.additive, alpha: pools.alpha, shake: 0, shakeT: 0, shakeDur: 1, off: new THREE.Vector3() },
    step = createEffectsFrame({
      uniforms: system.fxU,
      emitters: createParticleEmitters({ spawn, put, random }),
      schedule: createSiteSchedule({ openSpace: spaceId }),
      sites,
      fx: shaken,
      flush: system.pFlush,
      ...{ camera, wind, env: air, sun, hemi },
      fogDensity: () => air.fogDensity ?? 0.001,
      elapsed: () => elapsed,
      spaceId: () => spaceId,
      groundOfSite: () => groundAt,
      qualityFx: share,
      hearthShare: () => 1,
    });
  marks.build();
  return {
    burst,
    darkPuff,
    scar: (kind, ...where) => marks.addMark(MARKS[kind] ?? kind, ...where),
    marks,
    sites,
    shaken,
    sceneDepth,
    motes: { spawn, put, pool: () => pools.additive, share },
    update(dt) {
      elapsed += dt;
      pointScale.value = perspectivePointScale(height(), camera.fov);
      marks.update(dt);
      step(dt);
    },
    clear() {
      sites.length = 0;
      marks.clear();
      shaken.shake = shaken.shakeT = 0;
      system.pReset(pools.alpha);
      system.pReset(pools.additive);
    },
  };
}
