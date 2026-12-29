/**
 * The bodies creatures are made on, by family, each loaded when one of it is first asked for: a page that shows a horse loads no fish.
 *
 * ```js
 * const { family, breed } = await creatureOf('horse');
 * ```
 *
 * @level whole
 * @need any beast by its name, only its own family's code loaded
 * @module
 */
import { kitOf } from './animal-options.js';
import { breedKind } from './breeds.js';
import { familyFor } from './creature-names.js';

const BODIES = {
  canine: () => import('./family-canine.js'),
  hoofed: () => import('./family-hoofed.js'),
  bird: () => import('./family-bird.js'),
  fish: () => import('./family-fish.js'),
  insect: () => import('./family-insect.js'),
  limbed: () => import('./creature-kinds.js'),
  saurian: () => import('./family-saurian.js'),
};

/**
 * One creature as its family's body takes it, once that body is loaded.
 *
 * @param {string} kind Its name.
 * @param {object} [told] What this one is told, as `createCreature` (rendering/animals/creature-figure.js) takes it.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own kinds.
 * @returns {Promise<{ family: string, breed: object, skins: () => Generator<undefined, [object, object] | null> }>} `family`, as `familyOf` names it; `breed`, what it comes to
 *   (`breedKind` of breeds.js, or for one of parts `partsOf` of creature-kinds.js); `skins`, the work of making its far and its near skin.
 */
export async function creatureOf(kind, told, kinds) {
  const options = kitOf(kinds),
    family = familyFor(kind, options),
    { BREEDS, partsOf, breedSkins } = await BODIES[family](),
    breed = partsOf ? partsOf(kind, told, options) : breedKind(kind, told, options, BREEDS);
  return { family, breed, skins: () => breedSkins(breed) };
}

/**
 * The work of making the far and the near skin of a creature (runtime/frames/in-steps.js), for a pool's worker: `atOnce(await creatureSkins('wolf'))`.
 *
 * @param {string} kind Its name.
 * @param {object} [told] What this one is told, as `createCreature` (rendering/animals/creature-figure.js) takes it.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own kinds.
 * @returns {Promise<Generator<undefined, [object, object] | null>>} The work, once its family's body is loaded. It gives [far, near], what `createCreature` takes as `prepared`;
 *   null for a small fish or an insect, which has no bones.
 */
export const creatureSkins = async (kind, told, kinds) => (await creatureOf(kind, told, kinds)).skins();
