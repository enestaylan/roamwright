/**
 * Whom each of a scripted scene's cast will look at, for scene-forecast.js: the script's own word, or whoever did something last,
 * as the cast's gaze has it (figure-gaze.js). The glances and startles that depend on a clock are no part of it.
 * Metres, radians and seconds.
 *
 * ```js
 * const log = createStageLog();
 * log.heed('keeper', 4); // the keeper does something at the fourth second
 * const { who } = log.at(6);
 * ```
 *
 * @level world
 * @need to know before a scene is played who will be looking at whom
 * @module
 */
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { createBodyAttention } from '../people/body-attention.js';
import { EYES_AT, GAZE_LIMITS, addressedOf } from '../people/figure-gaze.js';

const EYES_OF = { dead: EYES_AT.down, lie: EYES_AT.down, prone: EYES_AT.down };
const TOLD = 0.9, // of the way to what is looked at that a head turns, and tips
  TIPPED = 0.85;

/**
 * Keeps who held the stage when.
 * @returns {{ heed: (id: string, t: number) => void, at: (t: number) => { who: string | null, was: string | null } }} `heed` tells
 *   that somebody does something at a second (told in time order), `at` answers who did so last by then, and who before them.
 */
export function createStageLog() {
  const turns = [];
  return {
    heed(id, t) {
      const last = turns[turns.length - 1];
      if (id !== last?.who) turns.push({ t, who: id, was: last?.who ?? null });
    },
    at(t) {
      let now = { who: null, was: null };
      for (const turn of turns) {
        if (turn.t > t) break;
        now = turn;
      }
      return now;
    },
  };
}

/**
 * How far somebody's head is turned and tipped from the way their body faces.
 * @param {object} who - One of the forecast's cast, with `watch` (an id, a point or null).
 * @param {{ cast: Record<string, object>, stage: { who: string | null, was: string | null } }} scene - The cast then, and who held the stage.
 * @param {{ x: number, y: number, z: number }} led - What the scene leads the eye to while nobody has done anything yet.
 * @returns {{ yaw: number, pitch: number }} Radians, to the side and up.
 */
export function gazeOf(who, { cast, stage }, led) {
  const leader = cast[stage.who];
  let seen = typeof who.watch === 'string' ? cast[who.watch] : who.watch;
  if (!seen) {
    seen = who === leader ? addressedOf(who, cast[stage.was], Object.values(cast)) : leader;
    if (!seen?.active) seen = who === leader ? null : led;
  }
  if (!seen || seen === who) return { yaw: 0, pitch: 0 };
  const x = seen.x - who.x,
    z = seen.z - who.z,
    far = Math.hypot(x, z);
  let aside = Math.atan2(x, z) - who.yaw;
  aside = Math.atan2(Math.sin(aside), Math.cos(aside));
  if (far < (seen.id ? GAZE_LIMITS.faceToFace : GAZE_LIMITS.tooNear) || Math.abs(aside) > GAZE_LIMITS.behind) return { yaw: 0, pitch: 0 };
  const eyes = seen.height ? seen.y + seen.height * (EYES_OF[seen.pose] ?? EYES_AT.up) : seen.y,
    up = Math.atan2(eyes - (who.y + who.height * EYES_AT.up), far);
  return {
    yaw: clamp(aside, -GAZE_LIMITS.sideways, GAZE_LIMITS.sideways) * TOLD,
    pitch: clamp(up, -GAZE_LIMITS.down, GAZE_LIMITS.up) * TIPPED,
  };
}

// How far round somebody of the cast stands from the way they face whom they mind, or NaN: a point in the air is for the eyes alone.
function bearingOf(who, cast, { who: holds, was }) {
  const leader = cast[holds],
    seen = who.watch ? cast[who.watch] : who === leader ? addressedOf(who, cast[was], Object.values(cast)) : leader;
  if (!seen?.active || seen === who) return NaN;
  const x = seen.x - who.x,
    z = seen.z - who.z;
  if (Math.hypot(x, z) < GAZE_LIMITS.faceToFace) return NaN;
  const off = Math.atan2(x, z) - who.yaw;
  return off - Math.round(off / TAU) * TAU;
}

/**
 * Has the feet of a scene's stand-ins follow their heads, as the cast's do (body-attention.js): but for what is sudden.
 * @param {(x: number, y: number, salt: number) => number} hash - The world's own, by which each waits as long as they do.
 * @returns {(cast: Record<string, object>, held: { who: string | null, was: string | null }, dt: number) => void} Called at each step
 *   with the stand-ins and who holds the stage: it sets `turn` on those who come round.
 */
export function createFeetForecast(hash) {
  const follow = createBodyAttention({ gaze: { on: true, scene: 0 }, hash }),
    look = { bearing: NaN, sudden: false };
  return function step(cast, held, dt) {
    let i = 0;
    for (const id in cast) {
      const who = cast[id];
      look.bearing = who.active && who.kind === 'human' ? bearingOf(who, cast, held) : NaN;
      if (!who.coupled.length) follow(who, i, look, dt);
      i++;
    }
  };
}
