/**
 * Writes a page for each place of a world into its published folder, at the address the world itself gives it: `location/<its name>/` is the
 * world's own page, opened there, with that place's words on its title and in its head. The places are read from the world (`readWorldPlaces`), so a new one needs
 * nothing but its name.
 *
 * A world that has more to tell keeps a `pages.js` beside its page, as `PAGES`: words of its own for some of the places, by their `slug`, with a picture of
 * each in its folder `places/` (`scripts/world-pictures.mjs` takes them), and an `index`, a plain page of all the places on a map under `places/`.
 *
 * ```js
 * import { readWorldPlaces, writePlacePages } from 'roamwright/scripts/place-pages.mjs';
 *
 * const { name, places } = await readWorldPlaces('examples/town/world.js');
 * const pages = writePlacePages({ world: { name, places }, folder: 'dist/town', address: 'https://example.com/town/' });
 * // [{ path: 'location/the-old-mill/', words: [...] }, ...], for the sitemap
 * ```
 *
 * @module
 */
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readMapLine } from '../geometry/maps/map-features.js';
import { addressedPlaces } from '../rendering/world/world-places.js';
import { checkRows } from '../runtime/kinds/check-rows.js';
import { PLACE_FOLDER, createPlaceAddresses } from '../runtime/pages/place-addresses.js';
import { mapPictureSet } from '../runtime/pages/html-text.js';
import { DESCRIPTION_LETTERS } from '../runtime/pages/page-head.js';
import { placePage, placesPageHtml } from '../runtime/pages/place-page.js';

const MARGIN = 120, // metres the map shows about its places
  TITLE_LETTERS = 65, // a search result shows about so many
  RECORDER = fileURLToPath(new URL('./record-world.mjs', import.meta.url)),
  FIELDS = { slug: 'text', name: 'text', 'native?': 'text', title: 'text', description: 'text', text: 'any' },
  // what a page names by where it stands: two folders farther down it is two folders farther up
  NAMED = /(\s(?:src|href)=")(?![a-z][\w+.-]*:|\/|#|")/g,
  SET = /(\ssrcset=")([^"]+)/g,
  WHOLE = /^(?:[a-z][\w+.-]*:|\/)/,
  SCRIPT = /(<script\b[^>]*>)([\s\S]*?<\/script>)/g,
  OWN_HEAD = /<title>[^<]*<\/title>\s*|<meta\s+name="description"[^>]*>\s*|<link\s+rel="canonical"[^>]*>\s*/g,
  TITLE_PICTURE = /(<div class="tt-picture"[^>]*>)<picture>[\s\S]*?<\/picture>/,
  WAYS = '<div id="t-enter"'; // on a title: the words of the place stand over the ways in

/**
 * The places of a world that have an address, read from its `world.js` as it runs.
 *
 * @param {string} file The world's `world.js`.
 * @returns {Promise<{ name: string, places: object[] }>} The world's name, and its places as `addressedPlaces` gives them, each with its `slug`.
 */
export async function readWorldPlaces(file) {
  const { stdout } = await promisify(execFile)(process.execPath, [RECORDER, path.resolve(file)], { maxBuffer: 2 ** 26 }),
    told = JSON.parse(stdout.trim().split('\n').at(-1)),
    list = createPlaceAddresses(addressedPlaces(told), { call: file });
  return { name: told.name, places: list.rows.map(row => ({ ...row, slug: list.slugOf(row) })) };
}

/**
 * Joins the words of a world's `pages.js` to its places.
 *
 * @param {{ places: object[] }} read What `readWorldPlaces` gave.
 * @param {object} pages `PAGES` of the world.
 * @returns {object} The world for `writePlacePages`: `PAGES` with all the places, those it tells of first and in its order, each with its words as `page`.
 * @throws {Error} For words of a place that the world does not have.
 */
export function joinPages({ places }, pages) {
  checkRows('joinPages', 'places', pages.places, FIELDS);
  const told = pages.places.map(page => {
    const place = places.find(({ slug }) => slug === page.slug);
    if (!place) throw new Error(`pages.js tells of "${page.slug}", and no place of the world has that address`);
    return { ...place, page };
  });
  return { ...pages, places: [...told, ...places.filter(({ slug }) => !told.some(place => place.slug === slug))] };
}

/**
 * What the map shows: all the places and some way about them.
 *
 * @param {Array<{ x: number, z: number }>} places
 * @returns {number[]} `[west, north, east, south]`, metres.
 */
