/**
 * Finds someone in a scene's troops: the troops that hold a body, a kind or a beast, and their members who have come on.
 *
 * ```js
 * const guard = { name: 'guard', spec: { body: 'spearman' }, list: [{ home: 0, ax: 4, az: 9 }, { home: 1, ax: 30, az: 2 }] },
 *   hidden = { name: 'reserve', spec: { body: 'spearman' }, list: [{ home: TROOP_UNSEEN, ax: 5, az: 9 }] };
 * const spearmen = [guard, hidden].filter(troop => holdsSort(troop, 'spearman'));
 * shownMembers(spearmen).length; // 2: the reserve has not come on
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level place
 * @need to find the soldiers or the horses of one sort among a scene's troops
 * @module
 */
import { TROOP_UNSEEN } from './troop-director.js';

/**
 * Whether a troop is of a sort, or rides it.
 * @param {{ spec: { body?: string, kind?: string, beast?: string, mounted?: unknown } }} troop
 * @param {string} sort A body, a kind or a beast; `horse` for whatever is mounted.
 * @returns {boolean}
 */
export function holdsSort(troop, sort) {
  const { body, kind, beast, mounted } = troop.spec;
  return [body, kind, beast].includes(sort) || (sort === 'horse' && !!mounted);
}
/**
 * Those of some troops who have come on.
 * @param {Iterable<{ list: { home: number }[] }>} troops
 * @param {number} [unseen=-1] The `home` of one who has not.
 * @returns {object[]}
 */
export const shownMembers = (troops, unseen = TROOP_UNSEEN) =>
  [...troops].flatMap(troop => troop.list.filter(member => member.home !== unseen));
