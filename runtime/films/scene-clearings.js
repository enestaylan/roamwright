/**
 * What a film needs kept clear where it plays: the spots its people stand on, walk to and are struck at, and its camera's ways. A town that
 * is planned round its story asks for these before it sets a house or a tree down.
 *
 * ```js
 * import { sceneClearing } from 'roamwright/runtime/films/scene-clearings.js';
 *
 * const { spots } = sceneClearing({ cast: { smith: { p: [2, 1] } }, steps: [[3, 'move', 'smith', 5, 1, 2]], cam: [] });
 * spots; // [[2, 1, 0], [5, 1, 0]]
 * ```
 * @level place
 * @need a town that keeps room for the films played in it
 * @module
 */

const isNumber = value => typeof value === 'number';

/**
 * @param {{ cast: Record<string, { p?: number[], y?: number | string | boolean }>, steps?: any[][], cam?: number[][] }} film
 * @param {object} [options]
 * @param {number} [options.up=40] Metres up at which one stands who is said to be up without how far (a roof, a named height).
 * @returns {{ spots: Array<[number, number, number]>, cam: number[][] }} `spots` as `[east, south, up]` from the film's place, metres.
 */
export function sceneClearing(film, { up = 40 } = {}) {
  const spots = [];
  for (const id in film.cast) {
    const { p, y } = film.cast[id];
    if (p) spots.push([p[0], p[1], isNumber(y) ? y : y ? up : 0]);
  }
  for (const [, verb, , x, z] of film.steps ?? []) {
    if ((verb === 'move' || verb === 'place') && isNumber(x) && isNumber(z)) spots.push([x, z, 0]);
    else if (verb === 'burst' && Array.isArray(x)) spots.push([x[0], x[2], 0]);
  }
  return { spots, cam: film.cam ?? [] };
}

/**
 * The homes that stand at a named place of one space, of people who may have several: each with its offset, and its height where it is not the ground.
 * @param {object | object[] | undefined} home One home or a row of them: `at` (a place's name; one that moves is no name), `in` (its space), `d`, `y`.
 * @param {string} space The space asked about; a home without `in` is there too.
 * @returns {Array<{ at: string, d?: number[], y?: number | string }>}
 */
export const anchoredHomes = (home, space) =>
  [home ?? []]
    .flat()
    .flatMap(({ in: within, at, d, y }) =>
      typeof at === 'string' && (!within || within === space) ? [y === undefined ? { at, d } : { at, d, y }] : [],
    );
