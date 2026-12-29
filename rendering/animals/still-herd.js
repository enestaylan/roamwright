/**
 * Horses that stand or lie in numbers at a place (a camp's lines, a battlefield), drawn from a small stock of poses (rendering/animals/animal-still-cast.js) as
 * instances, each with its own coat on the one skin they share. A builder puts them down one by one as it would cast them (rendering/animals/animal-horse-still.js),
 * and nothing of a horse is shaped on the page: a camp of a hundred costs the frame a hundred matrices. Near the eye they are the full body, further off
 * lighter skins (rendering/animals/static-beast-lod.js).
 *
 * ```js
 * const herds = createStillHerds({ camera, material: () => new THREE.MeshStandardMaterial() });
 * const herd = herds({ ticks: [] }); // the space the camp stands in
 * herd.standing(0, 0, -6, 1, [0.3, 0.2, 0.1], mulberry32(5), true); // x, y, z, the way it faces, its coat, and whether it grazes
 * await herd.raise(scene);
 * ```
 *
 * @level place
 * @need the horses of an army's camp that stand at their lines or lie on a battlefield
 * @module
 */
import * as THREE from 'three';
import { horseCoats } from '../../geometry/animals/animal-horse-coat.js';
import { coatBySeed, packCoat } from '../../geometry/animals/coat-breeds.js';
import { drawStill, placeStill } from './animal-horse-still.js';
import { STILL_POSES, sideUp, stillWork } from './animal-still-cast.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { poseBinder } from './crowd-herd.js';
import { markSharedGeometry } from '../gpu/dispose-meshes.js';
import { createStaticBeastLod } from './static-beast-lod.js';

const ALIVE = ['standing', 'grazing'],
  DEAD = ['fallen'],
  SIZES = 0.08, // how far the largest of a herd is from the smallest, a share of a horse's size
  COAT_SEEDS = 4096,
  PLAIN = { points: 0, white: 0, pale: 0, mark: 0 }; // a coat of one colour (geometry/animals/coat-breeds.js)

// The poses of a list of stances that a horse of one stance may take, by their numbers in the cast.
function posesOf(stances) {
  const of = {};
  let from = 0;
  for (const stance of stances) {
    of[stance] = STILL_POSES[stance].map((_, k) => from + k);
    from += STILL_POSES[stance].length;
  }
  return of;
}
const POSES = { ...posesOf(ALIVE), ...posesOf(DEAD) },
  LYING = [-1, 1].map(side => POSES.fallen.filter(k => sideUp(k) === side)); // on the one side and on the other

/**
 * @typedef {object} StillHerd
 * @property {(x: number, y: number, z: number, yaw: number, col: number[], R: () => number, graze?: boolean, plain?: boolean) => void} standing Puts down a horse that
 *   stands at (x, y, z) metres facing yaw, its coat linear [r, g, b], its head up or down at its fodder; `R` is drawn from as often as the caster's.
 *   A `plain` one is the one colour all over, with no dark mane or legs, no dapples and no white: a white horse.
 * @property {(x: number, y: number, z: number, yaw: number, col: number[], R: () => number) => void} fallen A dead one, on its side.
 * @property {(parent: THREE.Object3D) => Promise<void>} raise Stands them all under `parent`, each drawn in the skin for where the eye is.
 */

