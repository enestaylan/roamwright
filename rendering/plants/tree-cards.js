/**
 * The rows of a land's trees in the atlas of pictures that stand in for them far off (`batches/tree-impostor-atlas.js`): which row each
 * kind's first model has, and the atlas itself, baked once for the same kinds however many lands or towns ask for it.
 *
 * ```js
 * import { cardRows, createTreeCards } from 'roamwright/rendering/plants/tree-cards.js';
 *
 * const trees = { palm: [{ impostor: {} }, { impostor: {} }], cedar: [{ impostor: {} }] },
 *   cardsOf = createTreeCards({ bake: async models => ({ rows: models.length }) });
 * cardRows(trees, ['palm', 'cedar']); // { palm: 0, cedar: 2 }
 * cardsOf(trees, ['palm', 'cedar']) === cardsOf(trees, ['palm', 'cedar']); // true: one atlas
 * ```
 *
 * @level part
 * @need far trees drawn as pictures of themselves, one atlas for all who plant the same kinds
 * @module
 */
import { onCardOnly } from '../gpu/textures.js';

/**
 * Numbers the rows: a row to each model, kind after kind.
 *
 * @param {Object<string, object[]>} trees The models of each kind.
 * @param {string[]} kinds The kinds in the atlas, in its order.
 * @returns {Object<string, number>} The row of each kind's first model.
 */
export function cardRows(trees, kinds) {
  const rows = {};
  let row = 0;
  for (const kind of kinds) {
    rows[kind] = row;
    row += trees[kind].length;
  }
  return rows;
}

/**
 * Makes the keeper of the atlases.
 *
 * @param {object} options
 * @param {(models: object[]) => Promise<{ texture?: import('three').Texture }>} options.bake Bakes an atlas, a row to a model
 *   (`treeImpostorAtlasBakedBy`). Its picture is let go from the page's memory once the card has it.
 * @returns {(trees: Object<string, { impostor: object }[]>, kinds: string[], extra?: { models: { impostor: object }[] }[]) => Promise<object>}
 *   Gives the atlas of these kinds, made at the first asking. One with a land's `extra` forms after them (`addTreeForms`) is that land's
 *   own, and made anew for whoever asks.
 */
export function createTreeCards({ bake }) {
  const kept = new Map(),
    make = async models => {
      const atlas = await bake(models);
      if (atlas?.texture) onCardOnly(atlas.texture);
      return atlas;
    };
  return (trees, kinds, extra = []) => {
    const models = [...kinds.flatMap(kind => trees[kind]), ...extra.flatMap(form => form.models)].map(({ impostor }) => impostor);
    if (extra.length) return make(models);
    const key = kinds.join();
    if (!kept.has(key)) kept.set(key, make(models));
    return kept.get(key);
  };
}
