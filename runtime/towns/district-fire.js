/**
 * Absolute-time district fires. The street plan can stay loaded while its meshes come and go.
 *
 * ```js
 * const houses = [{ x: 0, z: 0, ignite: 0, links: [1] }, { x: 9, z: 0, links: [0] }]; // the first catches at once, and can set the other alight
 * const plan = planDistrictFire(houses, { wind: [0.5, 0] });
 * const { heat, smoke } = sampleDistrictFire(plan[1], plan[1].start + 20, {});
 * ```
 *
 * @level place
 * @need which house of a town catches fire when, with the wind behind it
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

function positive(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(name + ' must be finite and positive');
  return value;
}

function parcel(site, wind) {
  const { x, z, ignite, fall, fuel = 1, damp = 0, strength = 1, draft = wind } = site;
  if (![x, z, ...draft].every(Number.isFinite) || draft.length !== 2) throw new RangeError('Invalid site or wind');
  if ((ignite != null && !Number.isFinite(ignite)) || (fall != null && !Number.isFinite(fall))) throw new RangeError('Invalid event time');
  if (![fuel, damp, strength].every(Number.isFinite) || fuel < 0 || damp < 0 || damp > 1 || strength < 0)
    throw new RangeError('Invalid fuel, damp or strength');
  const charge = fuel * (1 - damp);
  return {
    x,
    z,
    windX: draft[0],
    windZ: draft[1],
    charge,
    start: charge > 0 ? (ignite ?? Infinity) : Infinity,
    flash: Infinity,
    end: Infinity,
    cold: Infinity,
    collapse: fall ?? Infinity,
    strength,
    fused: false,
  };
}

// Relax only changed sources. A second route can overtake even an explicitly dated ignition.
// Propagation ends at burnout, so long gaps cannot kindle a new street from spent fuel.
function spread(sites, plan, speed) {
  const pending = [],
    queued = new Uint8Array(plan.length);
  for (let i = 0; i < plan.length; i++) {
    for (const j of sites[i].links ?? []) if (!Number.isInteger(j) || !plan[j]) throw new RangeError('Unknown fire link');
    if (plan[i].start < Infinity) {
      pending.push(i);
      queued[i] = 1;
    }
  }
  while (pending.length) {
    const i = pending.pop();
    queued[i] = 0;
    const a = plan[i];
    const duration = 24 * a.charge;
    for (const j of sites[i].links ?? []) {
      const building = plan[j];
      if (!building.charge || building.start <= a.start) continue;
      const dx = building.x - a.x,
        dz = building.z - a.z,
        distance = Math.hypot(dx, dz);
      const along = (dx * a.windX + dz * a.windZ) / Math.max(1, distance);
      const rate = speed * clamp(1 + along, 0.2, 4) * Math.sqrt(building.charge);
      const delay = Math.min(2, duration * 0.12) + distance / rate;
      if (delay >= duration || a.start + delay >= building.start) continue;
      building.start = a.start + delay;
      if (!queued[j]) {
        pending.push(j);
        queued[j] = 1;
      }
    }
  }
}

/**
 * Plan from directed street links once. Distances in metres, all times absolute seconds.
 * A site has x,z and optional links (neighbour indices), ignite (a spark), fall (independent
 * structural failure), fuel (one burns for 24 s), damp (0–1), strength (one fails in a
 * normal burn), and draft (local override of wind). Zero effective fuel breaks the chain.
 * Wind is fractional spread speed along each axis. The returned plan is worker-transferable.
 *
 * @param {object[]} sites
 * @param {{wind?: number[], speed?: number, fusion?: number}} [options] Still-air metres per second and minimum charge for
 *   vitrification.
 * @returns {object[]} When each site catches (`start`, Infinity if it never does), flares up, ends, falls in and is cold, for {@link
 *   sampleDistrictFire}.
 */
export function planDistrictFire(sites, { wind = [0, 0], speed = 5, fusion = 1.3 } = {}) {
  positive(speed, 'speed');
  positive(fusion, 'fusion');
  const plan = sites.map(site => parcel(site, wind));
  spread(sites, plan, speed);
  for (const building of plan) {
    if (!Number.isFinite(building.start)) continue;
    const duration = 24 * building.charge;
    building.flash = building.start + Math.min(3, duration * 0.18);
    building.end = building.start + duration;
    building.cold = building.end + Math.min(16, duration * 0.6);
    if (building.charge >= building.strength)
      building.collapse = Math.min(building.collapse, building.start + duration * (0.32 + (0.38 * building.strength) / building.charge));
    building.fused = building.charge >= fusion;
  }
  return plan;
}

/**
 * Seek a planned site, writing into caller-owned storage. Heat, smoke, glow, flare, scorch and
 * loss (inward collapse) are fractions. Debris and glass remain when active goes false.
 *
 * @param {object} place One element of planDistrictFire.
 * @param {number} time
 * @param {object} out
 * @returns {object} `out`, filled.
 */
export function sampleDistrictFire(place, time, out) {
  const age = time - place.start;
  const burning = age >= 0 && time < place.end;
  const hot = age >= 0 && time < place.cold;
  const falling = time >= place.collapse && time < place.collapse + 1;
  const rise = burning ? sstep(place.start, place.flash, time) : 0;
  const tail = burning ? sstep(place.end, place.end - (place.end - place.flash) * 0.38, time) : 0;
  const heat = rise * tail;
  const cooling = hot ? sstep(place.cold, place.end, time) : 0;
  out.active = hot || falling;
  out.heat = heat;
  out.flare = heat * sstep(place.flash + 2, place.flash, time);
  out.smoke = hot ? cooling * (0.42 + 0.58 * heat) * sstep(0, 1, age) : 0;
  out.glow = hot ? 0.8 * heat + 0.2 * cooling * sstep(0, 1, age) : 0;
  out.loss = sstep(0, 1, time - place.collapse);
  out.debris = time >= place.collapse;
  out.glass = place.fused && time >= place.end;
  out.scorch = age >= 0 ? sstep(place.start, place.end, time) : 0;
  out.spent = time >= place.end;
  return out;
}
