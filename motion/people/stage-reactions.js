/**
 * What happens suddenly among the people of a scene (a blow, somebody going down, a scream, a blast), and when each of the others
 * notices it. Nobody answers at once and no two at the same moment: each has a delay of their own, drawn anew for every event,
 * so that a ring of onlookers starts raggedly, as people do. What was noticed holds the eyes for a while, and then lets them go.
 *
 * Whoever acts is watched from frame to frame, so a scene need not say that a blow fell or a body went down. Only what no person's
 * record shows (a blast) has to be told. Distances are metres, times seconds of the scene's clock, angles radians.
 *
 * ```js
 * const reactions = createStageReactions({ hash: createHash(3) });
 * ```
 *
 * @level part
 * @need people who notice a shout or a blow one after another and not all at once
 * @module
 */
import { TAU, clamp } from '../../math/numbers/scalar.js';

/**
 * What is noticed of each kind of event.
 * - `reach`: metres within which it is noticed (a blast's is told with it).
 * - `delay`: seconds the quickest takes to notice it, and how much longer the slowest. Something heard is answered sooner than
 *   something seen (Welford 1980, Reaction Times: about 0.16 against 0.2 at the least, to 0.5 for the unready).
 * - `holds`: seconds it keeps the eyes, at the least, and how much longer at the most.
 * - `startle`: how hard those close to it start, 0 to 1, and `near`, the metres within which they do.
 * - `heard`: whether it is noticed behind one's back too.
 * @type {Object<string, {reach: number, delay: number[], holds: number[], startle: number, near: number, heard: boolean}>}
 */
const STAGE_EVENTS = {
  blow: { reach: 8.5, delay: [0.18, 0.32], holds: [0.45, 0.5], startle: 1, near: 8.5, heard: false },
  fall: { reach: 16, delay: [0.2, 0.5], holds: [1.4, 1.8], startle: 0.6, near: 2.6, heard: false },
  scream: { reach: 30, delay: [0.15, 0.4], holds: [1.1, 1.5], startle: 0.5, near: 5, heard: true },
  blast: { reach: 24, delay: [0.12, 0.26], holds: [0.9, 1.6], startle: 1, near: 12, heard: true },
};
const EVENTS_KEPT = 4, // events held at once: the oldest gives way
  STARTLE_LASTS = 0.75, // seconds a start runs
  SAME_EVENT = 1.1, // seconds within which a second blow or blast is part of the first: starting over would snap an onlooker upright again
  USED_TO_IT = 0.55, // how much of a start is left when the same kind comes again within MEMORY seconds, and again of that
  MEMORY = 12,
  BESIDE = 0.2, // metres nearer than which an event is one's own
  BEHIND = 1.9, // radians off the facing past which nothing is seen
  MOST_WATCHED = 64; // people of one scene whose doings are followed
// What a person's record showed a frame ago, as bits.
const DRAWING = 1,
  STRIKING = 2,
  ARMED = 4,
  DOWN = 8,
  SCREAMING = 16;

const doingsOf = a =>
  (a.act?.A?.slide?.out > 0 ? DRAWING : 0) |
  (a.pose === 'strike' || a.fx_?.busy ? STRIKING : 0) |
  (a.armed ? ARMED : 0) |
  (a.falls || a.pose === 'dead' ? DOWN : 0) |
  (a.mood === 'scream' ? SCREAMING : 0);

/**
 * The sudden events of one stage and who has noticed them.
 * @param {object} [options]
 * @param {function(number, number, number): number} options.hash - A repeatable hash in [0, 1) of two integers and a seed: a scene
 *   wound back is answered as it was.
 * @returns {object} `reset()`: a scene begins or ends; `watch(cast, t)`: once a frame, notes what each of the cast has just begun;
 *   `blast(x, y, z, reach)`: something burst at a place, felt that many metres round; `noticed(a, i, t, allRound)`: the event that
 *   holds actor a (the i-th) now, or null, as `{ kind, number, who, x, y, z, bearing, age, startle, holds }`: which it was of the
 *   scene's, its bearing off their facing, seconds since they noticed it, how hard they start (0 to 1, 0 once the start is over)
 *   and whether it still keeps their eyes. `allRound`: they see behind them too, as a horse does. The record is shared by every call.
 */
