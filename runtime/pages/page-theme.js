/**
 * The look that everything round a world shares (its map, panels, title, wiki, graphs): a few colours, two typefaces, sizes and spacing. A page reads
 * each as a custom property `--rw-<name>` with the default beside it, so that nothing has to be set, one word recolours every page, and a
 * world's own stylesheet can set the same properties instead.
 *
 * ```js
 * import { applyPageTheme } from 'roamwright/runtime/pages/page-theme.js';
 *
 * applyPageTheme(document.body, { accent: '#ffb25a', display: 'Georgia, serif' });
 * ```
 *
 * @module
 * @level world
 * @need one look for everything that stands round the world
 */

/** Every property of the look with its default: a quiet dark page. */
export const PAGE_THEME = Object.freeze({
  text: '#e9e2d0', // names, headings and signs
  soft: '#d6cfbd', // long text
  dim: '#9fb0ab', // what stands beside it
  accent: '#62e6cb', // what can be pressed
  warm: '#ffb25a', // what plays or warns
  line: 'rgba(140, 220, 205, 0.22)', // edges
  paper: '#0d181c', // under a page, a panel or a sheet
  card: 'rgba(255, 255, 255, 0.03)', // a card or chip on it
  hover: 'color-mix(in srgb, var(--rw-accent, #62e6cb) 8%, transparent)', // a card pointed at
  button: 'color-mix(in srgb, var(--rw-accent, #62e6cb) 13%, transparent)', // under a button
  lit: 'color-mix(in srgb, var(--rw-accent, #62e6cb) 28%, transparent)', // a button pointed at
  field: '#18242a', // where one writes or chooses
  ink: '#070d10', // behind a picture that is not there yet
  font: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif", // all other letters
  display: "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif", // names and headings
  size: '14.5px', // of long text; the rest follows it
  space: '10px', // between cards
  radius: '12px', // of corners
});

/**
 * The colours that tell kinds apart (of a graph, a timeline, a chart), in the order they are given out: neighbours in it stay apart to a
 * colour-blind eye too, on the default paper. What needs more than these is one colour, {@link OTHER_COLOR}: a ninth hue would only look
 * like another, so a name or a legend always stands beside a colour.
 */
export const KIND_COLORS = Object.freeze(['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']);

/** The colour of all that {@link KIND_COLORS} does not reach. */
export const OTHER_COLOR = '#8a9a96';

/**
 * The colour of the kind at a place in its list.
 *
 * @param {number} index From 0.
 * @returns {string}
 */
export const colorAt = index => KIND_COLORS[index] ?? OTHER_COLOR;

/**
 * A property of the look as a stylesheet reads it.
 *
 * @param {keyof typeof PAGE_THEME} name Its name.
 * @returns {string} `var(--rw-<name>, <default>)`.
 */
export const themed = name => `var(--rw-${name}, ${PAGE_THEME[name]})`;

/**
 * A property of the look thinned, for what only tints or edges something.
 *
 * @param {keyof typeof PAGE_THEME} name Its name.
 * @param {number} percent How much of it, 0 to 100.
 * @returns {string}
 */
export const themedShare = (name, percent) => `color-mix(in srgb, ${themed(name)} ${percent}%, transparent)`;

/** Each property of a theme as a declaration: `--rw-accent: #ffb25a;`. */
function declareTheme(theme) {
  const lines = [];
  for (const [name, value] of Object.entries(theme)) {
    if (!(name in PAGE_THEME)) throw new Error(`the page theme has no '${name}': it has ${Object.keys(PAGE_THEME).join(', ')}`);
    lines.push([`--rw-${name}`, value]);
  }
  return lines;
}

/**
 * The look as a rule of a stylesheet, for a page whose style is written before any script runs (`world-document.js`).
 *
 * @param {string} selector What has it: `:root` for the whole page, `.tt-page` for the title alone.
 * @param {Partial<typeof PAGE_THEME>} [theme={}] What differs from the default.
 * @param {Record<string, string>} [more={}] Other custom properties, by their full names (`--tt-ground`).
 * @returns {string} The rule, or nothing where neither says anything.
 */
export function themeRule(selector, theme = {}, more = {}) {
  const lines = [...declareTheme(theme), ...Object.entries(more)];
  return lines.length ? `${selector} {\n${lines.map(([name, value]) => `  ${name}: ${value};\n`).join('')}}\n` : '';
}

/**
 * Gives an element, and all in it, a look of its own.
 *
 * @param {HTMLElement} element The page, or the whole document's body.
 * @param {Partial<typeof PAGE_THEME>} [theme={}] What differs from the default.
 */
export function applyPageTheme(element, theme = {}) {
  for (const [name, value] of declareTheme(theme)) element.style.setProperty(name, value);
}

/**
 * Puts a component's stylesheet in the document, once however often it is made. It goes before the page's own styles, so that a world's
 * rule of the same weight wins.
 *
 * @param {Document} doc The document.
 * @param {string} id The style element's id.
 * @param {string} css The stylesheet.
 */
export function addPageStyle(doc, id, css) {
  if (doc.getElementById(id)) return;
  const style = doc.createElement('style');
  style.id = id;
  style.textContent = css;
  doc.head.prepend(style);
}

/**
 * Makes an element: its properties and attributes in one go, then what stands in it.
 *
 * @param {Document} doc
 * @param {string} tag
 * @param {object} [given] `className`, `textContent`, `hidden`, `type`, `id`, `title`, `width`, `height` and other properties by their
 *   names; `data` an object of `data-` values; whatever has a dash in its name, and `role`, is set as an attribute.
 * @param {...(Node|string|null)} children What stands in it, in order; a null is passed over.
 * @returns {HTMLElement}
 */
export function pageElement(doc, tag, given = {}, ...children) {
  const element = doc.createElement(tag);
  for (const [name, value] of Object.entries(given)) {
    if (value === undefined) continue;
    if (name === 'data') Object.assign(element.dataset, value);
    else if (name === 'role' || name.includes('-')) element.setAttribute(name, value);
    else element[name] = value;
  }
  for (const child of children) if (child !== null) element.append(child);
  return element;
}
