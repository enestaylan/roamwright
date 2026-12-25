/**
 * Who is about on the town-of-today page: the engine's street life, with whose city it is, and the workers that make its bodies.
 * @module
 */

import { createPool } from 'roamwright';
import { createStreetLife } from 'roamwright/rendering/towns/street-life.js';
import { workerImports } from 'roamwright/runtime/workers/worker-imports.js';

const WORKERS = 3; // that make the vehicles, and people's bodies and heads

/**
 * The page's workers: a vehicle or a body is some tenths of a second's work, which no frame has.
 *
 * @returns {Promise<ReturnType<typeof createPool>>}
 */
export async function townWorkers() {
  const script = await workerImports(new URL('./modern-town-worker.js', import.meta.url), { three: import.meta.resolve('three') });
  return createPool({ createWorker: () => new Worker(script, { type: 'module' }), maxWorkers: WORKERS });
}

/**
 * Fills the town's pavements.
 *
 * @param {object} o What `createStreetLife` takes of the picture, the season and the city, and
 * @param {ReturnType<typeof import('roamwright/geometry/towns/city-quarter.js').planQuarter>} o.quarter The quarter,
 * @param {ReturnType<typeof import('./modern-town-traffic.js').setTraffic>} o.traffic what drives there,
 * @param {ReturnType<typeof import('roamwright/rendering/shadows/still-sun-shadow.js').createStillSunShadow>} o.shadows and the keeper of their shadows.
 * @returns {{ update: (dt: number, seconds: number, night: boolean) => boolean }} `update`, once a frame after the traffic's; true once
 *   every one of their bodies is made.
 */
export function peopleTown({ quarter, traffic, shadows, ...picture }) {
  const life = createStreetLife({
    plan: quarter.plan,
    heightAt: quarter.heightAt,
    items: quarter.fittings.items,
    signals: traffic.signals,
    traffic: traffic.traffic,
    poseOf: traffic.view.poseOf,
    ...picture,
  });
  traffic.walkers.on = life.walkers.on;

  let known = 0;
  return {
    life,
    update(dt, seconds, night) {
      const made = life.update(dt, seconds, night);
      if (life.folk.children.length !== known) {
        known = life.folk.children.length;
        shadows.moves(life.folk);
      }
      return made;
    },
  };
}