function createStageReactions({ hash }) {
  const events = Array.from({ length: EVENTS_KEPT }, () => ({
      kind: null,
      number: 0,
      at: 0,
      who: null, // whose doing it is, if a person's
      x: 0,
      y: 0,
      z: 0,
      reach: 0,
      startle: 0,
    })),
    before = new Uint8Array(MOST_WATCHED),
    found = { kind: null, number: 0, who: null, x: 0, y: 0, z: 0, bearing: 0, age: 0, startle: 0, holds: false };
  let count = 0, // events since the scene began
    now = NaN, // the time of the last frame watched: what is told between two frames happened then
    primed = false; // what the cast was doing as it began is no event

  function reset() {
    for (const event of events) event.kind = event.who = null;
    now = NaN;
    before.fill(0);
    count = 0;
    primed = false;
  }

  // The latest event of a kind, or null.
  function latest(kind) {
    let last = null;
    for (const event of events) if (event.kind === kind && (!last || event.number > last.number)) last = event;
    return last;
  }

  function add(kind, who, x, y, z, reach) {
    const last = latest(kind),
      since = last ? now - last.at : Infinity;
    if ((kind === 'blow' || kind === 'blast') && since < SAME_EVENT) return;
    const event = events[count % EVENTS_KEPT];
    event.startle = since < MEMORY ? last.startle * USED_TO_IT : STAGE_EVENTS[kind].startle;
    event.kind = kind;
    event.number = ++count;
    event.at = now;
    event.who = who;
    event.x = x;
    event.y = y;
    event.z = z;
    event.reach = reach;
  }

  function blast(x, y, z, reach = STAGE_EVENTS.blast.reach) {
    if (!Number.isNaN(now)) add('blast', null, x, y, z, reach);
  }

  function watch(cast, t) {
    now = t;
    const many = Math.min(cast.length, MOST_WATCHED);
    for (let k = 0; k < many; k++) {
      const a = cast[k];
      if (!a) continue;
      const doing = doingsOf(a),
        begun = primed && a.active ? doing & ~before[k] : 0;
      before[k] = doing;
      if (!begun) continue;
      const kind = begun & DOWN ? 'fall' : begun & SCREAMING ? 'scream' : 'blow';
      add(kind, a, a.x, a.y, a.z, STAGE_EVENTS[kind].reach);
    }
    primed = true;
  }

  // Whether actor a, who is the i-th, has noticed an event by time t and still minds it; what it is to them goes into `found`.
  function minds(event, a, i, t, allRound) {
    if (!event.kind || event.who === a || (event.who && (!event.who.active || event.who.space !== a.space))) return false;
    const kind = STAGE_EVENTS[event.kind],
      age = t - event.at - kind.delay[0] - kind.delay[1] * hash(event.number, i, 51),
      held = kind.holds[0] + kind.holds[1] * hash(event.number, i, 52);
    if (!(age >= 0) || age >= Math.max(held, STARTLE_LASTS)) return false;
    // one who falls or runs is looked at where they are now, not where it began
    const x = event.who ? event.who.x : event.x,
      z = event.who ? event.who.z : event.z,
      far = Math.hypot(x - a.x, z - a.z);
    if (far < BESIDE || far > event.reach) return false;
    let bearing = Math.atan2(x - a.x, z - a.z) - a.yaw;
    bearing -= Math.round(bearing / TAU) * TAU;
    if (!kind.heard && !allRound && Math.abs(bearing) > BEHIND) return false;
    const near = Math.min(kind.near, event.reach);
    found.kind = event.kind;
    found.number = event.number;
    found.who = event.who;
    found.x = x;
    found.y = event.who ? event.who.y : event.y;
    found.z = z;
    found.bearing = bearing;
    found.age = age;
    // as hard at half the reach of the start, and from there less with the distance
    found.startle = age < STARTLE_LASTS ? event.startle * clamp(2 * (1 - far / near), 0, 1) : 0;
    found.holds = age < held;
    return true;
  }

  function noticed(a, i, t, allRound = false) {
    // the newest first: a scream after a blow draws the eyes from it
    for (let k = 0; k < EVENTS_KEPT; k++) {
      const event = events[(count - 1 - k + 2 * EVENTS_KEPT) % EVENTS_KEPT];
      if (minds(event, a, i, t, allRound)) return found;
    }
    return null;
  }

  return { blast, noticed, reset, watch };
}

export { STAGE_EVENTS, createStageReactions };
