/**
 * The two lines at the edge of the view that tell the quality: the level that is drawn, and which of the two is on, Automatic or a level chosen by
 * hand.
 *
 * ```js
 * const { at } = layWorldEdges({ doc: document, mount: document.body, buttons: [] }), // or the ids of your own page
 *   quality = { chosenQuality: () => null, recommendedQuality: () => 'high', suggestedQuality: () => 'medium' }; // `createQualityFit` has them
 * const write = createQualityLines({ at, quality });
 * write('medium'); // Quality: Medium / Automatic
 * ```
 *
 * @level page
 * @need to show the level of quality that is drawn, and whether it follows the device
 * @module
 */

/** What the lines under the small map say, each to be replaced by a world's own. */
export const QUALITY_LINES = Object.freeze({
  now: 'Quality: ',
  own: 'Suggested: ',
  automatic: 'Automatic',
  levels: Object.freeze({ low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' }),
});

/**
 * Makes the two lines under the small map: the level that is drawn, and whether it follows the device or, for a level chosen by hand, which one is
 * suggested.
 *
 * @param {object} options
 * @param {(id: string) => HTMLElement} options.at Finds the elements `quality`, `q-now` and `q-own` of `hudHtml`.
 * @param {{ chosenQuality: () => string | null, recommendedQuality: () => string, suggestedQuality: () => string }} options.quality As `createQualityFit` gives them.
 * @param {Partial<typeof QUALITY_LINES>} [options.words={}]
 * @returns {(level: string) => void} Writes them for the level that is drawn: Low, Medium, High or Ultra by its name.
 */
export function createQualityLines({ at, quality, words = {} }) {
  const say = { ...QUALITY_LINES, ...words };
  return function write(level) {
    const chosen = quality.chosenQuality(),
      own = quality.recommendedQuality();
    at('q-now').textContent = say.now + say.levels[level];
    at('q-own').textContent = chosen ? say.own + say.levels[own] : say.automatic;
    at('quality').classList.toggle('other', level !== (chosen ? own : quality.suggestedQuality()));
  };
}
