/**
 * How a scene's beasts take fright at a blast, a scream or somebody going down: each after a delay of its own, as the people do
 * (stage-reactions.js). A horse under a rider, or held by one, shies on the spot with its head to the noise, throws its head up
 * if it is on its way, and close to a blast may rear; its rider keeps it there. A dog that is nobody's fighter runs off, stands
 * cowering for a while, and is itself again. Blows are the business of people: a horse among fighters does not mind each one.
 *
 * ```js
 * const takeFright = createBeastFright({ noticed: () => null, mounts: { cue() {}, idle: () => true }, creatures: {}, newMove() {}, hash: createHash(3) });
 * takeFright(actor, dt, seconds); // each frame, for each beast
 * ```
 *
 * @level part
 * @need horses and dogs that start at an explosion or a scream
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

const LEAST = 0.12, // how hard a start has to be for a beast to show it, 0 to 1
  HARD = 0.6, // and for a horse to rear at a blast rather than shy,
  REARS = 0.35, // which so many of them do
  GOING = 0.8, // metres a second above which a horse is on its way
  OWN_DELAY = 101, // sets a beast's delay apart from its rider's
  RUN = 5.5, // metres a second of a dog that runs from a noise
  BODY = 0.35, // metres round a dog that must be clear of walls
  VEER = [0, 0.5, -0.5, 1, -1, 1.5, -1.5], // radians off the straight way from the noise, tried in turn where a wall stands
  COWERS = [2.5, 4]; // seconds it cowers once it has run, at the least and how much longer at the most

/**
 * @param {object} options
 * @param {function(object, number, number, boolean): ?object} options.noticed `createStageReactions`' own.
 * @param {{ cue: Function, idle: function(object): boolean }} options.mounts The horses' cues (mount-actions.js).
 * @param {Object<string, object>} options.creatures A world's creatures by kind; one with `flees(actor)`, metres, runs so far.
 * @param {Function} options.newMove figure-locomotion.js.
 * @param {function(number, number, number): boolean} [options.collide] Whether a circle at (x, z) meets a wall.
 * @param {function(number, number, number): number} options.hash A repeatable hash in [0, 1).
 * @returns {function(object, number, number): void} takeFright(actor, dt, t): once a frame for each of a scene's cast, before it is posed.
 */
export function createBeastFright({ noticed, mounts, creatures, newMove, collide = () => false, hash }) {
  const fled = new WeakMap(); // a dog that runs or cowers: its pose before, from when and until when

  function shy(actor, event) {
    const horse = actor.mount || actor.beside;
    if (actor.mounting || horse.H?.down || !mounts.idle(actor)) return; // one that lies, fallen or dead, does not start
    if (actor.mount && Math.abs(actor.speed) > GOING) mounts.cue(actor, 'toss');
    else if (actor.mount && !actor.move && event.kind === 'blast' && event.startle > HARD && hash(event.number, keyOf(actor), 53) < REARS)
      mounts.cue(actor, 'rear');
    else {
      const turned = event.bearing + (actor.mount ? 0 : actor.yaw - horse.yaw);
      mounts.cue(actor, 'shy', { toward: turned - Math.round(turned / TAU) * TAU, hard: event.startle });
    }
  }

  function flee(actor, event, far, t) {
    if (actor.move || actor.link || actor.pose === 'dead' || fled.has(actor)) return;
    const key = keyOf(actor),
      from = Math.atan2(actor.x - event.x, actor.z - event.z),
      long = far * (0.7 + 0.6 * hash(event.number, key, 54)),
      mirror = hash(event.number, key, 55) < 0.5 ? -1 : 1;
    for (const veer of VEER) {
      const sin = Math.sin(from + mirror * veer),
        cos = Math.cos(from + mirror * veer);
      if (!clear(actor, sin, cos, long)) continue;
      fled.set(actor, { pose: actor.pose, from: t, until: t + long / RUN + COWERS[0] + COWERS[1] * hash(event.number, key, 56) });
      actor.move = newMove(actor, actor.x + sin * long, actor.z + cos * long, long / RUN);
      actor.pose = 'cower';
      return;
    }
    actor.pose = 'cower'; // hemmed in
    fled.set(actor, { pose: 'idle', from: t, until: t + COWERS[0] });
  }
  function clear(actor, sin, cos, long) {
    for (let on = BODY; on < long + BODY; on += BODY) if (collide(actor.x + sin * on, actor.z + cos * on, BODY)) return false;
    return true;
  }
  // A dog that has cowered long enough is as it was, unless the script has since told it something else or the clock went back.
  function recover(actor, t) {
    const was = fled.get(actor);
    if (!was || (t < was.until && t >= was.from && actor.pose === 'cower')) return;
    if (actor.pose === 'cower') actor.pose = was.pose;
    fled.delete(actor);
  }

  return function takeFright(actor, dt, t) {
    const horse = actor.mount || actor.beside,
      far = horse ? 0 : (creatures[actor.kind]?.flees?.(actor) ?? 0);
    if (!horse && !far) return;
    if (far) recover(actor, t);
    const event = noticed(actor, keyOf(actor), t, true);
    // it starts in the frame in which it notices
    if (!event || event.age >= dt || event.kind === 'blow' || event.startle < LEAST) return;
    if (horse) shy(actor, event);
    else flee(actor, event, far, t);
  };
}
const keyOf = actor => OWN_DELAY + Math.floor(actor.seed * 1e5);
