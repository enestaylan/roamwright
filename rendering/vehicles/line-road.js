/**
 * Vehicles that drive along lines of a map, and all that is drawn of them: cars and buses over a bridge, a tram on its rails with the wire over it, their lamps on the
 * road by night. For a road without a plan of streets; `createCityTraffic` is for a planned quarter.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   glassUniforms = cityGlassUniforms(uniforms, null),
 *   over = [[0, 0], [400, 30]],
 *   back = [...over].reverse(),
 *   road = createLineRoad({
 *     group: scene, uniforms, glassUniforms, pool, renderer, scene, camera, heightAt,
 *     lines: [
 *       { line: over, out: 6, kinds: ['saloon', 'taxi', 'van'], every: 6, pace: 9 },
 *       { line: back, out: 6, kinds: ['saloon', 'hatch', 'bus'], every: 7, pace: 9 },
 *       ...[over, back].map(line => ({ line, out: 1.7, kinds: ['tram'], every: 80, stops: [120] })),
 *     ],
 *     rails: [{ line: over, tracks: [-1.7, 1.7], posts: 9 }],
 *   });
 * road.update(1 / 60, seconds, false); // each frame; `true` once it is dark
 * ```
 *
 * @level place
 * @need cars, buses and a tram on a road or a bridge of a map, without a street plan
 * @module
 */

import { CityFaces } from '../../geometry/builder/city-surface.js';
import { layTramTrack } from '../../geometry/towns/tram-line.js';
import { orderVehicles } from '../../geometry/vehicles/vehicle-jobs.js';
import { createLineTraffic } from '../../motion/towns/line-traffic.js';
import { createFirstDraws } from '../loading/unseen-draws.js';
import { createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';
import { createStreetBeams } from './street-beams.js';
import { createStreetTrafficView } from './street-traffic-view.js';
import { createVehicleFleet } from './vehicle-fleet.js';

/**
 * Sets them going.
 *
 * @param {object} o
 * @param {readonly import('../../motion/towns/line-traffic.js').TrafficLine[]} [o.lines=[]] The lanes, and what drives along each.
 * @param {ReturnType<typeof import('../../motion/towns/street-traffic.js').createStreetTraffic>} [o.traffic] What drives there in place of `lines`: that of `createRoadLife`, which whoever made it updates.
 * @param {object[]} [o.rails=[]] Rows for `layTramTrack` (geometry/towns/tram-line.js), without `heightAt`.
 * @param {object[]} [o.standing=[]] What stands parked, as `standingCars` gives it.
 * @param {(x: number, z: number) => number} o.heightAt How high the road lies, metres.
 * @param {number} [o.seed=0] The same seed gives the same traffic.
 * @param {import('./vehicle-material.js').VehicleHabits} [o.habits] What their signs and plates say and how dirty they are.
 * @param {number} [o.reach=1] How far the vehicles' finer forms reach, in shares of the usual.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] The world's own list of kinds, where a page has more than one world.
 * @param {THREE.Object3D} o.group Where it is added.
 * @param {object} o.uniforms What the town's surfaces share (`cityUniforms`).
 * @param {object} o.glassUniforms What its windows share (`cityGlassUniforms`).
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} o.pool Workers that do `vehicleJobs()`.
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera
 * @returns {{ ready: Promise<void>, traffic: ReturnType<typeof createLineTraffic>, meshes: () => THREE.Object3D[], update: (dt: number, seconds: number, night: boolean) => void }}
 *   `ready` once they are drawn; `update`, once a frame, moves and draws them.
 */
export function createLineRoad({
  lines = [],
  traffic: given,
  rails = [],
  standing = [],
  heightAt,
  seed = 0,
  reach = 1,
  habits,
  list,
  group,
  uniforms,
  glassUniforms,
  pool,
  renderer,
  scene,
  camera,
}) {
  const traffic = given ?? createLineTraffic({ lines, seed, list }),
    beams = createStreetBeams({ renderer, uniforms }),
    first = createFirstDraws({ renderer, scene, camera, parent: group });
  if (rails.length) {
    const [laid, hung] = [new CityFaces(), new CityFaces()];
    for (const row of rails) layTramTrack(laid, hung, { heightAt, ...row });
    if (laid.faces) {
      const track = cityMesh(laid, createCityMaterial(uniforms, { over: true }));
      track.castShadow = false;
      group.add(track);
    }
    group.add(cityMesh(hung, createCityMaterial(uniforms)));
  }
  let fleet = null,
    view = null;
  const names = [...new Set([...(traffic.names ?? traffic.vehicles.map(({ kind }) => kind.name)), ...standing.map(({ name }) => name)])],
    ready = orderVehicles(pool, { list, names }).then(async made => {
      fleet = createVehicleFleet({ group, uniforms: glassUniforms, ...made, ...habits, warm: first.draw });
      fleet.setReach(reach);
      await first.compiled(fleet.meshes[0]); // all of them are drawn with one material: the card has it ready before the first car comes
      view = createStreetTrafficView({ fleet, traffic, standing, heightAt, beams, seed });
    });
  return {
    ...{ ready, traffic },
    meshes: () => fleet?.meshes ?? [],
    update(dt, seconds, night) {
      first.step();
      if (!given) traffic.update(dt, seconds);
      if (!view) return;
      view.update(camera, seconds, night);
      beams.draw(night);
    },
  };
}
