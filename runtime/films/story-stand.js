/**
 * What of a place comes and goes with its story. The moment a place shows is that of the film being played there, and none in the free world,
 * which holds the whole story at once (`story-time.js`); what has an era is shown, lit, walked on and in the way only while it stands.
 *
 * ```js
 * const heard = { begin: [], end: [] },
 *   films = { onBegin: act => heard.begin.push(act), onEnd: act => heard.end.push(act) },
 *   bridge = { visible: true };
 * keepToStory({ era: { until: { book: 1, chapter: 9 } }, films, group: bridge }); // it burns in the ninth chapter
 * heard.begin.forEach(act => act({ id: 'the-ford', book: 1, chapter: 12 }));
 * console.log(bridge.visible); // false
 * heard.end.forEach(act => act({ id: 'the-ford' }));
 * console.log(bridge.visible); // true
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a house, a camp or a bridge that stands only at some chapters of a story, with its fires, floors, walls and people
 * @module
 */
import { standsAt } from './story-time.js';

/** The half-width, or the radius, of a wall or a round that is out of its time: nothing is held back by it. */
export const NOT_IN_THE_WAY = -1e6;

/**
 * @typedef {{ id: string, book?: number, chapter?: number }} StoryFilm A film, with the chapter it is of; the first book and its beginning unless said.
 * @typedef {{ onBegin: (act: (film: StoryFilm, isAgain?: boolean) => void) => void, onEnd: (act: (film: StoryFilm, isAgain?: boolean) => void) => void }} FilmsOfPlace
 *   How one is told of the films that begin and end at a place; `isAgain` where one is only gone back over, and stays in its chapter.
 * @typedef {{ moment: { book: number, chapter: number } | null, playing: string | null }} StoryNow The moment a place shows, and the film it is of:
 *   both null in the free world.
 */

/**
 * Follows the moment a place shows.
 *
 * @param {FilmsOfPlace} films
 * @param {(now: StoryNow) => void} changed Called each time it is another.
 * @returns {StoryNow} The moment, kept up to date.
 */
export function followStory({ onBegin, onEnd }, changed) {
  const now = { moment: null, playing: null };
  function turn(moment, playing, isAgain) {
    if (isAgain) return; // nothing is torn down and raised again
    now.moment = moment;
    now.playing = playing;
    changed(now);
  }
  onBegin(({ id, book, chapter }, isAgain) => turn({ book: book || 1, chapter: chapter ?? 0 }, id, isAgain));
  onEnd((_, isAgain) => turn(null, null, isAgain));
  return now;
}

/**
 * Whether a thing stands at the moment that {@link followStory} follows.
 *
 * @param {object | undefined} era As `standsAt` reads it: `from`, `until`, `notWhile`, `alsoWhile` and `yields`.
 * @param {StoryNow} now
 * @returns {boolean}
 */
export const standsNow = (era, now) => standsAt(era, now.moment, now.playing);

/**
 * Keeps what was built at a place to its era.
 *
 * @param {object} options
 * @param {object} options.era As `standsAt` reads it.
 * @param {FilmsOfPlace} options.films
 * @param {{ visible: boolean }} options.group All that is seen of it, under one group.
 * @param {object[]} [options.fires=[]] Its fires and lights, as they were filed in `sites`.
 * @param {object[]} [options.sites=[]] The place's list of fires and lights (`runtime/towns/effect-sites.js`).
 * @param {{ y: number }[]} [options.decks=[]] Its floors. A floor is filed by its size when the ground is first asked for, so it keeps its size and is sunk.
 * @param {Array<{ r?: number, hx?: number }>} [options.solids=[]] What of it is in the way: rounds by their radius, boxes by their half-width.
 * @param {object[]} [options.crowds=[]] People of a film, drawn only while `group` is.
 * @param {{ range: number }[]} [options.residents=[]] People who belong to the place, and still make room for a film.
 */
export function keepToStory({ era, films, group, fires = [], sites = [], decks = [], solids = [], crowds = [], residents = [] }) {
  const sideOf = solid => (solid.r !== undefined ? 'r' : 'hx'),
    // each with the field that is taken from it out of its time, and what that is then
    held = [
      ...decks.map(deck => [deck, 'y', -Infinity]),
      ...solids.map(solid => [solid, sideOf(solid), NOT_IN_THE_WAY]),
      ...residents.map(crowd => [crowd, 'range', 0]),
    ].map(([thing, field, gone]) => ({ thing, field, gone, kept: thing[field] })),
    ours = new Set(fires);
  for (const crowd of crowds) crowd.shownWith = group;
  let isLit = true;
  function apply(now) {
    const stands = standsNow(era, now);
    group.visible = stands;
    for (const { thing, field, gone, kept } of held) thing[field] = stands ? kept : gone;
    if (stands === isLit) return;
    isLit = stands;
    if (stands) sites.push(...fires);
    else sites.splice(0, sites.length, ...sites.filter(site => !ours.has(site)));
  }
  apply(followStory(films, apply));
}
