/**
 * What drives on the town-of-today page: cars, vans, lorries and bicycles at will, buses and a tram on their rounds, cars standing in
 * their bays, and the traffic lights they mind.
 * @module
 */

import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layTramLine } from 'roamwright/geometry/towns/tram-line.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { junctionsAlong, ROUND_KINDS, stopsOn, wideRound } from 'roamwright/motion/towns/street-rounds.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';
import { createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';
import { createStreetTrafficView, standingBicycles, standingCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { createFirstDraws } from 'roamwright/rendering/loading/unseen-draws.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

// Lays the tram's rails into the road and hangs its wires.
function buildTramLine({ uniforms, group, ...line }) {
  const [rails, wires] = [new CityFaces(), new CityFaces()];
  layTramLine(rails, wires, line);
  const laid = cityMesh(rails, createCityMaterial(uniforms, { over: true }));
  laid.castShadow = false;
  group.add(laid, cityMesh(wires, createCityMaterial(uniforms)));
}

/**
 * Decides what stands in the town's bays and bicycle stands.
 *
 * @param {ReturnType<typeof import('roamwright/geometry/towns/city-quarter.js').planQuarter>} quarter The quarter.
 * @param {number} seed The same seed fills the same bays.
 * @returns {ReturnType<typeof standingCars>} The cars and the bicycles.
 */
export const standingAbout = ({ plan, heightAt, fittings }, seed) => [
  ...standingCars(plan, { heightAt, seed }),
  ...standingBicycles(fittings.items, { seed }),
];

/**
 * Sets the town's traffic going.
 *
 * @param {object} o
 * @param {ReturnType<typeof import('roamwright/geometry/towns/city-quarter.js').planQuarter>} o.quarter The quarter.
 * @param {number} o.seed The same seed gives the same traffic.
 * @param {THREE.Object3D} o.group Where it is added.
 * @param {object} o.uniforms What the town's surfaces share; `glassUniforms` its windows.
 * @param {object} o.beams What throws the lamps of the vehicles on the streets (`createStreetBeams`).
 * @param {ReturnType<typeof standingAbout>} o.standing What stands in the bays and the stands.
 * @param {object} o.view What it is seen with: `{ renderer, scene, camera }`.
 * @param {Awaited<ReturnType<typeof import('roamwright/geometry/vehicles/vehicle-jobs.js').orderVehicles>>} o.made What is drawn, made on workers.
 * @param {number} [o.count=80] How many vehicles drive about at will.
 * @param {number} [o.reach=1] How far their finer forms reach, in shares of the usual.
 * @returns {object} `{ net, signals, traffic, fleet, view, update(dt, seconds, camera, night) }`, and `peopleOn`, which who walks the crossings sets.
 */
export function setTraffic({
  quarter,
  seed,
  group,
  uniforms,
  glassUniforms,
  beams,
  standing,
  view: seenWith,
  made,
  count = 80,
  reach = 1,
}) {
  const { plan, heightAt, fittings } = quarter,
    net = streetLanes(plan),
    signals = createSignals(plan),
    lineOf = (kind, back) =>
      plan.legs.find(leg => {
        const [a, b] = [leg.way.pts[0], leg.way.pts.at(-1)];
        return leg.kind === kind && Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) === back;
      }).line,
    quay = junctionsAlong(plan, lineOf('quay', false)),
    avenue = junctionsAlong(plan, lineOf('avenue', false)),
    broad = junctionsAlong(plan, lineOf('avenue', true)),
    // the tram goes along the river and back by the avenue; the buses along the avenue that leads away from it
    shared = nodes => nodes.filter(node => plan.nodes[node].legs.length > 2),
    corners = [shared(quay)[0], shared(quay).at(-1), avenue.at(-1), avenue[0]],
    tramRound = wideRound(net, corners),
    middle = broad.find(node => avenue.includes(node)),
    busRound = wideRound(net, [broad[0], quay.at(-1), avenue.at(-1), middle]),
    walkers = { on: () => 0 },
    traffic = createStreetTraffic({
      net,
      signals,
      count,
      seed,
      peopleOn: id => walkers.on(id),
      rounds: [
        { kind: ROUND_KINDS.tram, count: 2, round: tramRound, stops: stopsOn(net, tramRound, ROUND_KINDS.tram.length) },
        { kind: ROUND_KINDS.bus, count: 3, round: busRound, stops: stopsOn(net, busRound, ROUND_KINDS.bus.length) },
      ],
    }),
    first = createFirstDraws({ ...seenWith, parent: group }),
    fleet = createVehicleFleet({ group, uniforms: glassUniforms, ...made, warm: first.draw }),
    view = createStreetTrafficView({
      fleet,
      traffic,
      standing,
      heightAt,
      beams,
      seed,
    }),
    lamps = createSignalLamps({ items: fittings.items, signals });
  buildTramLine({ plan, net, round: tramRound, group, uniforms, heightAt });
  group.add(lamps.mesh);
  fleet.setReach(reach);
  // the town has been about its business for a while
  for (let i = 0; i < 400; i++) traffic.update(0.1, i * 0.1);
  let clock = 40;

  return {
    net,
    signals,
    traffic,
    fleet,
    view,
    walkers,
    update(dt, camera, night) {
      clock += dt;
      first.step();
      traffic.update(dt, clock);
      lamps.update(clock);
      view.update(camera, clock, night);
      return clock;
    },
  };
}
