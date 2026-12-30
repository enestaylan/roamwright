/**
 * All that drives on the roads of a place, minding each other and whoever is on foot: cars at will on its planned roads and the buses of a line on their round. A car stops behind a bus at its
 * stop or goes by in the other lane, both stop for whoever is on the road, and people wait at the kerb while something comes.
 *
 * ```js
 * const roads = planRoads({ roads: [{ line: [[-200, 0], [200, 0]], width: 7 }], leadsOn: () => true }), // geometry/maps/road-plan.js
 *   people = [],
 *   life = createRoadLife({ roads, count: 6, heightAt: () => 0, onFoot: () => people, seed: 3 });
 * life.update(1 / 60, 12.5); // each frame, the seconds that have passed
 * life.traffic; // for `createLineRoad({ traffic, ... })`, which draws it
 * life.isDriven(4, 1.7); // for `waitsFor` of `createPlacePeople`
 * ```
 *
 * @level place
 * @need cars and buses that drive about a real place among its people
 * @module
 */
import { createBusLine } from './bus-line.js';
import { createRoadWatch } from './road-watch.js';
import { createSignals } from './signal-phases.js';
import { streetLanes } from './street-lanes.js';
import { createStreetTraffic } from './street-traffic.js';

const WARMED = 300, // steps they have gone before anyone sees them, of
  STEP = 0.1, // seconds
  YIELDS = 1.6; // seconds before a bus that comes from another road at which a car gives way to it

/**
 * @param {object} o
 * @param {ReturnType<typeof import('../../geometry/maps/road-plan.js').planRoads>} o.roads The roads; or a town's plan (`planStreets`), with its lights.
 * @param {(point: number[]) => boolean} [o.isRoad] Whether `[x, z]` is road, where the plan does not tell all: nobody turns over an island.
 * @param {ReturnType<typeof createSignals>} [o.signals] The lights, where they are surveyed and `roads` tells their `lines`; those of a town's plan if not said.
 * @param {number} [o.count=20] How many vehicles drive about at will.
 * @param {readonly import('./street-traffic.js').Driven[]} [o.kinds] What they are, each as `often` as it says; every kind that drives in a street if not said.
 * @param {object | null} [o.line=null] The words of `createBusLine`, without its `watch` and `heightAt`; null for no buses.
 * @param {(x: number, z: number) => number} o.heightAt The road's height, metres.
 * @param {() => Iterable<{ ax: number, az: number, ground: number, out: number }>} [o.onFoot] Whoever is about.
 * @param {'right' | 'left'} [o.drive='right'] The side of the road they keep to.
 * @param {number} [o.seed=0] The same seed gives the same traffic.
 * @returns {{ traffic: ReturnType<typeof createStreetTraffic>, isDriven: (x: number, z: number) => boolean, update: (dt: number, seconds?: number) => void, readonly seconds: number }} With `line` also all that
 *   `createBusLine` gives: its `buses`, `doors`, `doorAt` and `floorAt`. `update` drives all of them on; `seconds` is the time the lights go by, also to
 *   be read, for the lamps that show them (`createSignalLamps`).
 */
export function createRoadLife({
  roads,
  isRoad,
  signals = createSignals(roads),
  count = 20,
  kinds,
  line = null,
  heightAt,
  onFoot = () => [],
  drive = 'right',
  seed = 0,
}) {
  let traffic = null,
    clock = 0;
  const shuttle =
      line && createBusLine({ seed, ...line, heightAt, watch: createRoadWatch({ onFoot, vehicles: () => traffic?.bodies ?? [] }) }),
    buses = shuttle?.buses ?? [];
  traffic = createStreetTraffic({
    ...{ net: streetLanes(roads, { drive, through: true, isRoad }), signals, count, seed, heightAt },
    ...(kinds && { kinds }),
    watch: createRoadWatch({ onFoot, vehicles: () => buses, foresees: YIELDS }),
  });
  const all = [...traffic.bodies, ...buses],
    { isDriven } = createRoadWatch({ vehicles: () => all });
  function update(dt, seconds = clock + dt) {
    clock = seconds;
    shuttle?.update(dt);
    traffic.update(dt, seconds);
  }
  for (let i = 0; i < WARMED; i++) update(STEP, (i - WARMED) * STEP);
  clock = 0;
  return {
    ...{ ...shuttle, traffic, isDriven, update },
    get seconds() {
      return clock;
    },
  };
}
