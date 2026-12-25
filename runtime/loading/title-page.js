/**
 * The page a world begins on: its name, the ways into it, and the bar that shows the world being made once one is chosen. When it
 * stands, the title fades away; when it could not be made, the title says so and offers its ways again.
 *
 * ```js
 * const title = createTitlePage({
 *   title: 'Haven',
 *   sub: 'A small town by the water',
 *   ways: [{ name: 'Enter', steps: [['Laying the land', () => {}], ['Raising the houses', () => {}]] }],
 * });
 * title.choose('Enter'); // what a click on the button does
 * ```
 *
 * Its text and its style are `title-markup.js`'s, which a build can write into the page itself (`world-document.js`); that title takes its ways
 * by `createTitleWays`.
 *
 * @level page
 * @need a title: the first page, with the way into the world
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { addPageStyle, pageElement } from '../pages/page-theme.js';
import { titleHtml } from './title-markup.js';
import { TITLE_CSS } from './title-style.js';
import { createTitleWays } from './title-ways.js';

/**
 * Puts the title over the page.
 *
 * @param {object} options
 * @param {string} options.title The world's name.
 * @param {string} [options.over=''] A small line over it.
 * @param {string} [options.sub=''] A line under it.
 * @param {object} [options.more] What else `titleHtml` takes: `parts`, `credits`, `hints`.
 * @param {ReadonlyArray<object>} options.ways The buttons, as `createTitleWays` takes them, `{ name, go }` or `{ name, steps }`; the first has the
 *   focus, so that Enter goes in.
 * @param {ReadonlyArray<{ name: string, href: string }>} [options.links] Smaller links under the ways.
 * @param {(canvas: HTMLCanvasElement) => (() => void) | void} [options.backdrop] Draws on a canvas behind the words and gives back what ends
 *   it; without it the title stands on `--tt-ground`.
 * @param {() => void} [options.onChoose] Called in the visitor's own click, which is when a page may begin sound or fill the screen.
 * @param {(way: object) => void} [options.onEnter] Called when the world stands, as the title begins to fade.
 * @param {(error: Error, way: object) => string | void} [options.onFail] Called when a way failed; a text it gives is what the visitor reads.
 * @param {number} [options.fadeMs=900] How long it takes to go, milliseconds.
 * @param {object} [options.loading] The world's own bar, by `createLoadingBar`; the title makes one in its column unless given. For ways that
 *   `go`, its `hide` and `fail` are enough.
 * @param {HTMLElement} [options.mount] What it is put into; the page's body unless given.
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, loading: object, choose: (name: string, to?: any) => Promise<boolean>, offer: (ways: object[]) => void,
 *   leave: () => void, isOpen: () => boolean, dispose: () => void }} As `createTitleWays` gives it: `choose` takes a way by its name and resolves true once the visitor is in;
 *   `offer` puts other ways in place of these; `leave` fades the title away without one.
 */
export function createTitlePage({
  title,
  over = '',
  sub = '',
  more = {},
  ways,
  links = [],
  backdrop = null,
  fadeMs = 900,
  doc = globalThis.document,
  mount = doc.body,
  ...given
}) {
  checkRows('createTitlePage', 'links', links, { name: 'text', href: 'text' });
  addPageStyle(doc, 'tt-style', TITLE_CSS);
  const holder = pageElement(doc, 'div');
  holder.innerHTML = titleHtml({ ...more, name: title, over, sub, links, canvas: !!backdrop, bar: false });
  const element = holder.querySelector('.tt-page');
  element.style.setProperty?.('--tt-fade', `${fadeMs}ms`);
  mount.append(element);
  const page = createTitleWays({ ...given, element, ways, backdrop, fadeMs, doc });
  element.querySelector('.tt-way').focus({ preventScroll: true });
  return {
    ...page,
    dispose() {
      page.dispose();
      element.remove();
    },
  };
}
