/**
 * Groups of tables in a square or before a cafe: rows that people have pushed out of line, a parasol over some, and who sits at them. Rows for `placeThings`
 * and places for `fillCityStreets`. Worker-safe.
 *
 * ```js
 * import { tableGroups, tableGuests } from 'roamwright/geometry/towns/table-groups.js';
 *
 * const { tables, parasols } = tableGroups([{ x: 0, z: 0, wide: 7, deep: 11, count: 15, shade: 5 }], { turn: 0.4, set: { chair: 'slats', colour: 0xc01f24 } }),
 *   guests = tableGuests(tables, { taken: 0.6, heightAt: () => 0 }); // where they sit, and the way they look
 * ```
 *
 * @level whole
 * @need many tables outside a cafe or in a square, with people at them
 * @module
 */
import { createHash, drawnOf } from '../../math/numbers/random.js';
import { tableSeats } from './pavement-tables.js';

/** What those at a table in a square do, each with how often against the others. */
const AT_TABLE = Object.freeze({ '': 3, chat: 5, eat: 3, drink: 3, phone: 3, read: 0.5, type: 0.4 });

const PUSHED = 0.9, // metres a table stands out of its row at most, to both sides together
  ASIDE = [0.5, 0.3]; // where the foot of a parasol stands beside its table

/**
 * @param {{ x: number, z: number, wide: number, deep: number, count: number, shade?: number }[]} groups Of each its middle, how far it reaches across and along, metres,
 *   how many tables it has, and one in how many stands under a parasol (none).
 * @param {object} [o]
 * @param {number} [o.turn=0] How far their rows are turned, radians from +x towards +z.
 * @param {number} [o.seed=41] How they were pushed about.
 * @param {number[]} [o.seats=[2, 4]] How many chairs a table has, at least and at most.
 * @param {object} [o.set={}] What else each set is told (`TableSet`): its chairs, colours and size.
 * @param {object} [o.parasol={}] What each parasol is told: `colours`, `sides`, `reach`.
 * @returns {{ tables: object[], parasols: object[] }} Things for `placeThings`.
 */
export function tableGroups(groups, { turn = 0, seed = 41, seats = [2, 4], set = {}, parasol = {} } = {}) {
  const hash = createHash(seed),
    [sin, cos] = [Math.sin(turn), Math.cos(turn)],
    parasols = [],
    tables = groups.flatMap(({ x, z, wide, deep, count, shade = 0 }, group) => {
      const across = Math.max(2, Math.round(Math.sqrt((count * wide) / deep))),
        rows = Math.max(1, Math.ceil(count / across) - 1);
      return Array.from({ length: count }, (_, i) => {
        const own = group * 50 + i,
          u = ((i % across) / (across - 1) - 0.5) * wide + (hash(own, 1) - 0.5) * PUSHED,
          v = (Math.floor(i / across) / rows - 0.5) * deep + (hash(own, 2) - 0.5) * PUSHED,
          at = { x: x + u * cos - v * sin, z: z + u * sin + v * cos, yaw: hash(own, 3) * 3 };
        if (shade && i % shade === 0) parasols.push({ kind: 'parasol', ...at, x: at.x + ASIDE[0], z: at.z + ASIDE[1], ...parasol });
        return {
          kind: 'tables',
          ...at,
          pick: hash(own, 4),
          seats: seats[0] + Math.floor(hash(own, 5) * (seats[1] - seats[0] + 0.6)),
          ...set,
        };
      });
    });
  return { tables, parasols };
}

/**
 * Who sits at the tables.
 *
 * @param {object[]} tables As {@link tableGroups} gives them.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.taken=0.6] How many of the chairs have somebody on them, 0 to 1.
 * @param {number} [o.seed=41] Which of them.
 * @param {Record<string, number>} [o.doing] What they do meanwhile (`at` of crowd-pastimes.js), each with how often against the others; `''` for nothing.
 * @returns {object[]} Places for whoever sits, `x`, `y`, `z`, `yaw` and `at`.
 */
export function tableGuests(tables, { heightAt, taken = 0.6, seed = 41, doing = AT_TABLE }) {
  const hash = createHash(seed);
  return tables.flatMap(({ yaw, ...set }, table) =>
    tableSeats({ ...set, y: heightAt(set.x, set.z), turn: -yaw })
      .map((seat, i) => ({ ...seat, at: drawnOf(doing, hash(table * 7 + i, 6)) }))
      .filter((_, i) => hash(table * 7 + i, 5) < taken),
  );
}
