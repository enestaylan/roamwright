/**
 * Writes the pages of a world's places into its published folder, under `places/`: one for each place and one for all of them, with their
 * pictures and a small map drawn from the world's own data. The world tells its places in a `pages.js` beside its page, as `PAGES`; their
 * pictures lie in its folder `places/` and are taken by `scripts/world-pictures.mjs`.
 *
 * ```js
 * import { writePlacePages } from 'roamwright/scripts/place-pages.mjs';
 *
 * const pages = writePlacePages({ world: PAGES, pictures: 'examples/town/places', folder: 'dist/town', address: 'https://example.com/town/' });
 * // [{ path: 'places/', words: [...] }, ...], for the sitemap
 * ```
 *
 * @module
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readMapLine } from '../geometry/maps/map-features.js';
import { checkRows } from '../runtime/kinds/check-rows.js';
import { placePageHtml, placesPageHtml } from '../runtime/pages/place-page.js';
import { DESCRIPTION_LETTERS } from '../runtime/pages/page-head.js';

const MARGIN = 120, // metres the map shows about its places
  TITLE_LETTERS = 65, // a search result shows about so many
  FIELDS = {
    ...{ slug: 'text', view: 'text', at: 'numbers', name: 'text', 'native?': 'text', title: 'text', description: 'text', text: 'any' },
  };

/**
 * What the map shows: all the places and some way about them.
 *
 * @param {Array<{ at: number[] }>} places
 * @returns {number[]} `[west, north, east, south]`, metres.
 */
export function boxOf(places) {
  const along = axis => places.map(({ at }) => at[axis]);
  return [0, 1].map(axis => Math.min(...along(axis)) - MARGIN).concat([0, 1].map(axis => Math.max(...along(axis)) + MARGIN));
}

/**
 * The map as a drawing: lawns, woods, waters, roads and houses, those that reach into its box.
 *
 * @param {{ houses?: string[], roads?: Array<{ width: number, line: string }>, greens?: string[][], waters?: Record<string, string> }} map Lines as `readMapLine` reads them.
 * @param {number[]} box `[west, north, east, south]`, metres.
 * @returns {string} The SVG.
 */
export function mapSvg({ houses = [], roads = [], greens = [], waters = {} }, [west, north, east, south]) {
  const reaches = points => points.some(([x, z]) => x > west && x < east && z > north && z < south),
    drawn = (line, end = '') => {
      const points = readMapLine(line);
      return reaches(points) ? `M${points.map(([x, z]) => `${Math.round(x - west)} ${Math.round(z - north)}`).join('L')}${end}` : '';
    },
    shapes = (lines, colour) => `<path fill="${colour}" d="${lines.map(line => drawn(line, 'Z')).join('')}"/>`,
    widths = [...new Set(roads.map(({ width }) => width))];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(east - west)} ${Math.round(south - north)}"><rect width="100%" height="100%" fill="#2a2f2b"/>` +
    greens.map((lines, i) => shapes(lines, i ? '#2b3a2e' : '#364534')).join('') +
    shapes(Object.values(waters), '#4d7f94') +
    widths
      .map(width => [
        width,
        roads
          .filter(road => road.width === width)
          .map(({ line }) => drawn(line))
          .join(''),
      ])
      .filter(([, d]) => d)
      .map(([width, d]) => `<path fill="none" stroke="#5a5e63" stroke-linejoin="round" stroke-width="${width}" d="${d}"/>`)
      .join('') +
    shapes(houses, '#b3a88f') +
    '</svg>\n'
  );
}

/**
 * @param {object} options
 * @param {object} options.world `PAGES` of the world (runtime/pages/place-page.js tells its fields), with the lines of its `map`.
 * @param {string} options.pictures The folder of its pictures: `<slug>.webp`, and `index.webp`.
 * @param {string} options.folder The published folder of the world.
 * @param {string} options.address Its address, with a slash at its end.
 * @param {string} [options.visits] The script that counts who comes (`countVisits`), for the head of each page.
 * @returns {Array<{ path: string, words: unknown[] }>} The pages by their paths under the address, and what each tells, for `pageMark`.
 */
export function writePlacePages({ world, pictures, folder, address, visits = '' }) {
  const { places, index } = world,
    counted = html => html.replace('</head>', () => `${visits}</head>`);
  checkRows('writePlacePages', 'places', places, FIELDS);
  for (const { title, description } of [index, ...places]) {
    if (title.length > TITLE_LETTERS) throw new RangeError(`writePlacePages: a title of ${title.length} letters: "${title}"`);
    if (description.length > DESCRIPTION_LETTERS)
      throw new RangeError(`writePlacePages: "${title}" has a description of ${description.length} letters`);
  }
  const box = boxOf(places),
    into = path.join(folder, 'places');
  mkdirSync(into, { recursive: true });
  writeFileSync(path.join(into, 'map.svg'), mapSvg(world.map ?? {}, box));
  for (const name of ['index', ...places.map(({ slug }) => slug)]) {
    const picture = path.join(pictures, `${name}.webp`);
    if (!existsSync(picture)) throw new Error(`${picture} is not there: node scripts/world-pictures.mjs <world> takes it`);
    copyFileSync(picture, path.join(into, `${name}.webp`));
  }
  writeFileSync(path.join(into, 'index.html'), counted(placesPageHtml(world, { address, box })));
  for (const place of places) {
    mkdirSync(path.join(into, place.slug), { recursive: true });
    writeFileSync(path.join(into, place.slug, 'index.html'), counted(placePageHtml(world, place, { address, box })));
  }
  return [
    { path: 'places/', words: [index, places.map(({ name }) => name)] },
    ...places.map(place => ({ path: `places/${place.slug}/`, words: [place.title, place.description, place.text] })),
  ];
}
