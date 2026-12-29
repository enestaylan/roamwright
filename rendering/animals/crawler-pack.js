/**
 * Crowds of small crawlers and how they go: a pack that runs about a moving place (`createCrawlerPack`), a stream that pours along a
 * heading (`createCrawlerStream`), a crowd that mills on a patch of ground (`createCrawlerMill`), some that dash along the walls of a
 * passage and wait (`createWallCrawlers`), and a crowd that bursts apart and goes to ground (`createCrawlerScatter`). All are drawn by one crowd of walkers (rendering/animals/walker-crowd.js), which steps their legs.
 *
 * ```js
 * const ants = createCrawlerMill({ ...insectCrowd('ant'), count: 40, material: () => new THREE.MeshStandardMaterial(), eye });
 * scene.add(ants.mesh);
 * ants.update(seconds, 0, 0, 0.6, groundAt); // about (0, 0), within 0.6 m
 * ```
 *
 * @level place
 * @need spiders, ants or beetles that swarm over the ground and up the walls
 * @module
 */
import * as THREE from 'three';
import {
  CRAWLER_PACK_DEFAULTS,
  WALL_CRAWLER_DEFAULTS,
  createCrawlerPackMotion,
  createWallCrawlerMotion,
} from '../../motion/animals/crawler-pack.js';
import { createCrawlerScatterMotion } from '../../motion/animals/crawler-scatter.js';
import { createCarpetFlight } from '../../motion/animals/flier-carpet-flight.js';
import { createCrawlFlight } from '../../motion/animals/flier-swarm-flight.js';
import { createWalkerCrowd } from './walker-crowd.js';

const _m = new THREE.Matrix4();

/** Puts a flight's matrices down, one to an animal, each as large as its own scale says. */
function putAll(walkers, array, count, size, tint) {
  for (let i = 0; i < count; i++) {
    _m.fromArray(array, i * 16);
    const k = Math.hypot(_m.elements[8], _m.elements[9], _m.elements[10]);
    if (k > 1e-6) walkers.put(i, _m, k, tint?.(i));
  }
}

/**
 * A pack about the group's own place in the world: move the group and `userData.tick(dt)` runs them after it, each in its slot.
 *
 * @param {object} options `bodies`, `gait`, `material`, `eye` and `within` as for `createWalkerCrowd`, and:
 * @param {number} options.size The length of a body in metres, for a member of scale 1.
 * @param {ReadonlyArray<readonly [number, number, number]>} [options.places] Each one's `[to the side, ahead, scale]`, metres.
 * @param {(x: number, z: number) => number} [options.ground]
 * @returns {THREE.Group} The pack, to add to the scene.
 */
export function createCrawlerPack({
  bodies,
  gait,
  material,
  eye,
  within,
  size,
  places = CRAWLER_PACK_DEFAULTS.places,
  ground = () => 0,
  ...how
}) {
  const pack = new THREE.Group(),
    walkers = createWalkerCrowd({ bodies, gait, material, eye, within, count: places.length, name: 'Pack' }),
    motion = createCrawlerPackMotion({ places, ...how });
  let time = 0;
  walkers.mesh.matrixAutoUpdate = false; // they are put down in the world: the group's own place is only where they run to
  pack.add(walkers.mesh);
  pack.userData.tick = dt => {
    time += dt;
    const { x, y, z } = pack.position;
    motion.step(dt, x, y, z, ground);
    walkers.mesh.matrix.makeTranslation(-x, -y, -z);
    walkers.mesh.matrixWorldNeedsUpdate = true;
    pack.updateMatrixWorld(true);
    walkers.begin(time);
    motion.members.forEach((m, i) => walkers.place(i, x + m.localX, y + m.localY, z + m.localZ, m.yaw, size * m.scale));
    walkers.end();
  };
  pack.userData.dispose = walkers.dispose;
  return pack;
}

/**
 * A stream of `count` crawlers along a heading, or after a leader: `flow(t, x, z, yaw, ground, speed)` as a carpet swarm's
 * (motion/animals/flier-carpet-flight.js, whose numbers `how` gives).
 *
 * @param {object} options `bodies`, `gait`, `material`, `eye` and `within` as for `createWalkerCrowd`, and:
 * @param {number} options.count How many there are.
 * @param {number} options.size The length of a body, metres.
 * @param {number} [options.shade] Metres from the eye within which one casts a shadow (0 for none).
 * @param {(i: number) => number[]} [options.tint] Gives each one a linear colour its body is multiplied by.
 */
