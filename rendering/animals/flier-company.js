/**
 * A company of large fliers with riders (great insects, moths, anything a world gives clear wings), drawn together from the near to the far.
 *
 * ```js
 * const riders = createRiddenFlierCompany({
 *   ...{ count: 4, bodies: [atOnce(limbedSkins(PROWLER, {}))[0]], tailRoot: -0.5, time: { value: 0 } }, // a body with its rider and wings in one skin
 *   material: () => new THREE.MeshStandardMaterial(),
 * });
 * scene.add(riders.group);
 * ```
 *
 * @level place
 * @need riders on giant winged insects that fly in formation
 * @module
 */
import { companyMotion } from '../bodies/crowd-motion.js';
import { detailLens } from '../../runtime/frames/detail-range.js';
import { createMovingCrowd } from './moving-crowd.js';

/** How the wings beat and the tail sways when a world does not say (`companyMotion`). */
const DEFAULT_BEAT = { rate: 6, swing: 0.5, lag: 1.5, glide: 0.08 },
  DEFAULT_SWAY = { rate: 1.25, wave: 0.6, reach: [0.05, 0.03] },
  NUMBERS = 8, // to each flier: x, y, z, ry, rx, rz, how hard it beats and how its tail curls
  OWN_TIME = 2.39; // radians between one flier's beat and the next one's

/**
 * Draws a company from bodies a world has built, wings and riders in the same skin.
 *
 * @param {object} options
 * @param {number} options.count
 * @param {object[]} options.bodies One to three skins, the finest first (hide-builder.js, `parts({ skinned: false, limbs: true })`): nose to +z, each point of a
 *   wing with how far out from its hinge it lies in `aLimb`, every other point with 0.
 * @param {(motion: object) => import('three').Material} options.material Makes the hide this company's own motion moves; asked once for the
 *   bodies and once for the clear wings.
 * @param {number} options.tailRoot Local z in metres. Only the body behind it sways.
 * @param {{ y: number, z: number }} [options.tailJoint] Where on its middle line a pose's `curl` begins.
 * @param {number} [options.splitZ=0] Local z in metres that separates the fore wings from the more delayed hind wings.
 * @param {{ value: number }} options.time The clock uniform, in seconds.
 * @param {(camera: import('three').Camera) => number} [options.lens=detailLens] How much nearer the camera's lens brings things.
 * @param {number} [options.within=40] Metres through a lens of 1 within which a flier has its finest skin and casts a shadow.
 * @param {number} [options.beyond=160] And past which it has its lightest.
 * @param {{ rate: number, swing: number, lag: number, glide: number, lift?: number }} [options.beat] How its wings beat, and
 * @param {{ rate: number, wave: number, reach: [number, number] }} [options.sway] how its tail sways, as `companyMotion` takes them.
 * @returns {{ group: import('three').Group, place: Function, draw: (camera: import('three').Camera) => void, dispose: () => void }} `place(i, pose, beat)` sets flier i for
 *   this frame (pose: { x, y, z, ry, rx, rz, curl? }: turned by ry, tipped by rx, rolled by rz, its tail curled by so many radians to a metre; beat: 0 gliding
 *   to 1 beating hard); `draw(camera)` hands the frame's places to the card once every flier is placed.
 */
export function createRiddenFlierCompany({
  count,
  bodies: [near, far, speck],
  material,
  tailRoot,
  tailJoint,
  splitZ = 0,
  time,
  lens = detailLens,
  within = 40,
  beyond = 160,
  beat = DEFAULT_BEAT,
  sway = DEFAULT_SWAY,
}) {
  const motion = companyMotion({ time, beat, sway, tailRoot, tailJoint, splitZ }),
    crowd = createMovingCrowd({
      bodies: { near, far, speck },
      material: material(motion),
      film: material(motion.film),
      motion,
      values: { aFlier: 3 },
      count,
      within,
      beyond,
      name: 'Ridden fliers',
    }),
    poses = new Float64Array(count * NUMBERS),
    own = [0, 0, 0];
  return {
    group: crowd.group,
    dispose: crowd.dispose,
    place(i, { x, y, z, ry, rx, rz, curl = 0 }, strength) {
      const at = i * NUMBERS;
      poses[at] = x;
      poses[at + 1] = y;
      poses[at + 2] = z;
      poses[at + 3] = ry;
      poses[at + 4] = rx;
      poses[at + 5] = rz;
      poses[at + 6] = strength;
      poses[at + 7] = curl;
    },
    draw(camera) {
      crowd.begin(camera.position, lens(camera));
      for (let i = 0; i < count; i++) {
        const at = i * NUMBERS;
        own[0] = i * OWN_TIME;
        own[1] = poses[at + 6];
        own[2] = poses[at + 7];
        crowd.place(poses[at], poses[at + 1], poses[at + 2], poses[at + 3], 1, own, undefined, poses[at + 4], poses[at + 5]);
      }
      crowd.end();
    },
  };
}
