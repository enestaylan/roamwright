/**
 * The fire of the engine's own standing brazier (`brazier`, geometry/props/street-kinds.js): where its coals lie over its feet, so that whoever
 * sets one down in a street, on a wall or in a hall gets a fire that sits in its bowl. `fireOnCoals` (runtime/towns/effect-sites.js) is the same for any bed.
 *
 * @level part
 * @need the fire and the light of a brazier that stands in the open
 * @module
 */
import { fireOnCoals } from '../../runtime/towns/effect-sites.js';

/** The top of a brazier's coals over its feet and how wide they lie, metres: the measures of its recipe (street-kinds.js). */
export const BRAZIER_COALS = { top: 1.04, wide: 0.62 };

/**
 * The site of a brazier's fire, several tongues seated on its coals.
 *
 * @example
 * import { brazierFire } from 'roamwright/geometry/props/brazier-fire.js';
 * const site = brazierFire({ x: 10, y: 2, z: 5 });
 * @param {object} stand
 * @param {number} stand.x Where its feet stand, metres.
 * @param {number} stand.y
 * @param {number} stand.z
 * @returns {object} The site, for the world's list; anything else told goes on it too (`space`, `pool`, `wood`).
 */
export const brazierFire = ({ x, y, z, ...more }) => fireOnCoals({ x, y: y + BRAZIER_COALS.top, z, wide: BRAZIER_COALS.wide, ...more });
