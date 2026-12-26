/**
 * The places effects come from: sites that a world's builders register (a mist over a marsh, a column of smoke, a fire, a lamp), each
 * `{ type, x, y, z, rate, space?, far?, hearth?, ... }`, and the schedule that each frame lets the sites near the viewer send up their
 * particles. And the vertical room a particle has in an enclosed space. No Three.js and no page: a worker or a test can run it.
 *
 * ```js
 * const sites = [fireOnCoals({ x: 0, y: 0.6, z: 0 })],
 *   schedule = createSiteSchedule();
 * ```
 *
 * @level part
 * @need the fires, smokes and mists of a town, only those near by at work
 * @module
 */

import { sineHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

/** Metres from the viewer beyond which a site sends up nothing, unless it says how far it is seen (`far`). */
export const SITE_RANGE = 350;
/** Particles a site may owe at most: after a pause (the site out of range, the page hidden) it does not send a burst. */
const MOST_OWED = 6;

/**
 * A number between 0 and 1 from a place, the same every time: a hearth's rank among the hearths, which says when it is lit.
 *
 * @param {number} x Where it stands, metres.
 * @param {number} z Where it stands, metres.
 * @returns {number} From 0 up to 1.
 */
export function siteRank(x, z) {
  return sineHash(x, z);
}

/**
 * Puts sites into a list the schedule runs, each once, or takes them out: a set's fires and mists while it is shown.
 *
 * @param {object[]} list The sites that are out (`createSiteSchedule`).
 * @param {object[]} sites Those of the set.
 * @param {boolean} shown Whether they are to be out.
 */
export function showSites(list, sites, shown) {
  for (const site of sites) {
    const at = list.indexOf(site);
    if (shown && at < 0) list.push(site);
    else if (!shown && at >= 0) list.splice(at, 1);
  }
}

/** A fire on coals, by the metre its bed is wide: its tallest tongues, its light in units of a small fire, and the coals' heap. */
const BY_WIDTH = { size: 0.5, light: 1.5, heap: 0.19 };

/**
 * The site of a fire on a bed of coals, in a brazier, a grate or a pit: several tongues at once, each rooted on the coals and dying there, the
 * tall ones in the middle. Its look and its light follow from how wide the bed is; anything a fire's site may say (`createFlameSources`,
 * `createParticleEmitters`) can be told as well.
 *
 * @example
 * import { fireOnCoals } from 'roamwright/runtime/towns/effect-sites.js';
 * const site = fireOnCoals({ x: 4, y: 0.3, z: -2, wide: 0.9 });
 * @level part
 * @need a fire that burns in a bowl, a grate or a pit
 * @param {object} fire
 * @param {number} fire.x Where the middle of the coals is, metres.
 * @param {number} fire.y The top of their heap.
 * @param {number} fire.z
 * @param {number} [fire.wide=0.6] How wide the bed is, metres.
 * @param {string} [fire.kind='brazier'] What it gives light as.
 * @returns {object} The site, for the world's list.
 */
export function fireOnCoals({ x, y, z, wide = 0.6, kind = 'brazier', ...more }) {
  return {
    type: 'fire',
    kind,
    x,
    y,
    z,
    bed: wide,
    heap: wide * BY_WIDTH.heap,
    size: wide * BY_WIDTH.size,
    light: wide * BY_WIDTH.light,
    lift: 0.7 + wide * 0.5, // over the tongues' tips, so that the bowl does not stand in its own light
    rate: 6 + 5 * wide, // some six or seven tongues at a time
    hot: 0.9,
    sparks: 0.08,
    halo: 0, // one puff in a while would hang in the air by itself, and coals give next to no smoke
    soot: 0,
    ...more,
  };
}

/**
 * Sites of mist that creeps low over ground, in patches strewn evenly over a disc: steam off a marsh, smoke that lies in a hollow, or with a
 * dark `tint` the shadows that gather where they should not.
 *
 * @example
 * import { mistPatches } from 'roamwright/runtime/towns/effect-sites.js';
 * const sites = mistPatches({ x: 0, z: 0, radius: 20, count: 6, groundAt, random: Math.random, tint: [0.7, 0.72, 0.75] });
 * @level part
 * @need mist or gathered shadow lying over a stretch of ground
 * @param {object} mist
 * @param {number} mist.x The middle of the disc, metres.
 * @param {number} mist.z
 * @param {number} mist.radius
 * @param {number} mist.count How many patches.
 * @param {(x: number, z: number) => number} mist.groundAt The ground's height, metres.
 * @param {() => number} mist.random Numbers from 0 to 1 that they are laid by.
 * @param {number[]} [mist.tint] Its colour, red, green and blue from 0 to 1. Whatever else is told goes to each site as it is
 *   (`createParticleEmitters`): the `size` of a wisp in metres, how many rise in a second (`rate`), how `thick` it is, how `far` off it is
 *   still drawn, the `space` it belongs to.
 * @returns {object[]} The sites, for the world's list.
 */
export function mistPatches({ x, z, radius, count, groundAt, random, ...more }) {
  const r = radius / Math.sqrt(count) + 2; // each covers its share of the disc, and laps over its neighbours'
  return Array.from({ length: count }, () => {
    const bearing = random() * TAU,
      off = Math.sqrt(random()) * radius,
      sx = x + Math.cos(bearing) * off,
      sz = z + Math.sin(bearing) * off;
    return { type: 'mist', x: sx, y: groundAt(sx, sz), z: sz, r, ...more };
  });
}

/**
 * The schedule of a world's effect sites.
 *
 * What each frame reads of a site is kept on it as its emitter (`site.emitter`): the sites come from many builders in many shapes,
 * and a number read from objects of so many shapes is slow to read for hundreds of sites every frame. A site stays where it was
 * put, at its rate; its emitter carries the share of a particle owed from one frame to the next. A site marked `hearth` (a chimney,
 * a cooking fire) has a rank of its own from where it stands, and smokes only while the share of hearths lit at the hour is above it.
 *
 * @param {object} [options]
 * @param {number} [options.range=SITE_RANGE] Metres a site is seen from unless it says (`far`).
 * @param {string} [options.openSpace='world'] The space a site without one (`space`) belongs to.
 * @param {(x: number, z: number) => number} [options.rank=siteRank] A hearth's rank from where it stands.
 * @returns {{ emitterOf: (site: object) => object, run: Function }} `run(sites, spaceId, x, z, dt, rate, lit, send)` calls
 *   `send(site)` once for each particle the sites near the viewer at (x, z) in the space `spaceId` owe after `dt` seconds; `rate`
 *   scales every site's rate (a quality's share), and `lit` is the share of hearths lit now (0 to 1).
 */
export function createSiteSchedule({ range = SITE_RANGE, openSpace = 'world', rank = siteRank } = {}) {
  const emitterOf = site =>
    (site.emitter ??= {
      space: site.space || openSpace,
      x: site.x,
      z: site.z,
      reach2: (site.far ?? range) ** 2,
      rate: site.rate,
      acc: 0,
      hearth: site.hearth ? rank(site.x, site.z) : -1,
    });
  function run(sites, spaceId, cx, cz, dt, rate, lit, send) {
    for (let i = 0; i < sites.length; i++) {
      const site = sites[i],
        emitter = emitterOf(site);
      if (emitter.space !== spaceId) continue;
      const dx = emitter.x - cx,
        dz = emitter.z - cz;
      if (dx * dx + dz * dz > emitter.reach2) continue;
      if (emitter.hearth >= lit) continue; // its fire is out for now: what it sent up drifts off and fades as ever
      emitter.acc += emitter.rate * dt * rate;
      if (emitter.acc > MOST_OWED) emitter.acc = MOST_OWED;
      while (emitter.acc >= 1) {
        emitter.acc -= 1;
        send(site);
      }
    }
  }
  return { emitterOf, run };
}

/**
 * Removes, in place, every site of one space from a world's list of sites: a place let go when the viewer leaves it registers
 * its sites again when it is built afresh, so its old ones must not stay to burn twice.
 *
 * @param {object[]} sites The world's effect sites.
 * @param {string} spaceId The space released.
 * @returns {number} How many sites were removed.
 */
export function releaseSpaceSites(sites, spaceId) {
  let kept = 0;
  for (let i = 0; i < sites.length; i++) if (sites[i].space !== spaceId) sites[kept++] = sites[i];
  const removed = sites.length - kept;
  sites.length = kept;
  return removed;
}

/**
 * The vertical room a particle has in the space it is in, written into `out` (`out.set(floor, top)`): the space's own bounds where
 * it gives them (`space.particleBounds(x, y, z, out)`: mixed indoor and outdoor sets, a firebox), or else, in a space flown in
 * (`flightRoom`), from its walking surface (`ground(x, z)`) up to its roof (`roofHeight(x, z)` or `ceiling(x, z)`, metres over it).
 *
 * @param {object} space
 * @param {{ x: number, y: number, z: number }} particle
 * @param {{ set: (floor: number, top: number) => void }} out
 * @returns {boolean} Whether the particle is bounded.
 */
export function particleInterval(space, particle, out) {
  const { x, y, z } = particle;
  if (space.particleBounds?.(x, y, z, out)) return true;
  if (!space.flightRoom) return false;
  const height = (space.roofHeight ?? space.ceiling)?.(x, z);
  if (!Number.isFinite(height) || height <= 0) return false;
  const floor = space.ground(x, z);
  out.set(floor, floor + height);
  return true;
}
