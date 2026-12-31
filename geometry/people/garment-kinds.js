/**
 * The garments there are, by the name a look's `wears` or a part's `cut` calls them: the engine's own, and those a world told of
 * (`defineKind('garment', name, row)`). A garment is most often one of the engine's with other numbers.
 *
 * ```js
 * defineKind('garment', 'surcoat', { ...GARMENTS.tunic, title: 'Surcoat', usual: { hem: 0.36, sleeve: 0, cuffs: false } });
 * defineKind('garb', 'squire', look => [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'surcoat', colour: look.c1 }]); // and who wears it
 * const { usual } = garmentOf('surcoat'); // what it is like, by its name
 * ```
 *
 * @level part
 * @need a garment of my own, told once and worn by anybody
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { layBaldric, layBelt, laySash } from './belts.js';
import { PATTERNS } from './wardrobe.js';

/**
 * A garment's row. What is cut out of cloth has a `cut` with its `usual` numbers (wardrobe.js); what is laid round or hung on somebody a `lay`.
 *
 * @typedef {object} GarmentKind
 * @property {string} [title] What the search calls it.
 * @property {Function} [cut] From its numbers, the pattern (garment-sew.js, Cut) or a list of them, the undermost first.
 * @property {object} [usual] The numbers it has where a look says none.
 * @property {string} [cloth] What it is usually made of (garment-tags.js, KIND).
 * @property {'limbs' | 'gown' | 'cloak'} [goes] How it goes with the body.
 * @property {(on: object) => void} [lay] Adds what is laid over all that is worn so far; `overAll` when everything is on.
 * @property {boolean} [overAll]
 * @property {string[]} [closes] The garments under it that it closes to the neck, unless they say how far they are open: a tie its shirt.
 * @property {(on: object) => void} [trims] Adds its collar, its laces, its pockets.
 * @property {boolean} [hands] It covers the hands,
 * @property {boolean} [legged] the legs,
 * @property {boolean} [booted] or the feet, on a sole of its own,
 * @property {boolean} [shod] or so closely that nothing of the foot is drawn.
 * @property {boolean} [clasped] It is held by a clasp at the neck.
 */

/** The engine's own garments, by name. */
export const GARMENTS = Object.freeze({
  ...PATTERNS,
  belt: { title: 'Belt', lay: layBelt },
  sash: { title: 'Sash', lay: laySash },
  baldric: { title: 'Baldric', lay: layBaldric },
  gloves: { title: 'Gloves', hands: true },
});

// What each row's cloth is kept by. A garment is hung once and kept, on the page, in its workers and in what is made ahead, so two rows of one
// name, a world's in place of the engine's or those of two worlds, keep theirs apart.
const cloths = new WeakMap(),
  told = new Map();
function nameCloth(name, row) {
  const before = told.get(name) ?? 0;
  told.set(name, before + 1);
  cloths.set(row, before ? `${name}'${before}` : name);
}
for (const [name, row] of Object.entries(GARMENTS)) nameCloth(name, row);

/**
 * A garment by its name; one that nobody told of is refused, and the nearest that is known is named.
 *
 * @param {string} name What it is called by.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {GarmentKind} Its row.
 */
export const garmentOf = (name, list) => kindOf('garment', name, { builtIn: GARMENTS, list });

/**
 * What the cloth of a garment is kept by, once it is hung.
 *
 * @param {string} name What it is called by.
 * @param {GarmentKind} row Its row, the same object each time.
 * @returns {string} The name, or one of its own where another row had that first.
 */
export function clothOf(name, row) {
  if (!cloths.has(row)) nameCloth(name, row);
  return cloths.get(row);
}
