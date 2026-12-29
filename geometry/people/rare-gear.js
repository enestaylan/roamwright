/**
 * What only a few of a world's people wear or paint on themselves, fetched with the first of them who is to be built: a crown, a harness, a clan's tattoos. Nobody
 * else's page or worker waits for it.
 *
 * ```js
 * // gear-of-mine.js, which every page and worker may load at once
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { createRareGear } from 'roamwright/geometry/people/rare-gear.js';
 *
 * export const gear = createRareGear({ words: ['tattoo', 'crown'], load: () => import('../../motion/solids/crowns.js') });
 * export const { buildBody } = createFigureBuilder({ paints: gear.paints, worn: gear.worn, finish: gear.finish });
 *
 * // crowns.js, which only the crowned wait for
 * gear.tell({ worn: { crown: (figure, words) => crown(figure.body, words) }, paints: { clan: { colour: [0, 0, 0.2], at: () => 1 } } });
 * ```
 *
 * A worker's jobs take `gear.ahead` among their `fetches` (crowd-jobs.js); who builds a body on the page awaits it first.
 *
 * @level part
 * @need gear or tattoos that few of my people have, not in the first load
 * @module
 */
import { looksOf } from './crowd-either.js';

/**
 * @typedef {object} RareGear
 * @property {(look: object) => Promise<unknown> | null} ahead Fetches it for a look that has any of the words; null where a body can be built at once.
 * @property {(rows: { worn?: Record<string, (figure: object, told: any) => void>, finish?: Record<string, (parts: object, told: any) => void>, paints?: Record<string, object> }) => void} tell
 *   Takes what was fetched: by the word of a look, what is built on the figure and what is done to its finished arrays, each told what the look says by that word, and
 *   what is drawn on a skin.
 * @property {Record<string, object>} paints For `createFigureBuilder`, as `worn` and `finish` are.
 * @property {(figure: object) => void} worn
 * @property {(parts: object, look: object) => void} finish
 */

/**
 * Makes the hold on it.
 *
 * @param {object} options
 * @param {string[]} options.words The words of a look that ask for it, in the order their things are built.
 * @param {() => Promise<unknown>} options.load Fetches the module that calls `tell`. After a failure the next who asks fetches again.
 * @returns {RareGear}
 */
export function createRareGear({ words, load }) {
  const paints = {};
  let told = null,
    coming = null;
  const asked = look => words.filter(word => look[word]);
  function rows(kind, look) {
    const wanted = asked(look);
    if (wanted.length && !told) throw new Error(`A look has "${wanted[0]}", and its gear is not fetched: ahead(look) comes first`);
    return wanted.filter(word => told[kind]?.[word]).map(word => [told[kind][word], look[word]]);
  }
  return {
    paints,
    ahead: look =>
      told || !looksOf(look).some(one => asked(one.look).length)
        ? null
        : (coming ??= Promise.resolve(load()).finally(() => (coming = null))),
    tell(gear) {
      told = gear;
      Object.assign(paints, gear.paints);
    },
    worn(figure) {
      for (const [build, said] of rows('worn', figure.L)) build(figure, said);
    },
    finish(parts, look) {
      for (const [change, said] of rows('finish', look)) change(parts, said);
    },
  };
}
