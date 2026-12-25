/**
 * What a film asks of its people by a pose, told to a creature in its own words: a scene says `strike`, `lie` or `restrain` of whoever stands in it, and a beast's motion
 * knows `strike`, `dead` and `held`.
 *
 * ```js
 * import { createPoseWords } from 'roamwright/motion/acting/pose-words.js';
 *
 * const tell = createPoseWords({ strike: ['strike', 'bite'], dead: ['dead', 'lie'] });
 * tell({}, 'bite'); // { strike: true, dead: false }
 * ```
 *
 * @level part
 * @need my beast to understand the poses my films ask of people
 * @module
 */

/**
 * Makes the one that tells.
 *
 * @param {Object<string, string[]>} words Each word the creature's motion knows, with the poses that mean it.
 * @returns {(act: object, pose: string) => object} Sets every one of the words on `act`, true where the pose means it, and gives `act` back.
 */
export function createPoseWords(words) {
  const names = Object.keys(words),
    meant = names.map(name => new Set(words[name]));
  return (act, pose) => {
    for (let i = 0; i < names.length; i++) act[names[i]] = meant[i].has(pose);
    return act;
  };
}

/**
 * Tells whether an actor strikes by a blow of a fight, whatever its pose: a weapon hand that weighs or a blow that reaches.
 *
 * @param {object} actor Its `fx_`, the blow of this frame (figure-pose.js), where it has one.
 * @returns {boolean} Whether it does.
 */
export const strikesNow = ({ fx_: blow }) => !!blow && (blow.w > BLOW || blow.reach > BLOW);
const BLOW = 0.05; // the least of a blow that is seen
