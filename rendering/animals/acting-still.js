/**
 * A beast in the middle of what it does, and still: thrown dead on a path, frozen at a blow, turned to stone. Its own acting (motion/acting/) brings it there; then it is drawn
 * where it stands, or as plain geometry without its bones, one or a hundred.
 *
 * ```js
 * import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
 * import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
 * import { settleActing } from 'roamwright/rendering/animals/acting-still.js';
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
 *
 * const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) }),
 *   fallen = settleActing(beast, createSaurianActing({ ground: (x, z) => 0 }), { pose: 'dead', x: 2, z: 5 });
 * scene.add(fallen.group);
 * ```
 *
 * @level part
 * @need a dead or frozen beast of a scene, in a pose of its own
 * @module
 */

const RATE = 30; // steps a second

/**
 * Lets a figure act until it has come to rest in a pose.
 *
 * @param {object} figure The beast, as its maker gives it (`createLimbedFigure`, `createSaurianFigure`): its bones are moved in place. Its group stays where it is.
 * @param {{ bearing: Function }} acting How its kind bears itself.
 * @param {object} [still]
 * @param {string} [still.pose='dead'] What it does.
 * @param {number} [still.x=0] Where it stands, in metres; `y` and `z` with it, 0 if not given.
 * @param {number} [still.y=0]
 * @param {number} [still.z=0]
 * @param {number} [still.yaw=0] Where it faces, radians.
 * @param {number} [still.seed=0.3] Its own number, 0 to 1, which tells it from another in the same pose.
 * @param {number} [still.seconds=3] How long it is given.
 * @returns {object} The figure as the actor that has moved: all it had, and where it stands.
 */
export function settleActing(figure, acting, { pose = 'dead', x = 0, y = 0, z = 0, yaw = 0, seed = 0.3, seconds = 3 } = {}) {
  const actor = { ...figure, x, y, z, yaw, seed, pose, fixY: null },
    work = {};
  for (let i = 0; i < seconds * RATE; i++) acting.bearing(actor, work, 1 / RATE, i / RATE);
  figure.group.updateMatrixWorld(true);
  return actor;
}
