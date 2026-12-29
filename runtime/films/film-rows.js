/**
 * What a film told as data must hold, checked as it is given: who is in it, what each does and when, in one line that names the film, the
 * step and what is allowed there.
 *
 * ```js
 * checkFilm('createFilmStage', { name: 'Bread', cast: { ann: { p: [0, 0] } }, steps: [[1, 'act', 'bob', 'wave']] }, { verbs: ['act'] });
 * // TypeError: createFilmStage: the film "Bread", step 0 ([1,"act","bob","wave"]): "bob" is not one of its cast: ann
 * ```
 * ```js
 * const film = { name: 'dawn', cast: { ann: {} }, lines: [[1, 4, 'Good morning.']] };
 * const seconds = filmLength(film);
 * const line = lineAt(film.lines, 2);
 * ```
 *
 * @level matter
 * @need to be told what is wrong in a film I wrote as data
 * @module
 */
import { tellUnknown } from '../kinds/check-options.js';
import { PROP_STEP_NAMES, STEP_NAMES } from './scene-step-names.js';

const AFTER = 3; // seconds a film goes on after the last that is told of it

/**
 * How long a film is: its own `length`, or a little more than the last thing told of it.
 * @param {{ length?: number, camera?: any[][], lines?: any[][], steps?: any[][] }} film
 * @returns {number} Seconds.
 */
export function filmLength({ length, camera = [], lines = [], steps = [] }) {
  if (length) return length;
  const said = Math.max(0, ...lines.map(([, to]) => to)),
    done = Math.max(0, ...steps.map(([at]) => at));
  return Math.max(camera.at(-1)?.[0] ?? 0, said + 0.5, done + AFTER);
}

/**
 * The line that is read at a second of a film.
 * @param {ReadonlyArray<[number, number, string]>} [lines] From which second, to which, and what.
 * @param {number} at Seconds into it.
 * @returns {string} Empty for none.
 */
export function lineAt(lines, at) {
  if (lines) for (const row of lines) if (at >= row[0] && at < row[1]) return row[2];
  return '';
}

/**
 * The things a film's steps name (`[4, 'prop', 'loaf', 'hand', 'ann']`), each once.
 * @param {{ steps?: any[][] }} film
 * @returns {string[]}
 */
export const filmThings = ({ steps = [] }) => [...new Set(steps.filter(([, verb]) => verb === 'prop').map(([, , thing]) => thing))];

/**
 * @param {string} call The function the film was given to.
 * @param {{ name: string, cast?: Record<string, object>, steps?: any[][] }} film
 * @param {object} known
 * @param {string[]} known.verbs What can be done (`createScenePerformer` names it).
 * @param {string[]} [known.propVerbs] And with a thing.
 * @param {Record<string, string[]>} [known.names] All there are of a kind of name a step may hold (`scene-step-names.js`: `act`, `strike`, `fallStart` ...); what is not here is
 *   not looked at.
 * @returns {object} The film, all right.
 * @throws {TypeError} In one line, for somebody without a place, a step out of its time, a verb that is not there, or somebody who is not in it.
 */
export function checkFilm(call, film, { verbs, propVerbs = Object.keys(PROP_STEP_NAMES), names: all = {} }) {
  const { name, cast = {}, steps = [] } = film,
    ids = Object.keys(cast),
    wrong = (at, why) => new TypeError(`${call}: the film "${name}", ${at}: ${why}`);
  for (const id of ids)
    if (!Array.isArray(cast[id].p) || !cast[id].p.slice(0, 2).every(Number.isFinite) || cast[id].p.length !== 2)
      throw wrong(
        `"${id}" of its cast`,
        `has no place, p: [metres east, metres south] of the film's own (it is ${JSON.stringify(cast[id].p)})`,
      );
  steps.forEach((step, i) => {
    const at = `step ${i} (${JSON.stringify(step)})`,
      [second, verb, ...words] = step;
    if (!Number.isFinite(second)) throw wrong(at, 'begins with the second it comes at');
    if (i && second < steps[i - 1][0]) throw wrong(at, `comes before the one above it, at ${steps[i - 1][0]}`);
    if (!verbs.includes(verb)) throw wrong(at, `there is no "${verb}", only: ${verbs.join(', ')}`);
    if (verb === 'prop' && typeof words[1] !== 'number' && !propVerbs.includes(words[1]))
      throw wrong(at, `a thing cannot "${words[1]}", only: ${propVerbs.join(', ')}`);
    const own = PROP_STEP_NAMES[words[1]] ?? [],
      names = verb !== 'prop' ? (STEP_NAMES[verb] ?? []) : Array.isArray(own) ? [null, null, ...own] : []; // a `rest` is told apart where it is read
    names.forEach((of, k) => {
      if (of === 'cast' && words[k] !== undefined && words[k] !== null && !ids.includes(words[k]))
        throw wrong(at, `"${words[k]}" is not one of its cast: ${ids.join(', ') || 'there is nobody in it'}`);
      const allowed = typeof of === 'string' && Object.hasOwn(all, of) ? all[of] : null;
      if (allowed && typeof words[k] === 'string' && !allowed.includes(words[k])) throw wrong(at, tellUnknown(of, words[k], allowed));
    });
  });
  return film;
}
