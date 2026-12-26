/**
 * Horses, with or without their tack, as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can
 * move.
 *
 * ```js
 * const horse = rigHorseAtOnce(material, { hex: 0x6e4326, build: 'horse', tack: false, marked: true, detail: [2, 0] });
 * scene.add(horse.mesh);
 * horsePose(horse, 1 / 60, seconds, 0); // once a frame: the seconds since the last, the clock, and how fast it goes
 * ```
 *
 * @level whole
 * @need a horse that stands, grazes and walks
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { HABITS, SEAT, horseParts, jointsAt } from '../../geometry/animals/animal-horse-body.js';
import { horseLandmarks } from '../../geometry/animals/horse-landmarks.js';
import { WITHERS, horseBuild } from '../../geometry/animals/horse-breeds.js';
import { coatOf, maneSide } from '../../geometry/animals/animal-horse-coat.js';
import { ironsOf } from '../../geometry/animals/animal-horse-tack.js';
import { createSway } from '../../motion/animals/creature-sway.js';
import { hangIrons } from '../../motion/people/figure-astride.js';
import { bindRig, makeRig } from '../../motion/animals/quadruped-rig.js';

/**
 * A horse on its own skeleton, with a saddle, its cloth and a bridle when it is ridden: a near and a far skin for one mesh
 * (`horsePose` of motion/animals/animal-bearing.js shows the one that suits the distance), and the rig that moves it.
 * Use [2, 0] for a rider. Its high-detail group's visibility selects the skin without restarting the stride.
 * Use [q, q] to cast a column at one detail level and share the geometry between both slots.
 * Pass speed in metres per second to `horsePose` to blend walk, trot, canter and gallop. Add its return
 * value to `seat` for the rider's height. Set `graze` to 1 at rest to lower the muzzle to grass.
 * @param {THREE.Material | null} material The skin's material; null for a horse that is only posed and cast, never drawn.
 * @param {object} options
 * @param {number | number[] | 'shared'} options.hex Its coat's colour (sRGB hex, or linear [r, g, b]); 'shared' for a skin that takes its colours later (`horseCoats`).
 * @param {number} [options.cloth] The saddle cloth's colour (sRGB hex).
 * @param {boolean} [options.tack] Saddled and bridled.
 * @param {string} [options.build] Its build's name (`horseBuild` of geometry/animals/horse-breeds.js).
 * @param {boolean | number} [options.marked] False for a plain coat, true for markings chosen by colour, or a seed
 *   for socks and a blaze or smaller facial marks. Use the same seed for both worker skins.
 * @param {number[]} [options.detail] The two skins' levels of detail, [near, far] (0 far, 1 between, 2 near).
 * @param {object[]} options.parts The two skins' arrays, [near, far], as `horseWork` gives them: a horse is sculpted by a worker, or in steps, and
 *   only put together here.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.options]
 * @param {boolean} [options.apart=false] Whether the far skin has a mesh of its own on the same bones, `farMesh`, for a figure that shows one or the other.
 * @returns {{ mesh: THREE.SkinnedMesh, farMesh: THREE.SkinnedMesh | null, rig: object, near: THREE.BufferGeometry, far: THREE.BufferGeometry, seat: number, girth: number, irons: { hung: THREE.Vector3[], now: THREE.Vector3[] } | null, s: Float32Array, grazeBend: number[] }}
 *   seat: how high its rider sits, metres; girth: how thick its barrel is against a riding horse's; irons: where its stirrups' treads are (`hangIrons` of motion/people/figure-astride.js); s: the channels of its bearing; grazeBend: the neck and head angles to crop grass.
 */
function rigHorse(material, { hex, cloth, tack, build, marked, detail, parts, options = NO_ANIMAL_OPTIONS, apart = false }) {
  const plan = horseBuild(build, options),
    scale = WITHERS * plan.size,
    A = horseLandmarks(plan),
    { joints, lids, feet } = jointsAt(A, plan, scale),
    rig = makeRig(joints, feet, HABITS),
    near = geometryOf(parts[0]),
    far = detail[1] === detail[0] ? near : geometryOf(parts[1]),
    mesh = new THREE.SkinnedMesh(near, material),
    farMesh = apart ? new THREE.SkinnedMesh(far, material) : null;
  rig.lids = lids;
  bindRig(mesh, rig, farMesh ? [farMesh] : []);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, 1.1, 0.2).multiplyScalar(Math.max(1, plan.size)),
    2.6 * Math.max(1, plan.size),
  );
  // Let the muzzle reach the grass, with the face almost vertical and the neck's three lengths
  // bent equally along the line from withers to poll.
  const y = A.poll[0] - A.neck[0],
    z = A.poll[1] - A.neck[1],
    drop = A.neck[0] - 0.42 * plan.head,
    arc = 0.13,
    slope = Math.asin(Math.min(1, drop / ((Math.hypot(y, z) * (1 + 2 * Math.cos(arc))) / 3))),
    bend = Math.atan2(y, z) + slope,
    grazeBend = [bend - arc, arc, 0.58 - bend - arc, arc];
  return {
    mesh,
    farMesh,
    rig,
    near,
    far,
    seat: SEAT * scale,
    girth: plan.girth,
    irons: tack ? hangIrons(rig, ironsOf(plan), scale) : null,
    s: new Float32Array(6),
    grazeBend,
    sway: createSway(),
    maneSide: maneSide(coatOf(hex ?? 0, marked).seed),
  };
}

/**
 * `rigHorse` with its skins sculpted here and now, some tenths of a second, where nothing waits for a frame: a test, an example, a
 * tool. It takes what `rigHorse` takes, without `parts`, and `barding`, its armour's colour (sRGB hex), when it is a barded
 * warhorse.
 *
 * @param {import('three').Material} material What it is drawn with.
 * @param {object} options
 * @param {number} options.hex Its coat, an sRGB hex colour.
 * @param {number} [options.cloth=0x6a2a26] Its saddle cloth, an sRGB hex colour.
 * @param {boolean} [options.tack=true] Whether it is saddled and bridled.
 * @param {string | object} [options.build='horse'] A build by name, or a world's own.
 * @param {boolean} [options.marked=true] Whether it may have white on its face and legs.
 * @param {number[]} [options.detail] How finely the near and the far skin are shaped.
 * @param {object} [options.options] As for `rigHorse`.
 * @returns {object} What `rigHorse` returns.
 */
function rigHorseAtOnce(
  material,
  { hex, cloth = 0x6a2a26, tack = true, build = 'horse', marked = true, detail = [2, 0], options = NO_ANIMAL_OPTIONS, barding = null },
) {
  const parts = detail.map((q, k) =>
    k && q === detail[0]
      ? null
      : horseParts(hex, { cloth, tack, build: horseBuild(build, options), detail: q, marked, kit: options, barding }),
  );
  return rigHorse(material, { hex, cloth, tack, build, marked, detail, parts, options });
}

export { rigHorse, rigHorseAtOnce };
