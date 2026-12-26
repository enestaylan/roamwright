/**
 * What the keys of a page do, as a table: a row for each key, with the moments in which it counts, so that a page says its keys in one
 * place and none of them acts behind a film, a panel or a field that is written in.
 *
 * ```js
 * const keys = createKeyTable({
 *   now: () => 'world',
 *   rows: [
 *     { key: 'KeyM', in: 'world panel', does: () => console.log('the map') },
 *     { key: '/', in: 'world', does: () => console.log('the search') },
 *   ],
 * });
 * addEventListener('keydown', keys.press);
 * ```
 *
 * @level world
 * @need to say what each key does, and when
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';

const FIELDS = new Set(['INPUT', 'SELECT', 'TEXTAREA']);
/**
 * Whether a key was pressed in a field that is written in, which every key then belongs to.
 *
 * @param {KeyboardEvent} event
 * @returns {boolean}
 */
export const isInField = event => FIELDS.has(event.target?.tagName);
const isSign = key => key.length === 1; // `/` stands on another key on each keyboard: it goes by what is written, a `KeyM` by where it lies

/**
 * @param {object} options
 * @param {ReadonlyArray<{ key: string, in?: string, does: (event: KeyboardEvent) => boolean | void, repeats?: boolean }>} options.rows `key`
 *   as `KeyboardEvent.code` writes it, or the one sign it types; `in` the moments in which it counts,
 *   parted by spaces, every one unless given; `does`, which with `false` leaves the key to the rows below and to the page. `*` is any key.
 * @param {() => string} [options.now] The moment the page is in: one word of its own (`title`, `world`, `panel`, `film`).
 * @returns {{ press: (event: KeyboardEvent) => boolean }} `press` says whether a row took the key; the browser then does nothing with it. A
 *   key held down counts once, unless its row `repeats`. Keys pressed in a field, or with Ctrl, Alt or Meta, are the field's and the browser's.
 * @throws {TypeError} For a row without its key or what it does.
 */
export function createKeyTable({ rows, now = () => '' }) {
  checkRows('createKeyTable', 'rows', rows, { key: 'text', does: 'function', 'in?': 'text' });
  const table = rows.map(row => ({ ...row, moments: row.in?.split(/\s+/) ?? null }));
  return {
    press(event) {
      if (isInField(event) || event.ctrlKey || event.metaKey || event.altKey) return false;
      const moment = now();
      for (const { key, moments, does, repeats } of table) {
        if (key !== '*' && key !== (isSign(key) ? event.key : event.code)) continue;
        if ((event.repeat && !repeats) || (moments && !moments.includes(moment)) || does(event) === false) continue;
        event.preventDefault();
        return true;
      }
      return false;
    },
  };
}
