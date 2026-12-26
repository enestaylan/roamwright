/**
 * An oak-like broadleaf about eight metres tall, near and far, and its arrays for a worker to hand over. Worker-safe.
 *
 * ```js
 * const { broadleaf } = createBroadleaf(),
 *   { near, far } = broadleaf(1); // one of its forms, as parts
 * partsGeometry(near);
 * ```
 *
 * @level whole
 * @need an oak for woods and meadows, near and far
 * @module
 */

import { partsArrays } from './foliage.js';
import { growTree } from './tree-grow.js';
import { OAK, OAK_FORMS } from './tree-species.js';

/**
 * The broadleaf of woods and meadows, grown (tree-grow.js) as an open-grown oak.
 * @returns {{broadleaf: Function, broadleafArrays: Function}} `broadleaf(variant = 0)`: `{ near, far }` parts for
 *   `partsGeometry`, its foot at the origin; `broadleafArrays(variant = 0)`: the near tree as transferable arrays
 *   (`partsArrays`). Each variant grows from its own seed in one of the species' forms.
 */
export function createBroadleaf() {
  function broadleaf(variant = 0) {
    const { near, far } = growTree({ ...OAK, ...OAK_FORMS[variant % OAK_FORMS.length] }, 4242 + variant * 1013);
    return { near, far };
  }
  const broadleafArrays = (variant = 0) => partsArrays(broadleaf(variant).near);
  return { broadleaf, broadleafArrays };
}
