/**
 * The two lights a title is read in: dark letters on a day's sky, and bright ones on an evening's or a night's. Each is the letters' colours,
 * the halo that keeps them clear of what is drawn behind them, and the soft light or dark laid round them on the picture.
 *
 * ```js
 * import { TITLE_LIGHTS } from 'roamwright/runtime/loading/title-lights.js';
 *
 * TITLE_LIGHTS.night.theme.text; // a bright letter
 * ```
 *
 * @module
 * @level page
 */
const CREAM = '0 0 10px rgba(252, 247, 236, 0.95), 0 0 2px rgba(252, 247, 236, 0.9)',
  DUSK = '0 0 12px rgba(10, 12, 28, 0.85), 0 0 2px rgba(10, 12, 28, 0.8)';

// A soft ground behind the words, wide and low as they stand, so that whatever is drawn there leaves them easy to read.
const veil = colour => ({
  ...{ x: 0.5, y: 0.52, radius: 0.36, flat: 0.62 },
  stops: [[0, 0.76], [0.5, 0.7], [0.72, 0.42], [1, 0]].map(([at, share]) => [at, `rgba(${colour}, ${share})`]), // prettier-ignore
});

// The same over a picture that the page shows as it is, thinner, for the picture has its own quiet places.
const softly = colour =>
  `radial-gradient(ellipse 58% 46% at 50% 50%, rgba(${colour}, 0.62), rgba(${colour}, 0.5) 45%, rgba(${colour}, 0.2) 75%, rgba(${colour}, 0) 100%)`;

/** Each light by its name: `theme` over the page's (`PAGE_THEME`), `look` as `title-style.js` names it, `backdrop` for `createTitleBackdrop`. */
export const TITLE_LIGHTS = Object.freeze({
  day: Object.freeze({
    theme: { text: '#1f2a2c', dim: '#3a4748', accent: '#1d6f62', line: 'rgba(31, 42, 44, 0.24)' },
    look: {
      '--tt-ground': '#ddd3c0',
      '--tt-halo': CREAM,
      '--tt-halo-close': '0 0 2px #fcf7ec, 0 0 5px #fcf7ec, 0 0 12px rgba(252, 247, 236, 0.9)',
      '--tt-halo-name': '0 0 24px rgba(252, 247, 236, 0.95)',
      '--tt-sheet': '#fcf7ec',
      '--tt-veil': softly('250, 245, 234'),
      '--ld-shadow': CREAM,
    },
    backdrop: { shade: null, veil: veil('250, 245, 234') },
  }),
  night: Object.freeze({
    theme: { text: '#fdf5e6', dim: '#e2d8ca', accent: '#ffce85', line: 'rgba(255, 240, 214, 0.32)' },
    look: {
      '--tt-ground': '#23243f',
      '--tt-halo': DUSK,
      '--tt-halo-name': '0 0 26px rgba(10, 12, 28, 0.8)',
      '--tt-sheet': '#1b1d31',
      '--tt-veil': softly('16, 18, 40'),
      '--ld-shadow': DUSK,
    },
    backdrop: { shade: null, veil: veil('16, 18, 40') },
  }),
});

/**
 * The light of a title, told by its name.
 *
 * @param {'day' | 'night'} name
 * @returns {{ theme: object, look: Record<string, string>, backdrop: object }}
 * @throws {TypeError} For another name.
 */
export function titleLight(name) {
  if (!TITLE_LIGHTS[name]) throw new TypeError(`title: there is no light "${name}", only: ${Object.keys(TITLE_LIGHTS).join(', ')}`);
  return TITLE_LIGHTS[name];
}
