/**
 * A swarm of small fliers as one of a film's cast: one actor is the whole swarm (rendering/animals/swarm-actor.js), which goes where the actor is sent. It is on the wing, or, of a kind that settles, down on its places
 * until it is sent or told to `fly`.
 *
 * ```js
 * import { createSwarmActing } from 'roamwright/motion/acting/swarm-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { wasps: createSwarmActing({ settles: () => true }) } });
 * ```
 *
 * @level part
 * @need a swarm that settles, rises and follows in a film
 * @module
 */
const STILL = 0.02, // metres a second under which it is not on its way
  DOWN = 0.93, // how many of them sit at most: some are always about to leave
  SOON = { settle: 1.9, rise: 5 }; // a second

/**
 * How swarms bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} [options]
 * @param {(actor: object) => boolean} [options.settles] Whether this one's kind sits down where it is left; none does if not given.
 * @returns {{ motion: Function, place: Function }}
 */
export const createSwarmActing = ({ settles = () => false } = {}) => ({
  motion(a, w, dt, t) {
    const { rig } = a;
    w.bob = 0;
    w.rise = 0;
    if (!rig) return;
    const rests = settles(a) && a.pose !== 'fly' && a.speed < STILL;
    rig.settled += ((rests ? DOWN : 0) - rig.settled) * Math.min(1, dt * (rests ? SOON.settle : SOON.rise));
    rig.update(t, rig.settled);
  },
  place(a, w, group) {
    group.rotation.set(0, a.yaw, 0);
  },
});
