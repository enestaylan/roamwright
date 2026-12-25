/**
 * Reptiles on two legs whose body is told whole, as numbers (saurian-builds.js), as kinds of creature.
 *
 * @level whole
 * @module
 */
import { partsOf as wholeOf } from './creature-kinds.js';
import { saurianSkins } from './saurian-body.js';

/**
 * What one of them comes to.
 *
 * @param {string} kind Its name.
 * @param {object} [told] What it is told: `{ hide: { back: 0x553311 } }`.
 * @param {import('./animal-options.js').AnimalKitOptions} [options] What the world tells the kit: here its `kinds`.
 * @returns {{ family: string, build: object, moves: object, high: number | undefined }} As `partsOf` of creature-kinds.js has it.
 */
export const partsOf = (kind, told, options) => ({ ...wholeOf(kind, told, options), family: 'saurian' });

/**
 * Its far and its near skin, in steps.
 *
 * @param {object} beast What `partsOf` gives.
 * @param {object} beast.build Its build.
 * @returns {Generator<undefined, [object, object]>} [far, near], as arrays for `geometryOf`.
 */
export const breedSkins = ({ build }) => saurianSkins(build, { dress: build.dress });
