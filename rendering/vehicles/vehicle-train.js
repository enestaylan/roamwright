/**
 * Vehicles that move: up to n of one kind, each drawn again from one set of instanced meshes, its wheels turning on their axles by the
 * ground it has covered and its foremost axle turned to where it is drawn (a road's traffic, an army's train).
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   houseKit = createHouseKit({ shapes }),
 *   { movingVehicle } = createProps({ houseKit, shapes, vnoise: createNoise(5).vnoise, hash: createHash(5) }),
 *   { kitInstanced } = createHouseKitMeshes({ materials: createHouseKitMaterials() });
 * const { makeVehicles } = createVehicleTrains({ kitNew: houseKit.kitNew, kitInstanced, movingVehicle }),
 *   train = makeVehicles(scene, 4, 'oxWagon', mulberry32(7)); // up to four of them
 * train.begin(); // each frame
 * train.vehicle(0, 0, 0, 0, 1.5 * seconds); // where one is, its turn, and the metres it has rolled
 * train.end();
 * ```
 *
 * @level place
 * @need carts and wagons that roll along a road
 * @module
 */

import * as THREE from 'three';
import { splitMoving } from '../../geometry/builder/moving-parts.js';
import { poseParts } from '../../motion/machines/pose-parts.js';
import { layOnWay, vehicleLie } from '../../motion/vehicles/vehicle-rolling.js';
import { jointOnVehicle, vehicleReach } from '../../motion/vehicles/vehicle-reach.js';

const LEVEL = Object.freeze(vehicleLie()); // how one lies that stands level

/**
 * Moving vehicles, bound to a world's house kit, its kit meshes and its vehicle props.
 * @param {object} options
 * @param {Function} options.kitNew - The house kit's new builders (`createHouseKit`).
 * @param {Function} options.kitInstanced - The kit meshes' instanced meshes (`createHouseKitMeshes`).
 * @param {Function} options.movingVehicle - The vehicle props' vehicle with its moving parts apart (`createVehicleProps`).
 * @returns {{makeVehicles: Function}} `makeVehicles(group, n, kind, R, options)`: up to n vehicles of a kind of `CARTS` or of the world's own
 *   into the group, `options` as `propVehicle` takes them. It gives `beasts`, where those that draw it stand, each `{ x, z }` in metres
 *   from its middle, `joint('pole', 'tip')`, where a joint of a part is, for `pointOnVehicle`, and what draws the vehicles in a frame: `begin()`, then for each `follow(placeAt, travel, casts)`, which lays it on its
 *   way (`layOnWay`) and returns how it lies, the same object each time, or `vehicle(x, y, z, yaw, travel, casts)` where it stands level, and `end()`. `travel` is the metres it has rolled,
 *   `casts: false` one outside the shadow's reach.
 */
export function createVehicleTrains({ kitNew, kitInstanced, movingVehicle }) {
  const body = new THREE.Matrix4(),
    lean = new THREE.Euler(0, 0, 0, 'YXZ'),
    lie = { ...vehicleLie(), travel: 0 };

  const shown = mesh => {
    const count = mesh.count;
    mesh.visible = count > 0;
    if (!count) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  };
  // Vehicles outside the active shadow frustum (`casts = false`) use unshadowed clone meshes to avoid shadow-pass vertex work.
  const cloneUnshadowed = (list, group) =>
    list.map(src => {
      const mesh = new THREE.InstancedMesh(src.geometry, src.material, src.instanceMatrix.count);
      if (src.instanceColor) mesh.instanceColor = src.instanceColor;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = src.receiveShadow;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    });

  // The meshes of one moving part, and its frames in this frame.
  function drawnPart({ places, into }, { frames }, n, group) {
    const cast = kitInstanced(into, n * places.length, group);
    return { frames, cast, plain: cloneUnshadowed(cast, group) };
  }

  function makeVehicles(group, n, kind, rng, options) {
    const made = movingVehicle({ kitNew, takeApart: splitMoving }, rng, kind, options),
      posed = poseParts(made),
      parts = made.map((part, i) => drawnPart(part, posed.parts[i], n, group)),
      meshes = parts.flatMap(({ cast, plain }) => [...cast, ...plain]),
      reach = vehicleReach(made);

    function draw(casts) {
      body.makeRotationFromEuler(lean.set(lie.pitch, lie.yaw, lie.roll)).setPosition(lie.x, lie.y, lie.z);
      posed.pose(lie, body);
      for (let i = 0; i < parts.length; i++) {
        const { frames, cast, plain } = parts[i],
          list = casts ? cast : plain;
        for (let j = 0; j < frames.length; j++) for (let k = 0; k < list.length; k++) list[k].setMatrixAt(list[k].count++, frames[j]);
      }
    }
    return {
      beasts: reach.beasts,
      joint: (part, name) => jointOnVehicle(made, part, name),
      begin() {
        for (let i = 0; i < meshes.length; i++) meshes[i].count = 0;
      },
      follow(placeAt, travel = 0, casts = true) {
        lie.travel = travel;
        layOnWay(placeAt, reach, travel, lie);
        draw(casts);
        return lie;
      },
      vehicle(x, y, z, yaw, travel = 0, casts = true) {
        Object.assign(lie, LEVEL);
        lie.x = x;
        lie.y = y;
        lie.z = z;
        lie.yaw = yaw;
        lie.travel = travel;
        draw(casts);
      },
      end() {
        for (let i = 0; i < meshes.length; i++) shown(meshes[i]);
      },
    };
  }
  return { makeVehicles };
}
