/**
 * Camp and road-march rendering helpers: instanced fallen draught beasts rolled onto their sides
 * along a route or halt using {@link geometry/builder/instances!placeInstances | placeInstances}.
 *
 * ```js
 * const ox = await createLivestockCache().cattleGeometry(false, 0, 'ox', true);
 * placeFallenBeasts({ geometry: ox, material, parent: scene, spot: { x0: 0, z0: 0, Y: groundAt }, spots: [[1, 2, 0.4], [9, 3, 2.1]] });
 * ```
 *
 * @level place
 * @need draught beasts that have dropped along the road of an army or a caravan
 * @module
 */

import { Color } from 'three';
import { wearStill } from '../../geometry/animals/coat-breeds.js';
import { placeInstances } from '../../geometry/builder/instances.js';
import { TRS as defaultTransform } from '../../geometry/builder/primitives.js';

/** Default hide sRGB palette, roll angle and ribcage barrel height (metres) for fallen draught beasts. */
export const FALLEN_BEAST_DEFAULTS = Object.freeze({
  hides: Object.freeze([0x8a6a4a, 0xa89878, 0x5a4636]),
  rollAngle: Math.PI / 2,
  barrelHeight: 0.3,
});

/**
 * Place instanced fallen beasts laid on their sides at each `[x, z, yaw]` entry of `spots` within a
 * local spot frame, cycling through `hides` for per-instance coat tinting.
 *
 * @param {object} options
 * @param {import('three').BufferGeometry} options.geometry - Beast geometry (e.g. from `cattleGeometry`).
 * @param {import('three').Material} options.material - Tinted instanced material.
 * @param {import('three').Object3D | null} [options.parent=null] - Destination group.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame (`createSpotFrame`).
 * @param {Array<[number, number, number]>} options.spots - Placement tuples `[localX, localZ, yaw]`.
 * @param {readonly number[]} [options.hides=FALLEN_BEAST_DEFAULTS.hides] - Coat sRGB hex tones cycled across instances.
 * @param {number} [options.barrelHeight=FALLEN_BEAST_DEFAULTS.barrelHeight] - Vertical centre offset above ground in metres.
 * @param {number} [options.rollAngle=FALLEN_BEAST_DEFAULTS.rollAngle] - Roll angle in radians (`PI / 2` lies on the left side).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {import('three').InstancedMesh}
 */
export function placeFallenBeasts({
  geometry,
  material,
  parent = null,
  spot,
  spots,
  hides = FALLEN_BEAST_DEFAULTS.hides,
  barrelHeight = FALLEN_BEAST_DEFAULTS.barrelHeight,
  rollAngle = FALLEN_BEAST_DEFAULTS.rollAngle,
  transform = defaultTransform,
}) {
  const beasts = placeInstances({
    geometry,
    material,
    capacity: spots.length,
    parent,
    place(put) {
      spots.forEach(([x, z, turn], i) => {
        put(transform(spot.x0 + x, spot.Y(x, z) + barrelHeight, spot.z0 + z, 1, 1, 1, turn, 0, rollAngle), hides[i % hides.length]);
      });
    },
  });
  const hide = new Color();
  spots.forEach((_, i) => wearStill(beasts, i, hide.setHex(hides[i % hides.length])));
  return beasts;
}
