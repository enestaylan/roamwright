/**
 * The same person at another time: older, wounded, in other clothes, as an entry of the cast beside the one they already have. The earlier entry stays
 * as it is, and one person is not met twice.
 *
 * ```js
 * import { laterSelf } from 'roamwright/runtime/films/later-self.js';
 *
 * const cast = { miller: { name: 'The miller', look: { garb: 'tunic', hair: 0x2a2018 }, home: { at: 'mill', d: [2, 1] } } };
 * cast.miller_old = laterSelf(cast.miller, { hair: 0xb8b4ac, age: 1 }, { at: 'inn', d: [0, 3] });
 * ```
 *
 * @level world
 * @need the same person older, wounded or in other clothes, beside who they were
 * @module
 */

/**
 * A person's entry of the cast at another time of their life.
 *
 * @param {object} person Their entry as it stands; it is not changed.
 * @param {object} [look] What is different in how they look.
 * @param {object} [home] Where they live now. Without it they are met only in films: the earlier entry keeps its own home.
 * @returns {object}
 */
export function laterSelf({ home: _earlier, ...person }, look = {}, home = undefined) {
  return { ...person, look: { ...person.look, ...look }, ...(home && { home }) };
}
