/**
 * An animal on the four-legged skeleton (rendering/animals/animal-canine-figure.js) as one of a film's cast: a dog, a wolf, a great cat, a bear. Its body rises and falls on its
 * own legs, it prowls, guards, sits, cowers and strikes as a scene asks, and dead it lies on its side.
 *
 * ```js
 * import { createCanineActing } from 'roamwright/motion/acting/canine-acting.js';
 * import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
 *
 * const { poseActor } = createFigurePose({ creatures: { wolf: createCanineActing({ ground: (x, z) => 0 }) } });
 * ```
 *
 * @level part
 * @need a dog, a wolf or a great cat of my own that acts in a film
 * @module
 */
import { caninePose } from '../animals/animal-canine-bearing.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { layOnSide } from '../people/figure-rest.js';

/**
 * How such animals bear themselves in a cast, in the shape `createFigurePose` takes of a kind of creature.
 *
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height in metres.
 * @param {number} [options.flees=7] Metres one that lives among people runs from a blast or a scream; a breed that is not at ease with them stands its ground.
 * @returns {{ flees: Function, bearing: Function, place: Function }}
 */
export const createCanineActing = ({ ground, flees = 7 }) => ({
  flees: ({ rig }) => (rig?.breed.ease ? flees : 0),
  bearing(a, w, dt, t, watch) {
    w.bob = caninePose(a, dt, t, w.blow, ground, watch);
  },
  place: (a, w, group) => layOnSide(a, w, group, a.cur[POSE_LIE]),
});