/**
 * Makes a world's still herds. The poses are cast once for them all, on the pool's workers or over the page's frames.
 * @param {object} options
 * @param {() => THREE.Material} options.material The tinted material a herd's beasts are drawn with, which paints a coat on a shared skin (rendering/materials/coat-marks.js).
 * @param {{ position: { x: number, z: number } }} options.camera
 * @param {(job: string, input: object) => Promise<object>} [options.run] The worker pool's runner; without one the page casts.
 * @param {string} [options.job='still horses'] The workers' job name (`stillWork`).
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.options]
 * @param {(mesh: THREE.Object3D) => Promise<void>} [options.warmShaders]
 * @param {number} [options.finestDistance=12] Metres within which the nearest are drawn in the full near skin.
 * @param {number | (() => number)} [options.finestLimit=8] How many of a herd may be.
 * @param {number} [options.midRange=120] Metres from the herd's edge within which it is drawn in the middle skin.
 * @param {number} [options.farRange=900] And in the far one, beyond which it is not drawn.
 * @returns {(space: { ticks: Array<Function>, holding?: number }) => StillHerd} Starts a herd in a space, whose `ticks` run every frame; its skins are not chosen while
 *   the space is `holding` what is raised in it back (rendering/batches/set-raise.js), for whoever holds it shows it.
 */
function createStillHerds({
  material,
  camera,
  options,
  run = (_job, input) => overFrames(stillWork(input, options)),
  job = 'still horses',
  warmShaders,
  finestDistance = 12,
  finestLimit = 8,
  midRange = 120,
  farRange = 900,
}) {
  const casts = new Map();
  // The stock's geometries in one skin, a pose to each.
  function stock(stances, lod) {
    const key = stances + lod;
    if (!casts.has(key)) {
      const cast = run(job, { stances, lod }).then(arrays => {
        const bind = poseBinder(arrays);
        return arrays.poses.map(pose => markSharedGeometry(bind(pose)));
      });
      casts.set(key, cast);
      cast.catch(() => casts.delete(key)); // the next to ask tries again
    }
    return casts.get(key);
  }

  return function stillHerd(space) {
    const herds = new Map(); // by their stances: a pose's matrices and coats, a list to each pose
    function put(stances, pose, own, x, y, z, yaw, col, plain = false) {
      if (!herds.has(stances)) {
        for (const lod of [0, 1]) stock(stances, lod); // shaped while the rest of the place is
        herds.set(stances, []);
      }
      const kept = (herds.get(stances)[pose] ??= { matrices: [], colors: [] }),
        { rows, body } = horseCoats(col),
        size = 1 + SIZES * (own.clock / 60 - 0.5),
        seed = own.seed * (COAT_SEEDS / 100),
        coat = coatBySeed(rows, seed, body);
      if (plain) Object.assign(coat, PLAIN);
      kept.matrices.push(placeStill(new THREE.Matrix4(), [x, y, z], yaw, own.above).scale(new THREE.Vector3(size, size, size)));
      kept.colors.push(new THREE.Color(...packCoat(coat)));
    }
    const pick = (poses, share) => poses[Math.min(poses.length - 1, Math.floor(share * poses.length))];
    return {
      standing(x, y, z, yaw, col, R, graze = false, plain = false) {
        const own = drawStill(R, col, false);
        put(ALIVE, pick(graze ? POSES.grazing : POSES.standing, own.which), own, x, y, z, yaw, col, plain);
      },
      fallen(x, y, z, yaw, col, R) {
        const own = drawStill(R, col, true);
        put(DEAD, pick(LYING[own.above > 0 ? 1 : 0], own.which), own, x, y, z, yaw, col);
      },
      async raise(parent) {
        const updates = [];
        for (const [stances, poses] of herds) {
          const [far, mid] = await Promise.all([stock(stances, 0), stock(stances, 1)]),
            { update } = createStaticBeastLod({
              groups: poses
                .map(({ matrices, colors }, k) => ({
                  matrices,
                  colors,
                  material: material(),
                  near: () => stock(stances, 2).then(full => full[k]),
                  mid: mid[k],
                  far: far[k],
                }))
                .filter(Boolean),
              camera,
              parent,
              finestDistance,
              finestLimit,
              midRange,
              farRange,
              warmShaders,
            });
          update(); // shown in the skin for where the eye is now, so that it is compiled and handed over with the rest
          updates.push(update);
        }
        herds.clear();
        space.ticks.push(() => {
          if (!space.holding) for (const update of updates) update();
        });
      },
    };
  };
}

export { createStillHerds };
