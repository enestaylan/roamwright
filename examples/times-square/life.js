/** What moves in the square: cabs and buses down the avenue, people on foot, and the steam. @module */
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { orderVehicles } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { createOpenWalkers } from 'roamwright/motion/towns/open-walkers.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';
import { createSteam } from 'roamwright/rendering/effects/steam.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';
import { createFirstDraws } from 'roamwright/rendering/loading/unseen-draws.js';
import { createStreetLife } from 'roamwright/rendering/towns/street-life.js';
import { paintStreetPeople } from 'roamwright/rendering/towns/street-people.js';
import { createStreetBeams } from 'roamwright/rendering/vehicles/street-beams.js';
import { createStreetTrafficView, standingCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';
import { blocks, characters, sights, staying, steam } from './crowd.js';
import { isOnFoot, plan, ways } from './streets.js';

const BEGUN = 400; // tenths of a second the traffic has driven before anyone sees it

/**
 * @param {object} o
 * @param {object} o.world What `createWorld` made. @param {object} o.uniforms What the town's surfaces share. @param {object} o.glassUniforms And its panes.
 * @param {object[]} o.houses Its houses, which nobody walks through. @param {object[]} o.posts The posts of its traffic lights.
 * @param {number} [o.walking=640] How many walk. @param {number} [o.driving=190] How many vehicles drive.
 * @returns {Promise<(seconds: number, dt: number) => boolean>} Once a frame; true once all of them stand.
 */
export async function bringLife({ world, uniforms, glassUniforms, houses, posts, walking = 640, driving = 190 }) {
  const { worldGroup: group, scene, renderer, camera, sky, ground: heightAt, workers: pool, seed } = world,
    [made] = await Promise.all([orderVehicles(pool), paintStreetPeople(pool)]),
    signals = createSignals(plan),
    streets = { plan, signals },
    walkers = createOpenWalkers({
      ...{ ways, heightAt, sights, blocks, streets, seed, count: walking, seats: staying(heightAt) },
      isStand: isOnFoot,
      isFree: (x, z) => houses.every(({ footprint }) => !insidePolygon(footprint, x, z)),
    }),
    traffic = createStreetTraffic({ net: streetLanes(plan), signals, count: driving, seed, peopleOn: walkers.on });
  streets.traffic = traffic;
  for (let i = 0; i < BEGUN; i++) traffic.update(0.1, i * 0.1);
  const first = createFirstDraws({ renderer, scene, camera, parent: group }),
    beams = createStreetBeams({ renderer, uniforms }),
    fleet = createVehicleFleet({ group, uniforms: glassUniforms, ...made, warm: first.draw }),
    standing = standingCars(
      { ...plan, legs: plan.legs.map(leg => (leg.kind === 'street' ? leg : { ...leg, parking: 0 })) },
      { heightAt, seed },
    ),
    view = createStreetTrafficView({ fleet, traffic, standing, heightAt, beams, seed }),
    life = createStreetLife({
      ...{ walkers, traffic, poseOf: view.poseOf, heightAt, characters, pool, uniforms, group, scene, renderer, camera, seed },
      ...{ city: 'american', season: 'cool', quarter: 'shops', range: 420, away: 0.08, sun: sky.sun },
    }),
    lights = createSignalLamps({ items: posts, signals }),
    plumes = createSteam(steam, { uniforms, wind: [-0.35, 0.5] });
  group.add(plumes.mesh, lights.mesh);
  let clock = BEGUN * 0.1;
  return dt => {
    clock += dt;
    const { day } = sky.env,
      isNight = day < 0.4;
    first.step();
    traffic.update(dt, clock);
    view.update(camera, clock, isNight);
    beams.draw(isNight);
    lights.update(clock);
    plumes.update(clock, day);
    return life.update(dt, clock, isNight);
  };
}
