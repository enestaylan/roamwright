// ════════════════════════════════════════════════════════════════════════
//  The places effects come from: sites that a world's builders register (a mist over a marsh, a column of smoke, a fire, a lamp),
//  each `{ type, x, y, z, rate, space?, far?, hearth?, ... }`, and the schedule that each frame lets the sites near the viewer send
//  up their particles. And the vertical room a particle has in an enclosed space. No Three.js and no page: a worker or a test can
//  run it.
// ════════════════════════════════════════════════════════════════════════

/** Metres from the viewer beyond which a site sends up nothing, unless it says how far it is seen (`far`). */
export const SITE_RANGE = 350;
/** Particles a site may owe at most: after a pause (the site out of range, the page hidden) it does not send a burst. */
const MOST_OWED = 6;

/** A number between 0 and 1 from a place, the same every time: a hearth's rank among the hearths, which says when it is lit. */
export function siteRank(x, z) {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return h - Math.floor(h);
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
  const emitterOf = s =>
    (s.emitter ??= {
      space: s.space || openSpace,
      x: s.x,
      z: s.z,
      reach2: (s.far ?? range) ** 2,
      rate: s.rate,
      acc: 0,
      hearth: s.hearth ? rank(s.x, s.z) : -1,
    });
  function run(sites, spaceId, cx, cz, dt, rate, lit, send) {
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i],
        e = emitterOf(s);
      if (e.space !== spaceId) continue;
      const dx = e.x - cx,
        dz = e.z - cz;
      if (dx * dx + dz * dz > e.reach2) continue;
      if (e.hearth >= lit) continue; // its fire is out for now: what it sent up drifts off and fades as ever
      e.acc += e.rate * dt * rate;
      if (e.acc > MOST_OWED) e.acc = MOST_OWED;
      while (e.acc >= 1) {
        e.acc -= 1;
        send(s);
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
