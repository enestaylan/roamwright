/**
 * Occupancy, access and isolated fires on one district clock.
 *
 * ```js
 * const quarter = createDistrictCondition({ phases: [{ at: 0, occupancy: 1 }, { at: 60, occupancy: 0.2 }] });
 * ```
 *
 * @level place
 * @need a quarter of a town that is closed, empties or burns at its hour
 * @module
 */
import { planDistrictFire } from './district-fire.js';

function checkSize(width, height = 1) {
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw new RangeError('Invalid passage dimensions');
}

/**
 * Each phase replaces the preceding one at its start, in seconds. Before the first
 * phase the district is fully occupied and all passages are open. Pyres lit in a
 * phase burn through subsequent phases until their own fuel runs out.
 *
 * @param {object} [options]
 * @param {Record<string,{width:number,height?:number}>} [options.openings] Clear spans in metres. Omit height outdoors.
 * @param {Array<{at:number, occupancy?:number, closed?:string[], pyres?:object[]}>} [options.phases]
 *   In time order. Occupancy is a fraction. Pyres are isolated district fire sites with optional delay in seconds.
 * @param {number[]} [options.wind] Horizontal draft for the fire plan.
 * @returns {object} `sample` gives the state at a time, `admits` whether something of a size gets through an opening, `isGateOpen`
 *   whether one is open; `bindCrowd(crowd, rank, route)` ties a crowd to it: the crowd is out while its rank, 0 to 1, is under the
 *   occupancy and its way is open; `sites` and `plan` are the pyres as `planDistrictFire` takes and gives them.
 */
export function createDistrictCondition({ openings = {}, phases = [], wind } = {}) {
  const gates = new Map(Object.entries(openings));
  for (const gate of gates.values()) checkSize(gate.width, gate.height);
  const sites = [];
  const states = [{ at: -Infinity, occupancy: 1, closed: new Set() }];
  for (const { at, occupancy = 1, closed = [], pyres = [] } of phases) {
    if (!Number.isFinite(at) || at <= states.at(-1).at) throw new RangeError('Expected increasing district times');
    if (!Number.isFinite(occupancy) || occupancy < 0 || occupancy > 1) throw new RangeError('Invalid occupancy');
    for (const id of closed) if (!gates.has(id)) throw new RangeError('Unknown opening');
    states.push({ at, occupancy, closed: new Set(closed) });
    for (const { delay = 0, ...site } of pyres) {
      if (!Number.isFinite(delay) || delay < 0) throw new RangeError('Invalid fire delay');
      sites.push({ ...site, ignite: at + delay, links: [] });
    }
  }
  const plan = planDistrictFire(sites, { wind });
  const groups = new WeakMap();
  let state = states[0];

  /** Seek before updating crowds. Returns true when static shadows or barriers need refreshing. */
  function sample(seconds) {
    let i = states.length - 1;
    while (i && states[i].at > seconds) i--;
    const changed = state !== states[i];
    state = states[i];
    return changed;
  }

  /** Test the full travelling envelope including carried loads and clearance. Unknown routes stay shut. */
  function admits(id, width, height) {
    const gate = gates.get(id);
    return (
      !!gate &&
      !state.closed.has(id) &&
      width > 0 &&
      width <= gate.width &&
      height > 0 &&
      Number.isFinite(height) &&
      height <= (gate.height ?? Infinity)
    );
  }

  /**
   * Keep companions together. Give each group a stable rank from 0 (last to
   * leave) up to but excluding 1. Unbound groups keep their ordinary routines.
   * @param {object} crowd The group returned by addCrowd.
   * @param {number} rank
   * @param {{id:string,width:number,height:number}} [route] Required opening and total travelling dimensions in metres.
   */
  function bindCrowd(crowd, rank, route) {
    if (!Number.isFinite(rank) || rank < 0 || rank >= 1) throw new RangeError('Invalid crowd rank');
    if (route) {
      if (!gates.has(route.id)) throw new RangeError('Unknown opening');
      checkSize(route.width, route.height ?? 0);
    }
    groups.set(crowd, { rank, route });
  }

  /** Pass directly to the crowd updater so absent groups skip both near poses and distant batches. */
  function isGateOpen(crowd) {
    const group = groups.get(crowd);
    if (!group) return true;
    const route = group.route;
    return group.rank < state.occupancy && (!route || admits(route.id, route.width, route.height));
  }

  return { sample, admits, bindCrowd, isGateOpen, sites, plan };
}
