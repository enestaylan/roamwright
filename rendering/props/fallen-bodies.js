/**
 * The dead of an old battlefield, or beasts asleep, as copies of one posed body: each lies as it fell, on its own bearing, tipped with the slope of the
 * ground it lies on, no two of one size or shade. One draw for all that share a shape. (`strewFallen` of geometry/props/remains.js lays a field of
 * bodies built one by one; a crowd that moves is another matter.)
 *
 * ```js
 * import { BoxGeometry, MeshLambertMaterial } from 'three';
 * import { mulberry32 } from 'roamwright';
 * import { layBodies } from 'roamwright/rendering/props/fallen-bodies.js';
 *
 * layBodies({
 *   parent: scene,
 *   geometry: new BoxGeometry(1, 0.5, 4), // a posed body, lying along z
 *   material: new MeshLambertMaterial({ vertexColors: true }),
 *   places: [[0, 0], [9, 4]],
 *   ground: (x, z) => 0.1 * x,
 *   random: mulberry32(4),
 * });
 * ```
 *
 * @level part
 * @need many dead or sleeping beasts over hilly ground
 * @module
 */
import * as THREE from 'three';
import { placeInstances } from '../../geometry/builder/instances.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { TAU } from '../../math/numbers/scalar.js';

const UP = new THREE.Vector3(0, 1, 0),
  BURNT = (tint, light) => tint.setRGB(light, light, light);

/**
 * Lays them.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent
 * @param {THREE.BufferGeometry} options.geometry One body as it lies, its foot at y = 0.
 * @param {THREE.Material} options.material
 * @param {number[][]} options.places Where each lies, `[x, z]` metres from `origin`.
 * @param {(x: number, z: number) => number} options.ground The ground's height there, metres.
 * @param {{ x: number, z: number }} [options.origin] The middle of the field in its parent.
 * @param {() => number} options.random Repeatable numbers.
 * @param {[number, number]} [options.size] The smallest and the largest, times the body itself.
 * @param {[number, number]} [options.shade] The darkest and the lightest.
 * @param {(tint: THREE.Color, light: number, x: number, z: number) => THREE.Color} [options.paint] Writes the colour of one from its shade and place;
 *   grey unless told.
 * @param {number} [options.tip=0.12] How far one may lean off its own slope, radians to and fro.
 * @param {boolean} [options.castShadow=true]
 * @returns {THREE.InstancedMesh}
 */
export function layBodies({
  parent,
  geometry,
  material,
  places,
  ground,
  origin = { x: 0, z: 0 },
  random,
  size: [least, most] = [0.88, 1.1],
  shade: [dark, light] = [0.58, 0.98],
  paint = BURNT,
  tip = 0.12,
  castShadow = true,
}) {
  const normal = new THREE.Vector3(),
    tilt = new THREE.Quaternion(),
    lie = new THREE.Matrix4();
  return placeInstances({
    ...{ parent, geometry, material, capacity: places.length, castShadow },
    place(put, tint) {
      for (const [x, z] of places) {
        normal.set(ground(x - 1, z) - ground(x + 1, z), 2, ground(x, z - 1) - ground(x, z + 1)).normalize();
        lie.makeRotationFromQuaternion(tilt.setFromUnitVectors(UP, normal));
        const about = random() < 0.5 ? 0 : Math.PI,
          size = least + (most - least) * random(),
          own = dark + (light - dark) * random();
        lie.setPosition(origin.x + x, ground(x, z), origin.z + z);
        lie.multiply(TRS(0, 0, 0, size, size, size, TAU * random() + about, (random() - 0.5) * tip, 0));
        put(lie, paint(tint, own, x, z));
      }
    },
  });
}

/**
 * Lets the sky's light catch the high edges of a body that lies on its side: what a posed body's colours go through before it is laid.
 *
 * @param {number} strength How much, added to colours of 0 to 255: 12 for one seen from afar, 33 close by.
 * @param {number[]} [sky] The light's red, green and blue, shares.
 * @returns {(parts: { normal: ArrayLike<number>, color: Uint8Array }) => void} Changes a body's colours by its normals (each -127 to 127), the edges that
 *   look along +x, uppermost as it lies, the most.
 */
export const skylitEdges =
  (strength, sky = [0.43, 0.72, 1]) =>
  ({ normal, color }) => {
    for (let i = 0; i < color.length; i += 3) {
      const edge = Math.max(0, normal[i] / 127) ** 4 * strength;
      for (let k = 0; k < 3; k++) color[i + k] = Math.min(255, color[i + k] + edge * sky[k]);
    }
  };
