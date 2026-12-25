/**
 * What of a world stands at a moment of its story. A moment is a book and a chapter of it; the free world has none, and holds the whole
 * story at once.
 *
 * ```js
 * const inn = { from: { book: 1, chapter: 4 }, until: { book: 2, chapter: 9 } };
 * standsAt(inn, { book: 1, chapter: 7 }); // true
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need places that stand only at some chapters of a story
 * @module
 */

/**
 * Whether the story has come as far as a chapter.
 * @param {{ book: number, chapter: number }} moment How far it has come.
 * @param {{ book?: number, chapter?: number }} point The first book unless it names one, and its beginning unless it names a chapter.
 * @returns {boolean}
 */
export function hasReached(moment, point) {
  const book = point.book || 1;
  return book < moment.book || (book === moment.book && (point.chapter ?? 0) <= moment.chapter);
}

const names = (list, id) => list === id || (Array.isArray(list) && list.includes(id));

/**
 * Whether a thing stands.
 *
 * In the free world each landmark is whole at its own place, whatever its chapters. Only where two states of one spot exclude each other (a
 * sea dry or flooded, a wall whole or breached) must one give way, and it is marked `yields`: the later state, which its own scenes show, or
 * whatever a listed place is built over.
 *
 * A scene has the moment of its chapter: anything without a `from` has always stood; otherwise the moment must reach `from`, stay before
 * `until` (if set), and not be playing its `notWhile` scene (or one of them, given a list). Its `alsoWhile` scene (or one of a list) finds it
 * standing whatever its chapters say: what a scene's own moment ends, standing until it does.
 *
 * @param {{ from?: object, until?: object, yields?: boolean, notWhile?: string | string[], alsoWhile?: string | string[] }} [thing] A place, a
 *   camp or a clearing, with those marks.
 * @param {{ book: number, chapter: number } | null} [moment] Null in the free world.
 * @param {string | null} [playing] The id of the scene being played.
 * @returns {boolean}
 */
export function standsAt(thing, moment = null, playing = null) {
  if (!thing) return false;
  if (!moment) return !thing.yields;
  if (thing.alsoWhile && playing && names(thing.alsoWhile, playing)) return true;
  if (thing.from && !hasReached(moment, thing.from)) return false;
  if (thing.until && hasReached(moment, thing.until)) return false;
  return !(thing.notWhile && playing && names(thing.notWhile, playing));
}
