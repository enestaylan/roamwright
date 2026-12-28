/**
 * The entries of a cast that share what they are: the people of one city, one company, one book. What they share is told once, and each has its own
 * name, part and look; and a list of them for a page of who is who, with what the cast already tells of each.
 *
 * ```js
 * import { castGroup, personOf } from 'roamwright/runtime/films/cast-rows.js';
 *
 * const villager = personOf({ race: 'Human', faction: 'village' }),
 *   cast = {
 *     ann: villager('Ann', 'The miller', 'She runs the mill by the ford.', { garb: 'tunic' }),
 *     bob: villager('Bob', 'A pedlar', 'He comes by in spring.', { garb: 'coat' }, { faction: 'road' }),
 *   };
 * castGroup({ title: 'The ford', cast, who: ['ann', ['bob', 'Bob, in his winter coat']] });
 * ```
 *
 * @level world
 * @need the people of one place in the cast, what they share told once, and a list of them for the page of who is who
 * @module
 */

/**
 * A maker of the entries of a people.
 *
 * @param {object} shared What each entry has unless told otherwise: a race, a faction, a book.
 * @returns {(name: string, role: string, desc: string, look: object, own?: object) => object} An entry: what somebody is called, what they are in a line,
 *   what is told of them, how they look, and what of the shared is different.
 */
export const personOf =
  shared =>
  (name, role, desc, look, own = {}) => ({ name, ...shared, ...own, role, desc, look });

/**
 * A group for a page of who is who. What is told besides the two below is handed on as it is.
 *
 * @param {object} told
 * @param {Record<string, { desc: string }>} told.cast The entries its people have.
 * @param {Array<string | [string, string]>} told.who Their ids; or `[id, what is shown]` where the page shows another name.
 * @returns {object} Whatever else was told of the group, its title and its note, and `who`: `[id, what is told of them, what is shown]` each.
 */
export const castGroup = ({ cast, who, ...shown }) => ({
  ...shown,
  who: who.map(entry => {
    const [id, ...name] = [entry].flat();
    return [id, cast[id].desc, ...name];
  }),
});
