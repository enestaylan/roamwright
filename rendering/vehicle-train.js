// Vehicles that move: up to n carts or wagons of one build, each drawn again from one set of instanced meshes, its wheels apart
// and turned on their axles by the ground it has covered (a road's traffic, an army's train).
import * as THREE from 'three';
import { C, TRS } from '../geometry/primitives.js';
import { CART_WHEELS, WAGON_WHEELS } from '../geometry/prop-vehicles.js';

/**
 * Moving vehicles, bound to a world's house kit, its kit meshes and its vehicle props.
 * @param {object} o
 * @param {Function} o.kitNew - The house kit's new builders (`createHouseKit`).
 * @param {Function} o.kitAt - The house kit's build at a place.
 * @param {Function} o.kitInstanced - The kit meshes' instanced meshes (`createHouseKitMeshes`).
 * @param {Function} o.propCart - The vehicle props' cart (`createVehicleProps`).
 * @param {Function} o.propWagon - The vehicle props' wagon.
 * @param {Function} o.propWheel - The vehicle props' wheel.
 * @returns {{makeVehicles: Function}} `makeVehicles(group, n, kind, R)`: up to n vehicles of a kind ('cart', 'openWagon' or
 * 'wagon') into the group, as `{ begin(), vehicle(x, y, z, yaw, travel, casts), end() }`: begin() each frame, vehicle() for each
 * (`travel` the metres it has rolled, `casts: false` one outside the shadow's reach), end().
 */
export function createVehicleTrains({ kitNew, kitAt, kitInstanced, propCart, propWagon, propWheel }) {
  const KINDS = {
      cart: { build: (B, r) => propCart(B, r, false), wheels: CART_WHEELS },
      openWagon: { build: (B, r) => propWagon(B, r, 'empty', false), wheels: WAGON_WHEELS },
      wagon: { build: (B, r) => propWagon(B, r, true, false, [0, 1.15, 4.25]), wheels: WAGON_WHEELS },
    },
    WHEEL_WOOD = 0x3f3123; // the wheels' timber, weathered darker than the bed
  const _m = new THREE.Matrix4(),
    _w = new THREE.Matrix4(),
    _turn = new THREE.Matrix4();

  const shown = mesh => {
    const count = mesh.count;
    mesh.visible = count > 0;
    if (!count) return;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Up to n vehicles of a kind ('cart' or 'wagon') into group: begin() each frame, vehicle() for each, end().
  // Vehicles outside the active shadow frustum (`casts = false`) use unshadowed clone meshes to avoid shadow-pass vertex work.
  function makeVehicles(group, n, kind, rng) {
    const { build, wheels } = KINDS[kind],
      // TRS hands back one shared scratch matrix: each wheel keeps its own copy, or every wheel lands on the last one's place
      wheelOffsets = wheels.map(at => TRS(at[0], at[1], at[2], 1, at[3], at[3]).clone()),
      body = kitNew(),
      wheel = kitNew();
    kitAt(body, 0, 0, 0, 0, false, build, rng);
    kitAt(wheel, 0, 0, 0, 0, false, B => propWheel(B, 0, 0, 0, 1, C(WHEEL_WOOD)), rng); // a wheel of unit radius
    const cloneUnshadowed = list =>
      list.map(src => {
        const m = new THREE.InstancedMesh(src.geometry, src.material, src.instanceMatrix.count);
        if (src.instanceColor) m.instanceColor = src.instanceColor;
        m.frustumCulled = false;
        m.castShadow = false;
        m.receiveShadow = src.receiveShadow;
        m.count = 0;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        group.add(m);
        return m;
      });
    const shadowBeds = kitInstanced(body, n, group),
      shadowRims = kitInstanced(wheel, n * wheels.length, group),
      plainBeds = cloneUnshadowed(shadowBeds),
      plainRims = cloneUnshadowed(shadowRims),
      allBeds = [...plainBeds, ...shadowBeds],
      allRims = [...plainRims, ...shadowRims];
    return {
      begin() {
        for (let i = 0; i < allBeds.length; i++) allBeds[i].count = 0;
        for (let i = 0; i < allRims.length; i++) allRims[i].count = 0;
      },
      // A vehicle at (x, y, z), its pole or shafts toward yaw, having rolled `travel` metres.
      vehicle(x, y, z, yaw, travel = 0, casts = true) {
        const beds = casts ? shadowBeds : plainBeds,
          rims = casts ? shadowRims : plainRims;
        _m.makeRotationY(yaw).setPosition(x, y, z);
        for (let i = 0; i < beds.length; i++) beds[i].setMatrixAt(beds[i].count++, _m);
        for (let w = 0; w < wheels.length; w++) {
          const r = wheels[w][3];
          _w.copy(_m)
            .multiply(wheelOffsets[w])
            .multiply(_turn.makeRotationX(travel / r));
          for (let i = 0; i < rims.length; i++) rims[i].setMatrixAt(rims[i].count++, _w);
        }
      },
      end() {
        for (let i = 0; i < allBeds.length; i++) shown(allBeds[i]);
        for (let i = 0; i < allRims.length; i++) shown(allRims[i]);
      },
    };
  }
  return { makeVehicles };
}
