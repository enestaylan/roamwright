/**
 * Scene script coordinate resolution and step-analysis helpers: resolves anchor-relative positions,
 * named places, `['ground', offset]` heights, continuous walks, prop-carried moves, and blast wear.
 * Pure runtime module with zero Three.js or DOM dependencies.
 * @module
 */

const DEFAULT_WALKS_ON = 0.15;
// `'<id>:eyes'`: a point just before an actor's eyes, at this share of its height and this many metres ahead along its facing
// (eyes sit at about 93% of a standing figure's height), for what burns or glows from the eyes themselves.
const EYES = ':eyes',
  EYE_SHARE = 0.93,
  EYE_AHEAD = 0.1;

/**
 * Resolves a scene height specification relative to `anchorY`, ground height, or a named place.
 * Accepts a numeric offset from `anchorY`, `'ground'`, a named place key, or `['ground' | place, offset]`.
 * @param {number | string | [string, number]} value Height specification from a scene script.
 * @param {number} anchorY Scene anchor world Y height.
 * @param {number} x World X coordinate used when sampling `'ground'`.
 * @param {number} z World Z coordinate used when sampling `'ground'`.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler.
 * @param {(name: string) => number | { y: number }} [resolveNamed] Named-place lookup.
 * @returns {number} Resolved world Y coordinate in metres.
 */
export function resolveSceneY(value, anchorY, x, z, groundAt, resolveNamed) {
  if (Array.isArray(value)) {
    const base = value[0] === 'ground' ? groundAt(x, z) : resolveSceneY(value[0], anchorY, x, z, groundAt, resolveNamed);
    return base + (value[1] || 0);
  }
  if (typeof value === 'string') {
    if (value === 'ground') return groundAt(x, z);
    const place = resolveNamed?.(value);
    return typeof place === 'number' ? place : place.y;
  }
  return anchorY + value;
}

/**
 * Resolves a scene position specification into `out` (`{ x, y, z }`): a special `'@…'` target,
 * an actor id (at chest height `y + height * 0.72`), an actor id with `':eyes'` (just before its eyes, ahead along its `yaw`),
 * or an anchor-relative `[dx, ySpec, dz]` triple.
 * @param {string | [number, number | string | [string, number], number]} spec Position specification.
 * @param {{ x: number, y: number, z: number }} anchor Scene anchor world position.
 * @param {Record<string, { x: number, y: number, z: number, height: number, yaw?: number }>} actors Actor table by id.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler.
 * @param {(name: string) => number | { y: number }} [resolveNamed] Named-place lookup.
 * @param {(name: string, out: { x: number, y: number, z: number }) => boolean} [resolveSpecial] Handler for special string targets (e.g. `'@…'`).
 * @param {{ x: number, y: number, z: number, set?: Function }} out Destination vector or coordinate object.
 * @returns {{ x: number, y: number, z: number }} The populated `out` object.
 */
export function resolveScenePos(spec, anchor, actors, groundAt, resolveNamed, resolveSpecial, out) {
  if (typeof spec === 'string') {
    if (resolveSpecial && resolveSpecial(spec, out)) return out;
    const eyes = spec.endsWith(EYES),
      a = actors[eyes ? spec.slice(0, -EYES.length) : spec],
      ahead = eyes ? EYE_AHEAD : 0,
      x = a.x + Math.sin(a.yaw || 0) * ahead,
      y = a.y + a.height * (eyes ? EYE_SHARE : 0.72),
      z = a.z + Math.cos(a.yaw || 0) * ahead;
    if (out.set) return out.set(x, y, z);
    out.x = x;
    out.y = y;
    out.z = z;
    return out;
  }
  const wx = anchor.x + spec[0],
    wz = anchor.z + spec[2],
    wy = resolveSceneY(spec[1], anchor.y, wx, wz, groundAt, resolveNamed);
  if (out.set) return out.set(wx, wy, wz);
  out.x = wx;
  out.y = wy;
  out.z = wz;
  return out;
}

