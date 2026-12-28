/**
 * Who sits in a town's vehicles, seen through their windows near by: people of the crowd bent into their seats
 * (`geometry/people/seated-person.js`), a driver's hands on the wheel, the others' in their laps. A few of them are made and seen again
 * elsewhere in the street; they are made one a frame, for each is some hundredths of a second's work.
 *
 * @level whole
 * @module
 */

import * as THREE from 'three';
import { RIDERS, vehicleRider } from '../../geometry/vehicles/vehicle-jobs.js';
import { createStreetPeopleMaterial } from '../towns/street-people-material.js';

const LOOKS = RIDERS / 2, // different drivers, and as many passengers
  UNDER_A_ROOF = 0.62; // the share of the day's light that reaches a seat

/**
 * Makes the riders ready.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.group Where they are added.
 * @param {object} options.uniforms What the town's surfaces share (`cityUniforms`).
 * @param {?Array<ReturnType<typeof vehicleRider>>} [options.seated] Those of them who are made already, on workers (geometry/vehicles/vehicle-jobs.js); null where
 *   nobody is to sit in any.
 * @param {number} [options.capacity=24] The most of one person seen at once.
 * @returns {{ made: THREE.InstancedMesh[], make: () => boolean, begin: () => void, put: (frame: Float32Array, at: number, seat: number[], drives: boolean, number: number) => void,
 *   end: () => void, dispose: () => void }} `make` makes one more, and is true once all are there; each frame `begin`, then `put` for each who sits: the
 *   vehicle's matrix as sixteen numbers from `at` on, the place of the hips in it, whether it is the driver, and a whole number that picks
 *   who it is; then `end`.
 */
export function createVehicleRiders({ group, uniforms, seated = [], capacity = 24 }) {
  const material = createStreetPeopleMaterial(uniforms),
    made = [];
  material.color.setScalar(UNDER_A_ROOF);

  function make() {
    if (!seated || made.length === RIDERS) return true;
    const { position, normal, color, index } = seated[made.length] ?? vehicleRider(made.length),
      geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = `vehicle-rider-${made.length}`;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false; // their vehicles were asked for
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    made.push(mesh);
    return made.length === RIDERS;
  }

  return {
    made,
    make,
    begin() {
      for (const mesh of made) mesh.count = 0;
    },
    put(frame, at, [x, y, z], drives, number) {
      const mesh = made[(number % LOOKS) * 2 + (drives ? 0 : 1)];
      if (!mesh || mesh.count === capacity) return;
      const into = mesh.instanceMatrix.array,
        to = mesh.count++ * 16;
      for (let i = 0; i < 16; i++) into[to + i] = frame[at + i];
      for (let i = 0; i < 3; i++) into[to + 12 + i] += frame[at + i] * x + frame[at + 4 + i] * y + frame[at + 8 + i] * z;
    },
    end() {
      for (const mesh of made) {
        mesh.visible = mesh.count > 0;
        if (!mesh.count) continue;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of made) {
        group.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
    },
  };
}
