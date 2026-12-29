/**
 * All that drives through a quarter of a town of today, as one call: cars, vans, lorries and bicycles at will, trams and buses on their rounds
 * with the tram's rails and wires, cars standing in their bays, bicycles at their stands, and the traffic lights they mind. Workers make the
 * vehicles; they are in the streets once `ready` is kept.
 *
 * ```js
 * const quarter = planQuarter({ seed: 7 }),
 *   uniforms = cityUniforms(), // these two are what `standCityQuarter` gives, where it stands the quarter
 *   glassUniforms = cityGlassUniforms(uniforms, null),
 *   traffic = createCityTraffic({ quarter, group: scene, uniforms, glassUniforms, renderer, scene, camera, pool, count: 60, seed: 7 });
 * await traffic.ready;
 * // each frame: false by day; what `createStreetLife` is told of time comes back
 * const seconds = traffic.update(dt, false);
 * ```
 *
 * @level world
 * @need the traffic of a town of today: cars, buses, trams, bicycles, parked cars and lights
 * @module
 */
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { layTramLine } from '../../geometry/towns/tram-line.js';
import { orderVehicles } from '../../geometry/vehicles/vehicle-jobs.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { createSignals } from '../../motion/towns/signal-phases.js';
import { streetLanes } from '../../motion/towns/street-lanes.js';
import { quarterRounds } from '../../motion/towns/street-rounds.js';
import { createStreetTraffic } from '../../motion/towns/street-traffic.js';
import { createSignalLamps } from '../light/signal-lamps.js';
import { createFirstDraws } from '../loading/unseen-draws.js';
import { createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';
import { createStreetBeams } from './street-beams.js';
import { createStreetTrafficView, standingBicycles, standingCars } from './street-traffic-view.js';
import { createVehicleFleet } from './vehicle-fleet.js';

const WARMED = 400, // steps the traffic has gone before anyone sees it, of
  STEP = 0.1; // seconds

// Lays a tram's rails into the road and hangs its wires.
function hangTramLine({ uniforms, group, ...line }) {
  const [rails, wires] = [new CityFaces(), new CityFaces()];
  layTramLine(rails, wires, line);
  const laid = cityMesh(rails, createCityMaterial(uniforms, { over: true }));
  laid.castShadow = false;
  group.add(laid, cityMesh(wires, createCityMaterial(uniforms)));
}

/**
 * Sets a quarter's traffic going.
 *
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/towns/city-quarter.js').planQuarter>} o.quarter The quarter.
 * @param {number} [o.seed=0] The same seed gives the same traffic.
 * @param {number} [o.count=80] How many vehicles drive about at will.
 * @param {number} [o.trams=2] How many trams go their round; with 0 there are neither rails nor wires.
 * @param {number} [o.buses=3] How many buses go theirs.
 * @param {number} [o.taken=0.72] The share of the parking bays that are taken.
 * @param {(leg: object) => boolean} [o.parks] In which streets of the plan cars stand at the kerbs; wherever there are bays unless given.
 * @param {number} [o.reach=1] How far the vehicles' finer forms reach, in shares of the usual.
 * @param {import('./vehicle-material.js').VehicleHabits} [o.habits] What the signs and plates of its vehicles say and how dirty they are.
 * @param {THREE.Object3D} o.group Where it is added.
 * @param {object} o.uniforms What the town's surfaces share (`cityUniforms`).
 * @param {object} o.glassUniforms What its windows share (`cityGlassUniforms`).
 * @param {ReturnType<typeof import('../../runtime/workers/pool.js').createPool>} o.pool Workers that do `vehicleJobs()`.
 * @param {THREE.WebGLRenderer} o.renderer
 * @param {THREE.Scene} o.scene
 * @param {THREE.Camera} o.camera
 * @returns {{ ready: Promise<void>, signals: object, traffic: object, walkers: { on: (id: number) => number }, poseOf: (id: number) => object | null,
 *   meshes: () => THREE.Object3D[], setReach: (times: number) => void, update: (dt: number, night: boolean) => number }} `walkers.on`, which `createStreetLife` gives, tells the
 *   drivers who is on a crossing. `setReach`: `reach` times this, for a slower device. `update`, once a frame, moves and draws everything and gives back the town's own clock, seconds.
 */
export function createCityTraffic({
  quarter,
  seed = 0,
  count = 80,
  trams = 2,
  buses = 3,
  taken = 0.72,
  parks = () => true,
  reach = 1,
  habits,
  group,
  uniforms,
  glassUniforms,
  pool,
  renderer,
  scene,
  camera,
}) {
  const { plan, heightAt, fittings } = quarter,
    net = streetLanes(plan),
    signals = createSignals(plan),
    rounds = quarterRounds(plan, net, { trams, buses }),
    walkers = { on: () => 0 },
    traffic = createStreetTraffic({ net, signals, count, seed, rounds, peopleOn: id => walkers.on(id) }),
    lamps = createSignalLamps({ items: fittings.items, signals }),
    beams = createStreetBeams({ renderer, uniforms }),
    first = createFirstDraws({ renderer, scene, camera, parent: group });
  if (trams && rounds.length) hangTramLine({ plan, net, round: rounds[0].round, group, uniforms, heightAt });
  group.add(lamps.mesh);
  // the town has been about its business for a while
  function* goneAbout() {
    for (let i = 0; i < WARMED; i++) yield traffic.update(STEP, i * STEP);
  }
  let clock = WARMED * STEP,
    share = 1, // of the distances the vehicles keep their finer forms to
    fleet = null,
    view = null;
  const ready = Promise.all([orderVehicles(pool), overFrames(goneAbout()), beams.ready()]).then(([made]) => {
    fleet = createVehicleFleet({ group, uniforms: glassUniforms, ...made, warm: first.draw, ...habits });
    fleet.setReach(reach * share);
    view = createStreetTrafficView({
      ...{ fleet, traffic, heightAt, beams, seed },
      standing: [
        ...standingCars({ ...plan, legs: plan.legs.filter(parks) }, { heightAt, seed, taken }),
        ...standingBicycles(fittings.items, { seed }),
      ],
    });
  });
  return {
    ...{ ready, signals, traffic, walkers },
    poseOf: id => view?.poseOf(id) ?? null,
    setReach(times) {
      share = times;
      fleet?.setReach(reach * share);
    },
    meshes: () => fleet?.meshes ?? [],
    update(dt, night) {
      clock += dt;
      first.step();
      lamps.update(clock);
      if (!view) return clock;
      traffic.update(dt, clock);
      view.update(camera, clock, night);
      beams.draw(night);
      return clock;
    },
  };
}
