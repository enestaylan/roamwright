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
 * @level page
 * @need a title: the first page, with the way into the world
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { createLoadingBar } from './loading-page.js';
import { addPageStyle, pageElement, themed } from '../pages/page-theme.js';

/** The title's style, put into the page once. `--tt-ground` is what it stands on: a colour, a gradient or a picture. */
export const TITLE_CSS = `
.tt-page {
  position: fixed;
  inset: 0;
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: calc(env(safe-area-inset-top) + 16px) max(20px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + 16px)
    max(20px, env(safe-area-inset-left));
  text-align: center;
  color: ${themed('text')};
  font: 14px/1.5 ${themed('font')};
  background: var(--tt-ground, radial-gradient(ellipse at 50% 120%, #2b4a50 0%, #10222a 55%, ${themed('ink')} 100%));
  transition: opacity var(--tt-fade, 900ms);
}
.tt-page[hidden] {
  display: none;
}
.tt-page.tt-gone {
  opacity: 0;
  pointer-events: none;
}
.tt-page > canvas {
  position: absolute;
  inset: 0;
  z-index: -1;
  width: 100%;
  height: 100%;
}
.tt-over {
  color: ${themed('accent')};
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.34em;
  text-transform: uppercase;
}
.tt-page h1 {
  margin: 0;
  font: 500 clamp(34px, 9vh, 76px) / 1.05 ${themed('display')};
  letter-spacing: 0.02em;
}
.tt-page p {
  margin: 0;
  max-width: 46ch;
  color: ${themed('soft')};
}
.tt-ways,
.tt-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px 14px;
}
.tt-ways {
  margin-top: 14px;
}
.tt-ways[hidden] {
  display: none;
}
.tt-ways button {
  padding: 13px 30px;
  border: 1px solid ${themed('accent')};
  border-radius: 999px;
  background: ${themed('button')};
  color: ${themed('text')};
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.tt-ways button:hover,
.tt-ways button:focus-visible {
  background: ${themed('lit')};
}
.tt-links {
  font-size: 12px;
}
.tt-links a {
  color: ${themed('dim')};
}
`;

function checkWays(ways) {
  checkRows('createTitlePage', 'ways', ways, { name: 'text', 'go?': 'function' });
  if (!ways.length) throw new TypeError('createTitlePage: ways is empty: a title needs one way in, { name, go } or { name, steps }');
  for (const { name, go, steps } of ways)
    if (
      !go &&
      !(Array.isArray(steps) && steps.length && steps.every(step => typeof step?.[0] === 'string' && typeof step[1] === 'function'))
    )
      throw new TypeError(`createTitlePage: the way "${name}" leads nowhere: give go, a function, or steps, a list of [words, work]`);
}

/**
 * Puts the title over the page, or takes the one that stands in the page's own markup, which is seen before any script has run.
 *
 * @param {object} options
 * @param {{ element: HTMLElement, doors: HTMLElement, canvas?: HTMLCanvasElement }} [options.standing] The title in the page's markup, what holds
 *   its ways, and its canvas. Its words, links and look are the page's own then, and it is only given its ways, its backdrop and its end.
 * @param {string} [options.title] The world's name.
 * @param {string} [options.over=''] A small line over it.
 * @param {string} [options.sub=''] A line under it.
 * @param {ReadonlyArray<{ name: string, note?: string, button?: HTMLElement, steps?: Array<[string, () => any]>,
 *   go?: (loading: object, to: any) => any }>} options.ways The buttons, the first of which has the focus, so that Enter goes in; `button` is one
 *   of the page's own markup. A way's `steps` are done in turn behind the bar, or its `go` does as it likes with the bar and resolves when the
 *   world stands (with `false` it was given up, and the title stays); `to` is what `choose` was told.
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
 *   leave: () => void, isOpen: () => boolean, dispose: () => void }} `choose` takes a way by its name and resolves true once the visitor is in;
 *   `offer` puts other ways in place of these; `leave` fades the title away without one.
 */