/**
 * Returns true if the same actor has another `'move'` step beginning within `windowSeconds` of
 * `step`'s completion, so locomotion flows smoothly without halting between segments.
 * @param {readonly any[]} steps Chronological scene steps array.
 * @param {number} nextIndex Index of the next step after `step`.
 * @param {readonly any[]} step Current `'move'` step `[time, 'move', actorId, x, z, dur, ...]`.
 * @param {number} [windowSeconds] Maximum gap in seconds to treat as continuous walking (default `0.15`).
 * @returns {boolean} True when the actor continues walking into the next move.
 */
export function stepWalksOn(steps, nextIndex, step, windowSeconds = DEFAULT_WALKS_ON) {
  const ends = step[0] + step[5];
  for (let i = nextIndex; i < steps.length && steps[i][0] <= ends + windowSeconds; i++) {
    if (steps[i][1] === 'move' && steps[i][2] === step[2] && steps[i][0] >= ends - windowSeconds) return true;
  }
  return false;
}

/**
 * Returns true if a `'move'` step matches the start time and duration of a `'prop' ... 'to'` step
 * (such as passengers carried aboard a moving boat), indicating the actor is carried rather than walking.
 * @param {readonly any[]} steps Scene steps array.
 * @param {readonly any[]} step Current `'move'` step.
 * @returns {boolean} True when carried by a synchronized moving prop.
 */
export function stepRidesProp(steps, step) {
  for (let i = 0; i < steps.length; i++) {
    const other = steps[i];
    if (other[1] === 'prop' && other[3] === 'to' && Math.abs(other[0] - step[0]) < 0.05 && other[8] === step[5]) return true;
  }
  return false;
}

/**
 * Applies blood splatter, blast scorch, or dust wear to active cast members near a scripted burst.
 * @param {Record<string, object> | null | undefined} cast Scene cast definition map.
 * @param {Record<string, object>} actors Actor table by id.
 * @param {string} kind Burst kind (`'blood'`, `'fire'`, `'dark'`, `'darkFire'`, `'violet'`, `'earth'`, `'dust'`, etc.).
 * @param {any} targetSpec Burst target spec (actor id or position).
 * @param {number} x Burst world X coordinate.
 * @param {number} z Burst world Z coordinate.
 * @param {number} [size] Burst radius scale (default `1`).
 * @param {(actor: object, dust: number, sweat: number, blood: number, scorch: number) => void} [addWear] Wear accumulator callback.
 * @param {boolean} [burns] Whether a `'dark'` or `'darkFire'` burst burns: darkness that only comes and goes, or dark fire that
 *   only flickers over its caster, scorches nobody (default `false`).
 */
export function applyBurstWear(cast, actors, kind, targetSpec, x, z, size = 1, addWear = () => {}, burns = false) {
  if (!cast) return;
  if (kind === 'blood') {
    const direct = typeof targetSpec === 'string' ? actors[targetSpec] : null;
    if (direct) addWear(direct, 0, 0, 0.44, 0);
    for (const id in cast) {
      const c = actors[id];
      if (!c?.active || c === direct) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < 2.2) addWear(c, 0, 0, 0.18 * (1 - d / 2.2), 0);
    }
    return;
  }
  const scorchBlast = kind === 'fire' || kind === 'violet' || ((kind === 'dark' || kind === 'darkFire') && burns),
    dustBlast = kind === 'earth' || kind === 'dust';
  if (!scorchBlast && !dustBlast) return;
  const reach = Math.max(3, size * 2.4);
  for (const id in cast) {
    const c = actors[id];
    if (!c?.active) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d >= reach) continue;
    const falloff = 1 - d / reach;
    addWear(c, (dustBlast ? 0.34 : 0.14) * falloff, 0.04 * falloff, 0, scorchBlast ? 0.46 * falloff : 0);
  }
}
