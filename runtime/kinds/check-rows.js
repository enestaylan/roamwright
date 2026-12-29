/**
 * Tells the author of a world what is wrong with a row of data: which call, which row, what stands there and what is allowed, in one
 * line, at the moment the data is given and not when something later draws nothing.
 *
 * ```js
 * checkRows('createWorldMap', 'places', [{ name: 'Mill', x: 4, z: 9 }], { name: 'text', x: 'number', z: 'number' });
 * // a row without z: createWorldMap: places[0] ("Mill") has no number z (it is undefined)
 * ```
 * ```js
 * checkRows('createMills', 'mills', [{ x: 4, z: 2 }], { x: 'number', z: 'number' });
 * ```
 *
 * @level matter
 * @need rows of data checked as they are given, so that a slip is named with its row
 * @module
 */
import { tellUnknown } from './check-options.js';

const IS = {
  text: value => typeof value === 'string' && value !== '',
  texts: value => Array.isArray(value) && value.every(IS.text),
  number: value => Number.isFinite(value),
  numbers: value => Array.isArray(value) && value.length > 0 && value.every(Number.isFinite),
  boolean: value => typeof value === 'boolean',
  any: () => true,
  function: value => typeof value === 'function',
  object: value => value !== null && typeof value === 'object' && !Array.isArray(value),
  rows: value => Array.isArray(value) && value.length > 0 && value.every(Array.isArray),
  points: value =>
    Array.isArray(value) && value.length > 0 && value.every(point => Number.isFinite(point?.[0]) && Number.isFinite(point[1])),
  line: value => IS.points(value) && value.length > 1,
  works: value => value === null || [value].flat().every(IS.function),
};

const NAMED = {
  points: 'points, [[x, z], ...]',
  line: 'line of two points or more, [[x, z], ...]',
  works: 'works: a function, a list of them or null',
}; // where a kind's word alone says too little
const nameOf = (call, name, row, i) => `${call}: ${name}[${i}]${IS.text(row?.name) ? ` ("${row.name}")` : ''}`;
const told = value =>
  typeof value === 'string'
    ? `"${value}"`
    : typeof value === 'function'
      ? 'a function'
      : Array.isArray(value)
        ? JSON.stringify(value)
        : String(value);

/**
 * Checks each row, and throws at the first that is wrong.
 *
 * @param {string} call The function the data was given to.
 * @param {string} name The option's name.
 * @param {ReadonlyArray<object>} rows
 * @param {Record<string, 'text' | 'texts' | 'number' | 'numbers' | 'boolean' | 'any' | 'function' | 'object' | 'rows' | 'points' | 'line' | 'works' | ReadonlyArray<string>>} fields What each field must hold: a kind of value
 *   (`texts`: a list of nonempty strings; `numbers`: a list of numbers; `any`: whatever its reader makes of it; `rows`: a list of lists; `line`: two points or more, `[[x, z], ...]`; `works`: what a machine does, a function, a list of them or null), or one of the words of a list. A name that ends in `?` may be left out.
 * @returns {ReadonlyArray<object>} The rows, all right.
 * @throws {TypeError} In one line: the row, the field, what it holds and what it may hold.
 */
export function checkRows(call, name, rows, fields) {
  if (!Array.isArray(rows)) throw new TypeError(`${call}: ${name} is a list of rows (it is ${told(rows)})`);
  rows.forEach((row, i) => {
    const at = nameOf(call, name, row, i);
    if (row === null || typeof row !== 'object') throw new TypeError(`${at} is no row of data (it is ${told(row)})`);
    for (const [key, wanted] of Object.entries(fields)) {
      const field = key.replace('?', ''),
        value = row[field];
      if (value === undefined && field !== key) continue;
      if (typeof wanted === 'string' ? IS[wanted](value) : wanted.includes(value)) continue;
      throw new TypeError(
        typeof wanted === 'string'
          ? `${at} has no ${wanted === field ? (NAMED[field] ?? field) : `${wanted} ${field}`} (it is ${told(value)})`
          : `${at} has the ${field} ${told(value)}, which is not one of: ${wanted.join(', ')}`,
      );
    }
  });
  return rows;
}

/**
 * Checks rows that hold these fields and no others, so that a slip in a field's name is told and not passed over.
 *
 * @param {string} call The function the data was given to.
 * @param {string} name The option's name.
 * @param {ReadonlyArray<object>} rows
 * @param {Parameters<typeof checkRows>[3]} fields As {@link checkRows} takes them.
 * @returns {ReadonlyArray<object>} The rows, all right.
 * @throws {TypeError} In one line: as {@link checkRows}, or the row and the field that is not there, with all there are.
 */
export function checkWholeRows(call, name, rows, fields) {
  const allowed = Object.keys(fields).map(field => field.replace('?', ''));
  if (Array.isArray(rows))
    rows.forEach((row, i) => {
      const unknown = Object.keys(IS.object(row) ? row : {}).find(field => !allowed.includes(field));
      if (unknown !== undefined) throw new TypeError(`${nameOf(call, name, row, i)}: ${tellUnknown('field', unknown, allowed)}`);
    });
  return checkRows(call, name, rows, fields);
}