export function createTitlePage({
  standing = null,
  title = '',
  over = '',
  sub = '',
  ways,
  links = [],
  backdrop = null,
  onChoose = () => {},
  onEnter = () => {},
  onFail = () => {},
  fadeMs = 900,
  loading = null,
  doc = globalThis.document,
  mount = doc.body,
}) {
  checkWays(ways);
  checkRows('createTitlePage', 'links', links, { name: 'text', href: 'text' });
  const make = (tag, given, ...children) => pageElement(doc, tag, given, ...children),
    { element, doors, canvas } = standing ?? makeTitle();

  function makeTitle() {
    addPageStyle(doc, 'tt-style', TITLE_CSS);
    const line = (tag, className, text) => (text ? make(tag, { className, textContent: text }) : null),
      sky = backdrop && make('canvas', { 'aria-hidden': 'true' }),
      ownDoors = make('div', { className: 'tt-ways' }),
      heading = [line('div', 'tt-over', over), make('h1', { textContent: title }), line('p', 'tt-sub', sub)],
      page = make('div', { className: 'tt-page' }, sky, ...heading, ownDoors);
    page.style.setProperty?.('--tt-fade', `${fadeMs}ms`);
    mount.append(page);
    return { element: page, doors: ownDoors, canvas: sky };
  }
  const isOwnBar = !loading;
  if (isOwnBar) {
    loading = createLoadingBar({ doc, mount: element });
    loading.element.classList.add('ld-inline'); // a line of the title's column
  }
  if (links.length)
    element.append(make('div', { className: 'tt-links' }, ...links.map(link => make('a', { href: link.href, textContent: link.name }))));

  let endBackdrop = canvas && backdrop ? backdrop(canvas) : null,
    offered = [],
    isChosen = false,
    fading = 0;
  const wayOf = new Map(); // each button's way, null while it has none

  function offer(given) {
    checkWays(given);
    for (const button of wayOf.keys()) {
      wayOf.set(button, null);
      button.hidden = true;
    }
    offered = given;
    for (const way of given) {
      const button = way.button ?? make('button', { type: 'button' });
      if (!way.button) doors.append(button);
      if (!wayOf.has(button)) button.addEventListener('click', () => wayOf.get(button) && void enter(wayOf.get(button)));
      wayOf.set(button, way);
      button.textContent = way.name;
      button.title = way.note ?? '';
      button.hidden = false;
    }
    offerAgain();
  }

  function gone() {
    element.hidden = true;
    endBackdrop?.();
    endBackdrop = null;
    if (isOwnBar) loading.hide();
  }
  function leave() {
    if (fading || element.hidden) return;
    element.classList.add('tt-gone');
    fading = setTimeout(gone, fadeMs);
  }
  function offerAgain() {
    isChosen = false;
    doors.hidden = false;
  }
  async function enter(way, to) {
    if (isChosen) return false; // once: Enter still presses a button that was clicked
    isChosen = true;
    doors.hidden = true;
    onChoose();
    try {
      const answer = way.steps ? await loading.run(way.steps) : await way.go(loading, to);
      if (answer === false) {
        loading.hide();
        offerAgain();
        return false;
      }
    } catch (error) {
      console.error(error);
      const text = onFail(error, way);
      if (text || !way.steps) loading.fail(text || `${way.name}: this could not be done`);
      offerAgain();
      return false;
    }
    onEnter(way);
    leave();
    return true;
  }
  offer(ways);
  if (!standing) doors.firstChild.focus({ preventScroll: true });

  return {
    element,
    loading,
    choose(name, to) {
      const way = offered.find(each => each.name === name);
      if (!way) throw new TypeError(`createTitlePage: there is no way "${name}", only: ${offered.map(each => each.name).join(', ')}`);
      return enter(way, to);
    },
    offer,
    leave,
    isOpen: () => !element.hidden && !fading,
    dispose() {
      clearTimeout(fading);
      gone();
      if (isOwnBar) loading.dispose();
      if (!standing) element.remove();
    },
  };
}