export function boxOf(places) {
  const along = axis => places.map(place => place[axis]);
  return ['x', 'z'].map(axis => Math.min(...along(axis)) - MARGIN).concat(['x', 'z'].map(axis => Math.max(...along(axis)) + MARGIN));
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
 * The world's own page, as it stands at the address of a place.
 *
 * @param {string} html The page of the world, as `makePages` wrote it.
 * @param {{ head: string, card: string, picture?: string | null }} words As `placePage` gives them; `picture`, the address of one of the place, for a title that shows one.
 * @returns {string}
 */
export function openedAt(html, { head, card, picture = null }) {
  const higher = address => (WHOLE.test(address) ? address : `../../${address}`),
    deeper = markup => markup.replace(NAMED, '$1../../').replace(SET, (_, name, set) => name + mapPictureSet(set, higher)),
    parts = html.replace(OWN_HEAD, '').split(SCRIPT), // every third part is what stands in a script, which is left as it is
    page = parts.map((part, i) => (i % 3 === 2 ? part : deeper(part))).join(''),
    worded = page.includes(WAYS)
      ? page.replace(/<h1( class="tt-name">[\s\S]*?)<\/h1>/, '<p$1</p>').replace(WAYS, () => card + WAYS)
      : page.replace(/<noscript>\s*<h1>[\s\S]*?<\/noscript>|(?=<\/body>)/, () => `<noscript>${card}</noscript>`);
  const pictured = picture
    ? worded.replace(TITLE_PICTURE, (_, before) => `${before}<img src="${picture}" alt="" fetchpriority="high" />`)
    : worded;
  return pictured.replace(/<meta charset="utf-8"\s*\/?>/i, tag => tag + head);
}

/**
 * @param {object} options
 * @param {object} options.world Its `name` and its `places` as `readWorldPlaces` gives them, or what `joinPages` made of them and its `pages.js`.
 * @param {string} options.folder The published folder of the world, its page in it as `makePages` wrote it.
 * @param {string} options.address Its address, with a slash at its end.
 * @param {string} [options.pictures] The folder of the pictures, for a world with an `index`: `<slug>.webp` of each place it tells of, and `index.webp`.
 * @param {object | null} [options.image=null] The picture of a place that has none, as `pageHead` takes it.
 * @param {string} [options.visits] The script that counts who comes (`countVisits`), for the head of each page.
 * @returns {Array<{ path: string, words: unknown[] }>} The pages by their paths under the address, and what each tells, for `pageMark`.
 */
export function writePlacePages({ world, folder, address, pictures, image = null, visits = '' }) {
  const { places, index } = world,
    counted = html => html.replace('</head>', () => `${visits}</head>`),
    bare = readFileSync(path.join(folder, 'index.html'), 'utf8'),
    written = [];
  for (const { title, description } of [...(index ? [index] : []), ...places.flatMap(({ page = [] }) => page)]) {
    if (title.length > TITLE_LETTERS) throw new RangeError(`writePlacePages: a title of ${title.length} letters: "${title}"`);
    if (description.length > DESCRIPTION_LETTERS)
      throw new RangeError(`writePlacePages: "${title}" has a description of ${description.length} letters`);
  }
  for (const place of places) {
    const at = `${PLACE_FOLDER}/${place.slug}/`,
      { title, description, head, card } = placePage(world, place, { address, image });
    mkdirSync(path.join(folder, at), { recursive: true });
    writeFileSync(
      path.join(folder, at, 'index.html'),
      counted(openedAt(bare, { head, card, picture: index && place.page ? `../../places/${place.slug}.webp` : null })),
    );
    written.push({ path: at, words: [title, description, place.page?.text ?? place.desc ?? ''] });
  }
  if (!index) return written;
  const told = places.filter(({ page }) => page),
    box = boxOf(told),
    into = path.join(folder, 'places');
  mkdirSync(into, { recursive: true });
  writeFileSync(path.join(into, 'map.svg'), mapSvg(world.map ?? {}, box));
  for (const name of ['index', ...told.map(({ slug }) => slug)]) {
    const picture = path.join(pictures, `${name}.webp`);
    if (!existsSync(picture)) throw new Error(`${picture} is not there: node scripts/world-pictures.mjs <world> takes it`);
    copyFileSync(picture, path.join(into, `${name}.webp`));
  }
  writeFileSync(path.join(into, 'index.html'), counted(placesPageHtml(world, { address, box })));
  return [{ path: 'places/', words: [index, places.map(({ name }) => name)] }, ...written];
}
