/**
 * What each point of a figure's clothes is made of, as one number its material reads.
 *
 * ```js
 * const cloak = garmentTag(KIND.wool); // the number every point of the cloak carries
 * ```
 *
 * @level matter
 * @need wool, leather or mail told apart on one figure's clothes
 * @module
 */

/** A negative tag selects a garment's kind and, by how far it lies between `PLAIN` and `CREASED`, smooth or gathered cloth. */
const PLAIN = 0.1,
  CREASED = 0.9,
  HANGS = 0.5; // how creased cloth is that hangs in folds, uncrumpled

/**
 * Maps an ordered list of garment kind names to integer tag indices starting at zero.
 *
 * @param {string[]} names The names; their order is what the materials go by.
 * @returns {Readonly<Record<string, number>>} The numbers by name.
 */
function defineGarmentKinds(names) {
  const kinds = {};
  for (let i = 0; i < names.length; i++) kinds[names[i]] = i;
  return kinds;
}

/** The kinds of cloth, armour and metal the kit knows, by name; `polished` is silver, gold or steel that mirrors what is round it. */
const KIND = defineGarmentKinds([
  'wool',
  'linen',
  'silk',
  'leather',
  'mail',
  'plate',
  'denim',
  'knit',
  'iron',
  'fur',
  'boiled',
  'polished',
]);
/** Optional integer attributes store this many steps per unit. */
const TAG_STEPS = 16;
/**
 * The tag of a garment of a kind, creased by so much (0 to 1).
 *
 * @param {number} crease How creased it is.
 */
const garmentTag = (crease, kind = KIND.wool) => -(kind + PLAIN + (CREASED - PLAIN) * Math.min(1, Math.max(0, crease)));

export { CREASED, HANGS, KIND, PLAIN, TAG_STEPS, defineGarmentKinds, garmentTag };
