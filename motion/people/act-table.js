/**
 * The acts a figure can do in one world: the engine's own (figure-acts.js) and those the world has told of with
 * `defineKind('movement', name, { act })`. The cast's bodies and the look ahead of a film take them from here, so that a world's own
 * gesture is foreseen as it is played.
 *
 * ```js
 * const { table } = createActTable();
 * const names = Object.keys(table);
 * ```
 *
 * @level part
 * @need a movement of my own added to those people can do
 * @module
 */
import { kindsOf, toldKind } from '../../runtime/kinds/kinds.js';
import { defineAct } from './define-act.js';
import { FIGURE_ACTS, startAct as startActIn } from './figure-acts.js';

/**
 * Makes the table of a world's acts.
 * @param {object} [kinds] - The world's own list of kinds (kinds.js); without it, those told to all.
 * @returns {{ table: Record<string, object>, startAct: (a: object, name: string, delay?: number) => boolean }} The acts by name, and
 *   `startAct` of figure-acts.js by that table.
 */
export function createActTable(kinds) {
  const table = { ...FIGURE_ACTS },
    told = new Set();
  for (const name in kindsOf('movement', { list: kinds })) take(name);
  // An act of the world's own is made when it is first asked for: it may be told after the page's people are there.
  function take(name) {
    const act = toldKind('movement', name, kinds)?.act;
    if (act && !told.has(act)) {
      table[name] = Array.isArray(act) ? defineAct(...act) : act;
      told.add(act);
    }
  }
  return {
    table,
    startAct(a, name, delay = 0) {
      take(name);
      return startActIn(a, name, delay, table);
    },
  };
}
