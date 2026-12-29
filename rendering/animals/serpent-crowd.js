/**
 * A crowd of snakes, each on a path of its own that its whole body follows: told where to go, it winds its way there; told to rise, it
 * lifts its neck and looks. And a swarm of them that pours after a moving place.
 *
 * ```js
 * const snakes = createSerpentSwarm({ bodies: { near: serpentBody(SNAKES.viper) }, count: 8, length: 0.9, spread: 2, eye, material: () => new THREE.MeshStandardMaterial() });
 * scene.add(snakes.mesh);
 * snakes.flow(seconds, 0, 0, 0, groundAt);
 * ```
 *
 * @level place
 * @need a nest of snakes that wind over the ground after somebody
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { SerpentPath, serpentLie } from '../../motion/animals/serpent-path.js';
import { serpentMotion } from '../bodies/crowd-motion.js';
import { createMovingCrowd } from './moving-crowd.js';

const hash = createHash(29);

/**
 * Many snakes in one or two draws, each bending along its own way; the caller places every one each frame. {@link createSerpentSwarm}
 * moves them too.
 *
 * @param {object} options
 * @param {object} options.bodies A snake's skins (`geometry/animals/serpent-body.js`).
 * @param {(motion: object) => import('three').Material} options.material Makes the hide's material for the motion it is given.
 * @param {number} options.count How many there are.
 * @param {{ x: number, y: number, z: number }} options.eye The viewer.
 * @param {number} [options.within] Metres from the eye within which one has its full skin.
 * @param {number} [options.shade] Metres within which it casts a shadow.
 * @param {number} [options.waves=1.6] Bends to its length.
 * @param {number} [options.rear=0.3] The share of its length it lifts when it rears.
 * @param {number} [options.hood=0] How much wider its neck spreads as it rises.
 * @returns {object} `mesh` to add to the scene; `begin()`, one call for each snake and `end()` each frame.
 */
export function createSerpentCrowd({ bodies, material, count, eye, within, shade, waves = 1.6, rear = 0.3, hood = 0 }) {
  const motion = serpentMotion({ waves, rear, hood }),
    crowd = createMovingCrowd({
      bodies,
      material: material(motion),
      motion,
      values: { aWave: 4, aTrail: 4, aLie: 3 },
      count,
      within,
      shade,
      name: 'Snakes',
    }),
    paths = Array(count).fill(null),
    numbers = new Float32Array(11),
    state = { rise: 0, tongue: 0, time: 0 };
  return {
    mesh: crowd.group,
    begin: () => crowd.begin(eye),
    end: crowd.end,
    /** Sets snake `i` down with its head at x, z, its body straight behind it. */
    lay(i, { x, z, heading, length, bend, shift = i * 2.4 }) {
      return (paths[i] = new SerpentPath({ x, z, heading, length, waves, bend, shift }));
    },
    path: i => paths[i],
    /**
     * On by `metres` towards `toward` (radians), and drawn.
     * @param {object} [o] `rise` 0 to 1, `time` in seconds, `tint` linear.
     */
    crawl(i, metres, toward, ground, { rise = 0, time = 0, tint } = {}) {
      const path = paths[i];
      if (metres > 0) path.crawl(metres, toward);
      state.rise = rise;
      state.time = time;
      // the tongue comes out for a third of a second, now and then, and quivers
      const flick = (time * 0.7 + i * 0.37) % 1;
      state.tongue = flick < 0.24 ? Math.sin((flick / 0.24) * Math.PI) * (0.8 + 0.2 * Math.sin(time * 70)) : 0;
      crowd.place(path.x, ground(path.x, path.z), path.z, path.way, path.length, serpentLie(path, ground, state, numbers), tint);
    },
    dispose: crowd.dispose,
  };
}

/**
 * A swarm of `count` snakes after a moving place, each toward a spot of its own about it: `flow(t, x, z, yaw, ground)` each frame.
 *
 * @param {object} options As `createSerpentCrowd`, and:
 * @param {number} options.length A snake's length in metres, each some of it shorter or longer.
 * @param {number} options.spread Metres round the place they spread over.
 * @param {number[]} [options.pace] Metres a second, the slowest and the quickest.
 * @param {(i: number) => number[]} [options.tint] Linear.
 * @returns {object} `mesh` to add to the scene, and `flow`.
 */
export function createSerpentSwarm({ length, spread, pace = [0.4, 1.2], tint, ...options }) {
  const crowd = createSerpentCrowd(options),
    LOST = length * 3 + spread * 2, // metres off past which it was left behind and is laid down anew
    sizes = Float32Array.from({ length: options.count }, (_, i) => length * (0.75 + 0.5 * hash(i, 1, 1)));
  let last = null;
  return {
    mesh: crowd.mesh,
    path: crowd.path,
    flow(t, x, z, yaw, ground) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      crowd.begin();
      for (let i = 0; i < options.count; i++) {
        const own = hash(i, 2, 2),
          // its spot goes slowly about the place
          a = own * Math.PI * 2 + t * (0.12 + 0.1 * hash(i, 3, 3)) * (i % 2 ? 1 : -1),
          r = spread * Math.sqrt(hash(i, 4, 4)) * (0.75 + 0.25 * Math.sin(t * 0.3 + i)),
          to = { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r };
        let path = crowd.path(i);
        if (!path || Math.hypot(path.x - to.x, path.z - to.z) > LOST) path = crowd.lay(i, { ...to, heading: yaw, length: sizes[i] });
        const dx = to.x - path.x,
          dz = to.z - path.z,
          off = Math.hypot(dx, dz),
          going = pace[0] + (pace[1] - pace[0]) * Math.min(1, off / (length * 1.5));
        crowd.crawl(i, going * dt * (0.8 + 0.4 * own), Math.atan2(dx, dz), ground, { time: t, tint: tint?.(i) });
      }
      crowd.end();
    },
    dispose: crowd.dispose,
  };
}
