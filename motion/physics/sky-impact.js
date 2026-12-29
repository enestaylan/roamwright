/** An absolute clock for a luminous descent and the wave it raises.
 *
 * ```js
 * const path = createImpactPath({ origin: [100, 100, -200], contact: [0, 0, 0], impact: 6 });
 * const { x, y, z } = path.positionAt(5, {}); // a second before it strikes
 * ```
 *
 * @level part
 * @need the way of a star that falls into the sea, and the wave after it
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * Vertical section of the crest, in half-widths from its peak.
 *
 * @param {number} offset How far from the peak, in half-widths.
 * @returns {number} The height there, 0 to 1.
 */
export function crestProfile(offset) {
  return sstep(1, 0, Math.abs(offset));
}

/**
 * Describe a descent in world metres. Sample the same path for each observer,
 * including observers beyond the camera far plane. Use one path per strike.
 * The contact can be above the sea, with a delay before the surface reacts.
 *
 * @param {object} [options]
 * @param {number[]} [options.origin] Starting xyz.
 * @param {number[]} [options.contact] Final xyz, directly above the wave centre.
 * @param {number[]} [options.bend] Offset of the midpoint from a straight flight, xyz.
 * @param {number} [options.start=0] First visible second.
 * @param {number} [options.impact=6] Contact second.
 * @param {number} [options.level] Sea elevation. Defaults to contact height.
 * @param {number} [options.delay=0] Seconds from contact to spray and wave launch.
 * @param {number} [options.speed=30] Crest speed in metres per second.
 * @param {number} [options.duration=6] Seconds the wave travels.
 * @param {number} [options.width=10] Crest half-width in metres.
 * @param {number} [options.height=3] Initial crest height in metres.
 */
export function createImpactPath({
  origin = [-240, 350, -1200],
  contact = [0, 0, -120],
  bend = [0, 0, 0],
  start = 0,
  impact = 6,
  level = contact[1],
  delay = 0,
  speed = 30,
  duration = 6,
  width = 10,
  height = 3,
} = {}) {
  if (
    ![start, impact, level, delay, speed, duration, width, height].every(Number.isFinite) ||
    impact <= start ||
    speed <= 0 ||
    duration <= 0 ||
    width <= 0 ||
    height < 0 ||
    delay < 0
  )
    throw new RangeError('Invalid impact timing or wave dimensions');
  const [x, y, z] = contact,
    [dx, dy, dz] = bend;
  const ox = origin[0] - x,
    oy = origin[1] - y,
    oz = origin[2] - z;
  if (![x, y, z, dx, dy, dz, ox, oy, oz].every(Number.isFinite) || y < level)
    throw new RangeError('Expected xyz coordinates and contact at or above sea level');
  const launch = impact + delay,
    end = launch + duration;

  /** Write the source position into a reusable xyz object. Clamp outside flight. */
  function positionAt(time, out) {
    const left = clamp((impact - time) / (impact - start), 0, 1);
    const curve = 4 * left * (1 - left);
    out.x = x + ox * left + dx * curve;
    out.y = y + oy * left + dy * curve;
    out.z = z + oz * left + dz * curve;
    return out;
  }

  function radiusAt(time) {
    return speed * clamp(time - launch, 0, duration);
  }

  function heightAt(time) {
    if (time <= launch || time >= end) return 0;
    const progress = (time - launch) / duration;
    return (height * sstep(0, 0.06, progress) * sstep(1, 0.7, progress)) / Math.sqrt(1 + 5 * progress);
  }

  /** Second of peak passage at a world xz, or Infinity outside the run. */
  function arrivalAt(px, pz) {
    const distance = Math.hypot(px - x, pz - z);
    return distance < speed * duration ? launch + distance / speed : Infinity;
  }

  /** Vertical displacement above the water for boats and other listeners. */
  function liftAt(time, px, pz) {
    const amplitude = heightAt(time);
    if (!amplitude) return 0;
    return amplitude * crestProfile((Math.hypot(px - x, pz - z) - radiusAt(time)) / width);
  }

  return { x, y, z, level, start, impact, launch, end, width, positionAt, radiusAt, heightAt, arrivalAt, liftAt };
}