export function createCrawlerStream({ bodies, gait, material, eye, within, shade, count, size, tint, ...how }) {
  const walkers = createWalkerCrowd({ bodies, gait, material, eye, within, shade, count, name: 'Stream' }),
    flight = createCarpetFlight({ count, size, stride: gait.stride, ...how }),
    matrices = [[new Float32Array(count * 16)]],
    counts = [new Int32Array(1)];
  return {
    mesh: walkers.mesh,
    flow(t, x, z, yaw, ground, speed = null) {
      flight.place(t, x, z, yaw, ground, 0, 0, matrices, counts, speed);
      walkers.begin(t);
      putAll(walkers, matrices[0][0], count, size, tint);
      walkers.end();
    },
    dispose: walkers.dispose,
  };
}

/**
 * A crowd that mills on a round patch: `update(t, x, z, radius, ground, target)` as `createCrawlFlight`'s `place`.
 *
 * @param {object} options `bodies`, `gait`, `material`, `eye` and `within` as for `createWalkerCrowd`, and:
 * @param {number} options.count How many there are.
 * @param {number} options.size The length of a body, metres.
 * @param {number} [options.shade] Metres from the eye within which one casts a shadow (0 for none).
 * @param {(i: number) => number[]} [options.tint] Gives each one a linear colour its body is multiplied by.
 * @returns {object} `mesh` to add to the scene and `update` to call each frame; other options go to `createCrawlFlight`.
 */
export function createCrawlerMill({ bodies, gait, material, eye, within, shade, count, size, tint, ...how }) {
  const walkers = createWalkerCrowd({ bodies, gait, material, eye, within, shade, count, name: 'Mill' }),
    flight = createCrawlFlight({ count, size, ...how }),
    matrices = new Float32Array(count * 16);
  return {
    mesh: walkers.mesh,
    update(t, x, z, radius, ground, target) {
      flight.place(t, x, z, radius, ground, matrices, target);
      walkers.begin(t);
      putAll(walkers, matrices, count, size, tint);
      walkers.end();
    },
    dispose: walkers.dispose,
  };
}

/**
 * Crawlers on the two walls of a passage, belly to the stone, that dash a little way and wait: `crawl(t)` each frame.
 *
 * @param {object} options `bodies`, `gait`, `material`, `eye` and `within` as for `createWalkerCrowd`, `size` the length of a body in
 *   metres, and the passage as `createWallCrawlerMotion` has it.
 * @param {number} [options.count] How many there are; {@link motion/animals/crawler-pack!WALL_CRAWLER_DEFAULTS | WALL_CRAWLER_DEFAULTS} says how many when left out.
 * @returns {object} `mesh` to add to the scene, `motion` that moves them, and `crawl`.
 */
export function createWallCrawlers({ bodies, gait, material, eye, within, size, count = WALL_CRAWLER_DEFAULTS.count, ...where }) {
  const walkers = createWalkerCrowd({ bodies, gait, material, eye, within, count, name: 'Wall crawlers' }),
    motion = createWallCrawlerMotion({ count, ...where });
  return {
    mesh: walkers.mesh,
    motion,
    crawl(t) {
      motion.step(t);
      walkers.begin(t);
      motion.runs.forEach((s, i) => walkers.place(i, s.posX, s.posY, s.posZ, 0, size, undefined, s.rx, s.rz));
      walkers.end();
    },
    dispose: walkers.dispose,
  };
}

/**
 * A crowd that runs apart from one place, every way at once, and goes to ground: `update(t, x, z, ground)` each frame, `t` the seconds since it was let go.
 *
 * @param {object} options `bodies`, `gait`, `material`, `eye` and `within` as for `createWalkerCrowd`, and how they run as `createCrawlerScatterMotion` has it.
 * @param {number} [options.count=60] How many there are.
 * @param {number | number[]} options.size The length of a body, metres, or the least and the greatest.
 * @param {number} [options.shade] Metres from the eye within which one casts a shadow (0 for none).
 * @returns {{ mesh: object, update: (t: number, x?: number, z?: number, ground?: (x: number, z: number) => number) => void, dispose: () => void }} `mesh` to add
 *   to the scene, and what puts them where they are; `x` and `z` say where the place is from which they ran, `ground` how high it is there. Else about the
 *   origin, on the flat.
 */
export function createCrawlerScatter({ bodies, gait, material, eye, within, shade, count = 60, size, ...how }) {
  const walkers = createWalkerCrowd({ bodies, gait, material, eye, within, shade, count, name: 'Scatter' }),
    motion = createCrawlerScatterMotion({ count, ...how }),
    [least, most = least] = [size].flat(),
    spot = {};
  return {
    mesh: walkers.mesh,
    update(t, x = 0, z = 0, ground = () => 0) {
      walkers.begin(t);
      for (let i = 0; i < count; i++) {
        const { x: aside, z: ahead, yaw, share } = motion.at(i, t, spot),
          long = (least + (most - least) * ((i * 0.618) % 1)) * share;
        if (long > 1e-3) walkers.place(i, x + aside, ground(x + aside, z + ahead), z + ahead, yaw, long);
      }
      walkers.end();
    },
    dispose: walkers.dispose,
  };
}
