/**
 * The fires of a great camp seen from far off: a small flame each, hundreds of them in one mesh, laid on the ground where people sit. They are only what is
 * seen of a fire from hundreds of metres away: one that is come near to is a `cookfire` with its effects and light (docs/make-a-thing.md). Worker-safe.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createUnitShapes } from 'roamwright';
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 * import { distantFires } from 'roamwright/geometry/props/distant-fires.js';
 *
 * const flames = new GeometryBuilder();
 * distantFires(flames, createUnitShapes(), scatteredPlaces({ count: 400, area: [-300, 60, 300, 500] }));
 * const starscape = new THREE.Mesh(flames.build(), new THREE.MeshBasicMaterial({ color: 0xff8a34 }));
 * ```
 *
 * @level part
 * @need the campfires of an army or a crowd, seen from far off
 * @module
 */
import { TRS } from '../builder/primitives.js';

/**
 * @param {{ add: Function }} builder Takes the flames, white: the material gives them their colour.
 * @param {{ cone6: import('three').BufferGeometry }} shapes Unit shapes (`createUnitShapes`).
 * @param {import('../ground/scattered-places.js').ScatteredPlace[]} places
 * @param {object} [options] Metres.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height; level at 0 unless told.
 * @param {number} [options.wide=0.42]
 * @param {number} [options.high=0.5] The lowest of them.
 * @param {number} [options.more=0.3] How much higher another may be.
 */
export function distantFires(builder, shapes, places, { groundAt = () => 0, wide = 0.42, high = 0.5, more = 0.3 } = {}) {
  for (const { x, z, turn, share } of places)
    builder.add(shapes.cone6, [1, 1, 1], TRS(x, groundAt(x, z), z, wide, high + share * more, wide, turn));
}
