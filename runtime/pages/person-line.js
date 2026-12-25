/**
 * The line under a person's name, the same in the world and in its reading pages: their people, where they tell something of them, and what
 * they do.
 *
 * ```js
 * const line = personLine({ plain: 'Human' });
 * line({ race: 'Human, islander', role: 'Fisher' }); // 'Islander · Fisher'
 * line({ race: 'Human', role: 'Miller' }); // 'Miller'
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need the line under a person's name
 * @module
 */

/**
 * @param {{ plain?: string }} [options] The people so common that it is left out: 'Human', and of 'Human, islander' only the rest is said.
 * @returns {(person: { race?: string, role?: string }, detail?: string) => string} `detail`: what follows the people: the role, or a faction
 *   in its place.
 */
export function personLine({ plain = '' } = {}) {
  const lead = `${plain}, `;
  function peopleOf(race) {
    if (!plain || !race.startsWith(plain)) return race;
    if (race === plain) return '';
    if (!race.startsWith(lead)) return race;
    const which = race.slice(lead.length);
    return which.charAt(0).toUpperCase() + which.slice(1);
  }
  return ({ race, role }, detail = role) => [peopleOf(race || ''), detail].filter(Boolean).join(' · ');
}
