/**
 * A troop of small apes that live where a place puts them, on a ledge, a roof or a ship's rail: each sits, scratches and looks about by itself, in a coat as fine as its distance
 * asks.
 *
 * ```js
 * import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
 * import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createPrimateTroop } from 'roamwright/rendering/animals/primate-troop.js';
 * import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
 *
 * const look = { breed: 'ape', h: 0.4 },
 *   [far, near] = atOnce(canineWork(look, 1)).map(geometryOf);
 * const troop = createPrimateTroop([[0, 2, 0, 0], [1.5, 2, 0.3, 1]], { look, skins: Promise.resolve([near, near, far]), material: creatureMaterial(), random: mulberry32(3) });
 * scene.add(troop.mesh);
 * troop.shift({ x: 0, z: 0 }, 0, camera.position); // each frame
 * ```
 *
 * @level place
 * @need monkeys on a roof, a cliff or a ship
 * @module
 */
import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { canineRig } from '../../geometry/animals/canine-body.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { bindRig } from '../../motion/animals/quadruped-rig.js';

const STEP = 0.1, // the longest step of its clock, seconds
  REACH = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.7), // about one of them at size 1, however it sits
  SELDOM = 4; // of how many frames one far off is moved on one, unless `seldom` says so

/**
 * Makes a troop.
 *
 * @param {Array<[number, number, number, number]>} spots Where each sits, [x, y, z, yaw], x and z from an origin; a spot may be moved later.
 * @param {object} options
 * @param {object} options.look What they all are: their `breed` and colours, and `h`, their size.
 * @param {Promise<THREE.BufferGeometry[]>} options.skins Their near, middle and far skin (`canineWork` of a detail of 2 and of 1 gives them); one troop's serve every other.
 * @param {THREE.Material} options.material What they are drawn with.
 * @param {() => number} options.random Gives each its size and its habits.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.kit] What the world tells the animal kit.
 * @param {[number, number]} [options.within=[7, 40]] Metres within which one has its near skin, and its middle one.
 * @param {number} [options.seldom=4] Of how many frames one past them is moved on one; 1 moves it on each.
 * @param {[number, number]} [options.sizes=[0.85, 1.15]] The smallest and the largest of them.
 * @returns {{ mesh: THREE.Group, shift: (origin: { x: number, z: number }, time: number, eye: { x: number, y: number, z: number }) => void }} What is drawn of them, and what
 *   sets each in its place and lets it live. On a moving deck the eye and the spots share the hull's frame.
 */
export function createPrimateTroop(
  spots,
  { look, skins, material, random, kit = NO_ANIMAL_OPTIONS, within = [7, 40], seldom = SELDOM, sizes: [least, most] = [0.85, 1.15] },
) {
  const mesh = new THREE.Group(),
    apes = [],
    born = spots.map(() => ({ size: least + random() * (most - least), seed: random() })); // drawn now, whenever the skins come
  let last = null,
    frame = 0;

  function raise(geometries, { size, seed }) {
    const { rig } = canineRig(look, kit),
      group = new THREE.Group(),
      levels = geometries.map(geometry => {
        const skin = new THREE.SkinnedMesh(geometry, material);
        skin.castShadow = skin.receiveShadow = true;
        skin.boundingSphere = REACH.clone();
        return skin;
      });
    bindRig(levels[0], rig, levels.slice(1));
    group.add(...levels);
    group.scale.setScalar(look.h * size * (kit.canineGirth ?? 1));
    mesh.add(group);
    const ape = { rig, group, seed, levels, pose: 'sit', x: 0, y: 0, z: 0, yaw: 0, fixY: null, speed: 0, hs: null, ground: () => ape.y };
    return ape;
  }

  skins.then(geometries => {
    apes.push(...born.map(one => raise(geometries, one)));
    last = null;
  });

  return {
    mesh,
    shift(origin, time, eye) {
      const dt = last === null ? 0 : Math.min(STEP, Math.max(0, time - last));
      frame++;
      for (let i = 0; i < apes.length; i++) {
        const ape = apes[i],
          spot = spots[i];
        ape.x = origin.x + spot[0];
        ape.y = spot[1];
        ape.z = origin.z + spot[2];
        ape.yaw = spot[3];
        const away = Math.hypot(eye.x - ape.x, eye.y - ape.y, eye.z - ape.z),
          level = away < within[0] ? 0 : away < within[1] ? 1 : 2;
        for (let k = 0; k < ape.levels.length; k++) ape.levels[k].visible = k === level;
        ape.group.position.set(ape.x, ape.y, ape.z);
        ape.group.rotation.y = ape.yaw;
        // one far off is moved on now and then, by as many frames' time
        if (level < 2 || last === null) caninePose(ape, dt, time, null, ape.ground, null);
        else if ((frame + i) % seldom === 0) caninePose(ape, dt * seldom, time, null, ape.ground, null);
      }
      last = apes.length ? time : null;
    },
  };
}
