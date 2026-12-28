/**
 * Puts what one thing has in several lists of a world into them at once, and takes it out again at once: the near groups, the cells and the
 * ticks of a town's detail, which come as the visitor nears it and go when it is long behind.
 *
 * ```js
 * import { listTogether } from 'roamwright/runtime/frames/listed-together.js';
 *
 * const ticks = [], groups = ['the road'],
 *   detail = listTogether([[ticks, [() => {}]], [groups, ['a stall', 'a cart']]]);
 * detail.add(); // three groups, one tick
 * detail.remove(); // 'the road' alone again
 * ```
 *
 * @level part
 * @need detail that comes and goes as one, though a world keeps it in several lists
 * @module
 */

/**
 * Takes `entries` out of `list`, which stays the same list with the rest in their order.
 * @param {any[]} list
 * @param {any[]} entries
 */
function takeOut(list, entries) {
  const gone = new Set(entries);
  let kept = 0;
  for (const entry of list) if (!gone.has(entry)) list[kept++] = entry;
  list.length = kept;
}

/**
 * Makes such a group of entries.
 * @param {[any[] | undefined, any[]][]} rows Each a list and what goes into it. The entries are read when they are added, so a row may
 *   still be filled until then; a list may be missing where there is nothing for it.
 * @returns {{ add: () => void, remove: () => void }} `add` puts them at the ends of their lists; `remove` takes them out, wherever they are.
 */
export function listTogether(rows) {
  const filled = () => rows.filter(([, entries]) => entries.length);
  return {
    add: () => filled().forEach(([list, entries]) => list.push(...entries)),
    remove: () => filled().forEach(([list, entries]) => takeOut(list, entries)),
  };
}
