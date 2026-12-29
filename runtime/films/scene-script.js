/**
 * Scene script coordinate resolution and step-analysis helpers: resolves anchor-relative positions,
 * named places, `['ground', offset]` heights, continuous walks, prop-carried moves, and blast wear.
 * Pure runtime module with zero Three.js or DOM dependencies.
 *
 * ```js
 * const actors = { hero: { x: 4, y: 0, z: -2, height: 1.8, yaw: 0 } };
 * const at = resolveScenePos('hero:eyes', { x: 0, y: 0, z: 0 }, actors, groundAt, () => null, null, new THREE.Vector3());
 * ```
 *
 * @level world
 * @need places in a film's script written from the scene's middle, or by somebody's name
 * @module
 */

const DEFAULT_WALKS_ON = 0.15;
// `'<id>:eyes'`: a point just before an actor's eyes, at this share of its height and this many metres ahead along its facing
// (eyes sit at about 93% of a standing figure's height), for what burns or glows from the eyes themselves.
const EYES = ':eyes',
  EYE_SHARE = 0.93,
  EYE_AHEAD = 0.1;

/**
 * The actor a target of a script's names: `'<id>'` itself, or `'<id>:eyes'`.
 * @param {string} spec
 * @returns {string}
 */
export const sceneActorId = spec => (spec.endsWith(EYES) ? spec.slice(0, -EYES.length) : spec);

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
      a = actors[sceneActorId(spec)],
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
 * True if a scene gives someone a seat of their own: a height in metres, or a seat's record.
 * @param {unknown} seat A cast entry's `seat`, or the last element of a `'pose'` step.
 * @returns {boolean} False for a named way of sitting, or nothing.
 */
export const isSceneSeat = seat => typeof seat === 'number' || (!!seat && typeof seat === 'object');

/**
 * A seat a scene gives someone sitting, every part of it said, for the seated pose to be solved from.
 * @param {number | { y: number, table?: number, foot?: number, tuckRobe?: boolean, cross?: boolean, blade?: boolean | 'both' }} seat
 *   The seat's height in metres over the ground under them; or a record, which can add a table's height, a footrest's height
 *   (the feet set on a throne's footstool), a robe gathered over a backed chair, legs crossed on the seat, and a worn blade held
 *   drawn, point down by the right knee (`true`) or in both fists between the feet (`'both'`).
 * @param {string} space Id of the space the seat stands in; the pose leaves the seat out anywhere else.
 * @returns {object} The seat, as `motion/people/figure-seat.js` reads it.
 */
export const sceneSeat = (seat, space) =>
  typeof seat === 'number'
    ? { y: seat, table: 0, tuckRobe: false, sp: space }
    : {
        y: seat.y,
        table: seat.table || 0,
        foot: seat.foot || 0,
        tuckRobe: !!seat.tuckRobe,
        cross: !!seat.cross,
        blade: seat.blade === 'both' ? 'both' : !!seat.blade,
        sp: space,
      };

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
 * Whether the next thing the walker of a `'move'` step does with their legs is to mount: `[seconds, 'mount', who]`.
 * @param {readonly any[]} steps Chronological scene steps array.
 * @param {number} nextIndex Index of the next step after `step`.
 * @param {readonly any[]} step The `'move'` step.
 * @returns {boolean}
 */
export function stepMounts(steps, nextIndex, step) {
  for (let i = nextIndex; i < steps.length; i++) {
    const [, verb, who] = steps[i];
    if (who === step[2] && (verb === 'mount' || verb === 'move' || verb === 'back' || verb === 'place')) return verb === 'mount';
  }
  return false;
}

/**
 * The actor a script names as the end of a shot or a beam.
 * @param {Object<string, object>} actors The scene's actors by name.
 * @param {any} spec An actor's name; a name that begins with `@` is a place's, and an array is a place.
 * @returns {object | null | undefined} None for a place.
 */
export const namedActor = (actors, spec) => (typeof spec === 'string' && spec[0] !== '@' ? actors[spec] : null);
/**
 * The place a script gives in numbers, where the world names none of its own.
 * @param {any} spec `[x, y, z]`; the middle of the world for anything else.
 * @param {import('three').Vector3} out Written and given back.
 */
export const placeGiven = (spec, out) => (Array.isArray(spec) ? out.set(spec[0], spec[1], spec[2]) : out.set(0, 0, 0));

/**
 * Applies blood splatter, blast scorch, or dust wear to active cast members near a scripted burst.
 * @param {Record<string, object> | null | undefined} cast Scene cast definition map.
 * @param {Record<string, object>} actors Actor table by id.
 * @param {object} options
 * @param {string} options.kind Burst kind (`'blood'`, `'fire'`, `'dark'`, `'darkFire'`, `'violet'`, `'earth'`, `'dust'`, etc.).
 * @param {any} options.target What the burst strikes (actor id or position).
 * @param {number} options.x Burst world X coordinate.
 * @param {number} options.z Burst world Z coordinate.
 * @param {number} [options.size] Burst radius scale (default `1`).
 * @param {(actor: object, dust: number, sweat: number, blood: number, scorch: number) => void} [options.addWear] Wear accumulator callback.
 * @param {boolean} [options.burns] Whether a `'dark'` or `'darkFire'` burst burns: darkness that only comes and goes, or dark fire that
 *   only flickers over its caster, scorches nobody (default `false`).
 */
export function applyBurstWear(cast, actors, { kind, target, x, z, size = 1, addWear = () => {}, burns = false }) {
  if (!cast) return;
  if (kind === 'blood') {
    const direct = typeof target === 'string' ? actors[target] : null;
    if (direct) addWear(direct, 0, 0, 0.44, 0);
    for (const id in cast) {
      const actor = actors[id];
      if (!actor?.active || actor === direct) continue;
      const d = Math.hypot(actor.x - x, actor.z - z);
      if (d < 2.2) addWear(actor, 0, 0, 0.18 * (1 - d / 2.2), 0);
    }
    return;
  }
  const scorchBlast = kind === 'fire' || kind === 'violet' || ((kind === 'dark' || kind === 'darkFire') && burns),
    dustBlast = kind === 'earth' || kind === 'dust';
  if (!scorchBlast && !dustBlast) return;
  const reach = Math.max(3, size * 2.4);
  for (const id in cast) {
    const actor = actors[id];
    if (!actor?.active) continue;
    const d = Math.hypot(actor.x - x, actor.z - z);
    if (d >= reach) continue;
    const falloff = 1 - d / reach;
    addWear(actor, (dustBlast ? 0.34 : 0.14) * falloff, 0.04 * falloff, 0, scorchBlast ? 0.46 * falloff : 0);
  }
}
