/**
 * Shapes that circle somebody or something: ghosts about a man in a pit, kites over a carcass, lanterns round a shrine. Each has its own oval way, height, pace and
 * size, leans into its flight and bobs as it goes; all of them are one draw.
 *
 * ```js
 * import * as THREE from 'three';
 * import { GeometryBuilder } from 'roamwright';
 * import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';
 * import { createCirclingShapes } from 'roamwright/rendering/effects/circling-shapes.js';
 * import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';
 *
 * const shade = new GeometryBuilder();
 * cowledShade(shade);
 * const ghosts = createCirclingShapes({
 *   geometry: shade.build(),
 *   material: createFaintMaterial({ opacity: 0.6, both: true }),
 *   orbits: [{ x: 0, z: 0, wide: 2.4, deep: 1.9, high: 0.6, speed: 0.4 }, { x: 0, z: 0, wide: 2.7, deep: 2.1, high: 0.8, speed: -0.3, from: 2 }],
 * });
 * const group = new THREE.Group(); // the one they circle: hung under it, they follow it
 * group.add(ghosts.mesh);
 * ghosts.at(seconds, { reach: 0.8 }); // each frame: the seconds since they began
 * ```
 *
 * @level part
 * @need ghosts, birds or lights that circle somebody, each on a way of its own
 * @module
 */
import { Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { whiteInstanceColor } from '../../geometry/builder/instance-color.js';

const STEP = 0.02, // radians ahead by which its heading is found
  ASIDE = [0, 0];

/**
 * One shape's way.
 *
 * @typedef {object} Orbit
 * @property {number} x The middle of its oval, metres; `z` likewise.
 * @property {number} z
 * @property {number} wide From there to the oval's side along x, metres.
 * @property {number} deep The same along z.
 * @property {number} high How high its shape's origin goes over the ground.
 * @property {number} speed Radians a second; under nought the other way round.
 * @property {number} [from=0] Where on its way it is at nought, radians.
 * @property {number} [size=1]
 */

/**
 * Makes them.
 *
 * @param {object} options
 * @param {import('three').BufferGeometry} options.geometry One of them, looking to +z.
 * @param {import('three').Material} options.material
 * @param {Orbit[]} options.orbits One for each.
 * @param {(spot: Vector3) => void} [options.place] Moves a spot of the ovals' plane to where it is in the mesh's own space: over a slope, turned with a house. As it is
 *   told, at height nought, if not said.
 * @param {number} [options.bob=0.11] How far each goes up and down, metres.
 * @param {number} [options.lean=0.16] Radians it leans forward, and
 * @param {number} [options.bank=0.1] radians inward.
 * @param {number} [options.order=0] When they are drawn among what is seen through (`renderOrder`).
 * @returns {{ mesh: InstancedMesh, at: (time: number, now?: { reach?: number, pace?: number, asides?: Array<[number, number] | undefined> }) => void }} The mesh, and
 *   what puts them where they are at a time, seconds: `reach` times their ovals' size, `pace` times their speed, the middle of each moved by its own of `asides`, metres
 *   in x and z.
 */
export function createCirclingShapes({ geometry, material, orbits, place = () => {}, bob = 0.11, lean = 0.16, bank = 0.1, order = 0 }) {
  const mesh = new InstancedMesh(geometry, material, orbits.length),
    [matrix, position, ahead, size, turned, facing] = [
      ...[new Matrix4(), new Vector3(), new Vector3(), new Vector3()],
      ...[new Quaternion(), new Euler(0, 0, 0, 'YXZ')],
    ];
  whiteInstanceColor(mesh);
  mesh.frustumCulled = false; // they go wherever their middle is put
  mesh.renderOrder = order;
  const putOn = (spot, orbit, aside, reach, angle) =>
    place(
      spot.set(orbit.x + aside[0] + Math.cos(angle) * orbit.wide * reach, 0, orbit.z + aside[1] + Math.sin(angle) * orbit.deep * reach),
    );
  function at(time, { reach = 1, pace = 1, asides } = {}) {
    for (let i = 0; i < orbits.length; i++) {
      const orbit = orbits[i],
        aside = asides?.[i] ?? ASIDE,
        way = orbit.speed < 0 ? -1 : 1,
        own = orbit.size ?? 1,
        angle = (orbit.from ?? 0) + time * orbit.speed * pace;
      putOn(position, orbit, aside, reach, angle);
      putOn(ahead, orbit, aside, reach, angle + STEP * way);
      facing.set(lean, Math.atan2(ahead.x - position.x, ahead.z - position.z), way * bank);
      position.y += orbit.high + Math.sin(time * 1.6 + i * 1.9) * bob;
      size.set(own, own * (0.95 + 0.07 * Math.sin(time * 2.1 + i)), own);
      mesh.setMatrixAt(i, matrix.compose(position, turned.setFromEuler(facing), size));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  at(0);
  return { mesh, at };
}
