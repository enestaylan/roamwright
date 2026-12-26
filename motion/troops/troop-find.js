/**
 * Finds someone in a scene's troops: the troops that hold a body, a kind or a beast, their members who have come on, and the one nearest a
 * spot.
 *
 * ```js
 * const guard = { name: 'guard', spec: { body: 'spearman' }, list: [{ home: 0, ax: 4, az: 9 }, { home: 1, ax: 30, az: 2 }] },
 *   hidden = { name: 'reserve', spec: { body: 'spearman' }, list: [{ home: TROOP_UNSEEN, ax: 5, az: 9 }] };
 * const spearmen = [guard, hidden].filter(troop => holdsSort(troop, 'spearman'));
 * nearestMember(spearmen, { x: 0, z: 10 }); // { x: 4, z: 9 }: the reserve has not come on
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level part
 * @need the soldier or the horse of a troop that stands nearest a spot
 * @module
 */
import { nearestTo } from '../../runtime/search/search-arrival.js';
import { TROOP_UNSEEN } from './troop-director.js';

/**
 * Whether a troop is of a sort, or rides it.
 * @param {{ spec: { body?: string, kind?: string, beast?: string, mounted?: unknown } }} troop
 * @param {string} sort A body, a kind or a beast; `horse` for whatever is mounted.
 * @returns {boolean}
 */
export const holdsSort = ({ spec }, sort) => [spec.body, spec.kind, spec.beast].includes(sort) || (sort === 'horse' && !!spec.mounted);

/**
 * Those of some troops who have come on.
 * @param {Iterable<{ list: { home: number }[] }>} troops
 * @param {number} [unseen=-1] The `home` of one who has not.
 * @returns {object[]}
 */
export const shownMembers = (troops, unseen = TROOP_UNSEEN) =>
  [...troops].flatMap(troop => troop.list.filter(member => member.home !== unseen));

/**
 * Where the member nearest a spot stands.
 * @param {Iterable<object>} troops
 * @param {{ x: number, z: number }} spot
 * @param {number} [unseen=-1]
 * @returns {{ x: number, z: number } | null} Null where nobody has come on.
 */
export const nearestMember = (troops, spot, unseen = TROOP_UNSEEN) =>
  nearestTo(
    shownMembers(troops, unseen).map(({ ax, az }) => ({ x: ax, z: az })),
    spot,
  );
