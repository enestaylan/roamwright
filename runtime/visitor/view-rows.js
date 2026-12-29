/**
 * The eye and target of a view are triples in metres. Map approaches and named views use the same coordinates and optional settings.
 *
 * ```js
 * checkViews('myWorld', [{ name: 'gate', eye: [0, 2, 8], look: [0, 2, 0] }]);
 * ```
 * @level matter
 * @need to check a camera position and target before opening a world
 * @module
 */
import { checkWholeRows } from '../kinds/check-rows.js';

/** What a view's row holds: where the eye is and what it looks at as `[x, up, z]`, metres, `up` over the ground there, or over the view's own `level`. */
export const VIEW_FIELDS = Object.freeze({
  name: 'text', // in the address
  eye: 'numbers',
  look: 'numbers',
  'level?': 'number',
  'hour?': 'number',
  'rain?': 'number',
  'fov?': 'number',
  'drift?': 'number',
  'fly?': 'boolean',
  'begins?': 'boolean',
  'free?': 'object',
});

/**
 * Checks the rows of views.
 *
 * @param {string} call The function they were given to.
 * @param {object[]} views
 * @returns {object[]} The views, all right.
 * @throws {TypeError} In one line, for the first that is wrong.
 */
export function checkViews(call, views) {
  checkWholeRows(call, 'views', views, VIEW_FIELDS);
  if (!views.length) throw new TypeError(`${call}: views has no view`);
  views.forEach(({ name, ...view }, i) => {
    for (const field of ['eye', 'look'])
      if (view[field].length !== 3)
        throw new TypeError(`${call}: views[${i}] ("${name}"): ${field} is [x, up, z] in metres (it is ${JSON.stringify(view[field])})`);
  });
  return views;
}
