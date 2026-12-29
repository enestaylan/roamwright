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
import { createNoise } from '../../math/numbers/noise.js';
import { createParticleBursts } from '../effects/particle-bursts.js';
import { createSiteEffects } from '../effects/site-effects.js';
import { createGroundMarks } from '../land/ground-marks.js';

const EARTH = [0.17, 0.13, 0.085], // linear: the dust of a land that does not tell its colour
  POOL = 1400; // particles of light, and as many of matter
const MARKS = { fire: 'scorch', ice: 'frost' }; // what a burst leaves on the ground, where it is not called by its own name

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
 * @param {string} [options.spaceId] The place's name: a site that names another is not drawn.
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
  air,
  sun,
  hemi,
  wind,
  sceneDepth,
  share = () => 1,
  height,
  spaceId,
  glows,
  bloods,
  random = () => Math.random(),
}) {
  const noise = createNoise(),
    around = createSiteEffects({
      ...{ fxScene, camera, groundAt, air, sun, hemi, wind, sceneDepth, pool: POOL, share, height, spaceId, noise, random },
    }),
    { spawn, put, pools, sites, shaken } = around,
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
    marks = createGroundMarks({ parent, ground: groundAt, groundColor: groundColour, noise: noise.tfbm, random });
  marks.build();
  return {
    burst,
    darkPuff,
    scar: (kind, ...where) => marks.addMark(MARKS[kind] ?? kind, ...where),
    marks,
    sites,
    shaken,
    sceneDepth: around.sceneDepth,
    motes: { spawn, put, pool: () => pools.additive, share },
    update(dt) {
      marks.update(dt);
      around.update(dt);
    },
    clear() {
      marks.clear();
      around.clear();
    },
  };
}
