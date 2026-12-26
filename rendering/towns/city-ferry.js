/**
 * The ferry of a town of today, which crosses its river and back, and the landings she lies at.
 *
 * ```js
 * const ferry = createCityFerry({ group: scene, uniforms: cityUniforms(), x: 20, river }); // `river` as `createCityRiver` gives it
 * ferry.update(1 / 60, seconds, camera); // each frame
 * ```
 *
 * @level place
 * @need a ferry that crosses the river of a town of today
 * @module
 */

import { CityFaces } from '../../geometry/builder/city-surface.js';
import { FERRY, LANDING, layFerry, layLanding } from '../../geometry/vehicles/ferry.js';
import { createFerryRun } from '../../motion/ships/ferry-run.js';
import { cityUniforms, createCityMaterial } from './city-material.js';
import { cityMesh } from './city-mesh.js';

const GAP = 2.2; // metres between a landing and the wall behind it

/**
 * Sets the ferry going.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.group Where she and her landings are added.
 * @param {object} options.uniforms What the town's surfaces share.
 * @param {number} options.x Where along the river the landing of this bank lies, metres.
 * @param {number} [options.over=70] How much farther along the river the other bank's landing lies, metres.
 * @param {ReturnType<typeof import('./city-river.js').createCityRiver>} options.river The river she crosses.
 * @returns {{ mesh: THREE.Mesh, update: (dt: number, seconds: number, camera: THREE.Camera) => void }}
 */
export function createCityFerry({ group, uniforms, x, over = 70, river: { level, wide, edge, wakes } }) {
  const // no street lamp shines on the river
    afloat = createCityMaterial({ ...uniforms, uLampMap: cityUniforms().uLampMap }),
    landings = new CityFaces(),
    hull = new CityFaces(),
    off = GAP + LANDING.width / 2,
    alongside = off + LANDING.width / 2 + 0.2 + FERRY.beam / 2,
    here = { x, z: edge + alongside },
    there = { x: x + over, z: edge + wide - alongside },
    velocity = { vx: 0, vz: 0 },
    run = createFerryRun({ from: here, to: there, stream: [1, 0] }),
    at = {};
  // the frame looks out over the water, its length to the right of who looks at it
  landings.place({ x: here.x, y: level, z: edge + off, ax: 1, az: 0, nx: 0, nz: 1 });
  layLanding(landings, { gap: GAP, up: -level });
  landings.place({ x: there.x, y: level, z: edge + wide - off, ax: -1, az: 0, nx: 0, nz: -1 });
  layLanding(landings, { gap: GAP, up: -level });
  layFerry(hull.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }));
  const mesh = cityMesh(hull, afloat);
  group.add(cityMesh(landings, afloat), mesh);
  wakes.followWake(mesh, FERRY.length, FERRY.beam, velocity);
  return {
    mesh,
    update(dt, seconds, camera) {
      run.at(seconds, at);
      velocity.vx = Math.sin(at.yaw) * at.pace;
      velocity.vz = Math.cos(at.yaw) * at.pace;
      // the river lifts and rocks her a little, and she leans out of her turn
      mesh.position.set(at.x, level + 0.05 * Math.sin(seconds * 0.8), at.z);
      mesh.rotation.set(0.006 * Math.sin(seconds * 0.61), at.yaw, 0.012 * Math.sin(seconds * 0.93), 'YXZ');
      wakes.updateWakes(dt, camera.position);
    },
  };
}
