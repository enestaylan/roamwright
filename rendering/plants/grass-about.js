/**
 * The grass of a world's natural ground, about whoever walks there: thick and green where it is damp, thin and strawy where it is dry, none where feet have
 * worn it away, with flowers, stones and dead leaves among it. It bows in the wind, lies down where somebody treads and rises again. From the air the ground's
 * own colour stands for it.
 *
 * ```js
 * const meadow = createNaturalCover({ country: 'meadow' });
 * const { update, tread } = growGrass({ parent: worldGroup, camera, cover: () => meadow, groundAt: land.groundAt });
 * update(seconds); // each frame
 * tread(2, -5, 0.3); // where somebody sets a foot
 * ```
 *
 * `cover` gives what lies on the ground now (`createNaturalCover`, or the `cover` of `createNaturalGround`). `createWorld` grows it by itself over its natural land.
 *
 * @level place
 * @need grass and flowers about the walker, on ground told as data
 * @cost One draw; about a third of a millisecond where it stands thickest.
 * @module
 */
import { createOpenGrass, OPEN_GRASS } from '../../geometry/plants/open-grass.js';
import { createDrifts } from '../../geometry/plants/plant-herb.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { createWind } from '../../motion/weather/wind.js';
import { createSmallPlants } from './plant-material.js';
import { createTuftPatch } from './plant-tuft-patch.js';

const WHOLE = 42, // a patch's density where nothing is spared
  BARE = 0.42, // worn so far, hardly a blade stands
  STEEP = 0.9, // metres up in one across: over this no earth lies for it
  EYE = 2.2, // metres over the ground under which the visitor walks, and lays the grass
  FOOT = 0.4; // metres to a side of the visitor's feet

/** How many times as far as usual each ring of it stands on a level that holds nothing back. */
export const GRASS_WHOLE = Object.freeze([2, 3, 5]);

/** What flowers in it by its sward (`OPEN_GRASS`), where the ground is `damp`, `dry` or neither, or where a lawn is `left` unmown. */
export const GRASS_FLOWERS = Object.freeze({
  meadow: Object.freeze({
    damp: Object.freeze(['buttercup', 'cowParsley', 'clover']),
    fair: Object.freeze(['daisy', 'dandelion', 'clover', 'yarrow', 'poppy']),
    dry: Object.freeze(['yarrow', 'plantain', 'harebell']),
  }),
  bunches: Object.freeze({
    damp: Object.freeze(['plantain', 'dandelion']),
    fair: Object.freeze(['yarrow', 'globeThistle']),
    dry: Object.freeze(['thistle', 'everlasting', 'globeThistle']),
  }),
  // clover is what stays under the mower's blades; `left` is where nobody mows
  lawn: Object.freeze({
    damp: null,
    fair: Object.freeze(['clover']),
    dry: null,
    left: Object.freeze(['yarrow', 'plantain', 'dandelion', 'poppy', 'thistle']),
  }),
});

/**
 * @param {object} options
 * @param {THREE.Object3D} options.parent What it joins.
 * @param {THREE.Camera} options.camera The visitor's eye.
 * @param {() => ReturnType<typeof import('../../geometry/land/natural-cover.js').createNaturalCover>} options.cover What lies on the ground now.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Where grass may stand, and its leaves hang: not on a road that was laid, nor in a house.
 * @param {number | null} [options.waterLevel=null] Metres: none grows under it.
 * @param {Record<string, string[] | null> | null} [options.flowers] What flowers where it is `damp`, `fair`, `dry` and `left` unmown, by the names of `HERBS`; null for none;
 *   what the country has unless given.
 * @param {number[]} [options.reach=[1]] How many times as far as usual each ring of it stands, from the inmost.
 * @param {number} [options.seed=0] Other grass; the world's own unless given.
 * @param {ReturnType<typeof createWind>} [options.wind] The world's wind; a light one of its own unless given.
 * @returns {{ update: (seconds: number) => void, tread: (x: number, z: number, radius: number) => void, follow: (level: { detail: number }) => void,
 *   refresh: () => void, batch: object, dispose: () => void }} `batch` tells what stands (`plant-batch.js`); `refresh`, once the cover or `clearAt` has changed; `follow` takes a level of `createWorldQuality`.
 */
export function growGrass({
  parent,
  camera,
  cover,
  groundAt,
  clearAt = () => true,
  waterLevel = null,
  flowers,
  reach = [1],
  seed = 0,
  wind,
}) {
  const breeze = wind ?? createWind(),
    uTime = { value: 0 },
    { vnoise } = createNoise(seed + 211),
    { pick } = createDrifts({ vnoise }),
    hash = createHash(seed + 37),
    { batchMaterial, plantGeometry, plants, pressed } = createSmallPlants({ seed: seed * 37 + 5, uTime, ...breeze.uniforms }),
    named = cover().grass,
    blooms = flowers === undefined ? GRASS_FLOWERS[named] : (flowers ?? {}),
    held = [0, 0, 0, 0];
  let share = 1;
  const { tuftPatch } = createTuftPatch({
      ...{ camera, scene: parent, plants, plantGeometry, batchMaterial, hash, reach, clearAt },
      currentSpace: () => parent,
      density: () => WHOLE * share,
    }),
    tuftAt = createOpenGrass({
      look: OPEN_GRASS[named],
      noise: vnoise,
      ground: groundAt,
      depth: waterLevel === null ? () => -10 : (x, z) => waterLevel - groundAt(x, z),
      coverAt: (x, z, out) => cover().at(x, z, out),
      colorAt: (x, z, out) => cover().colorAt(x, z, out),
      bare: (x, z, lies) => lies[3] > BARE + 0.3 || !clearAt(x, z) || steepAt(x, z) > STEEP,
      clearOf: (x, z) => 1 - Math.min(1, cover().at(x, z, held)[3] / BARE),
      unmownAt: (x, z) => cover().unmownAt?.(x, z) ?? 0,
      flowerAt: (kind, x, z, ix, iz) => pick(blooms[kind] ?? null, x, z, hash(ix, iz, 7)),
    }),
    patch = tuftPatch(() => parent, groundAt, tuftAt);
  function steepAt(x, z) {
    const y = groundAt(x, z);
    return Math.max(Math.abs(groundAt(x + 0.8, z) - y), Math.abs(groundAt(x, z + 0.8) - y)) / 0.8;
  }
  const feet = [];
  return {
    update(seconds) {
      const { x, y, z } = camera.position,
        { trodden } = pressed;
      trodden.begin(x, z, Math.max(0, seconds - uTime.value));
      if (y - groundAt(x, z) < EYE) trodden.tread(x, z, FOOT);
      for (let i = 0; i < feet.length; i += 3) trodden.tread(feet[i], feet[i + 1], feet[i + 2]);
      feet.length = 0;
      uTime.value = seconds;
      if (!wind) breeze.update(seconds, 0);
      patch.update();
    },
    tread(x, z, radius) {
      feet.push(x, z, radius);
    },
    follow({ detail }) {
      share = Math.min(1, detail);
    },
    refresh: () => patch.refresh(-Infinity, -Infinity, Infinity, Infinity),
    batch: patch.batch,
    dispose: () => patch.release(),
  };
}
