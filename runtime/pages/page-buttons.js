/**
 * A column of small buttons at the page's left edge, one for each thing a key opens, so that a visitor with only fingers has them too.
 *
 * ```js
 * createPageButtons({ buttons: [{ name: 'Settings', icon: PAGE_ICONS.settings, press: () => {} }] });
 * ```
 *
 * @level page
 * @need buttons on the page for what the keys do
 * @module
 */
import { addPageStyle, pageElement, themed } from './page-theme.js';
import { checkRows } from '../kinds/check-rows.js';

/** The style put into the page once, with the first column. */
export const PAGE_BUTTONS_CSS = `
.pb-list {
  position: fixed;
  z-index: 16;
  left: calc(var(--sl, env(safe-area-inset-left, 0px)) + 8px);
  top: calc(var(--st, env(safe-area-inset-top, 0px)) + var(--pb-top, 52px));
  display: grid;
  gap: 8px;
}
.pb-list[hidden] {
  display: none;
}
.pb-list button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid ${themed('line')};
  border-radius: 10px;
  background: ${themed('paper')};
  color: ${themed('text')};
  cursor: pointer;
}
.pb-list button:hover {
  color: ${themed('accent')};
}
.pb-list svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
`;

/** The lines of the engine's own signs, drawn in a square of 24. */
export const PAGE_ICONS = Object.freeze({
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  controls: 'M9.2 9a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.9v.4M12 17.6v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  wiki: 'M12 6.6C9.6 5 6.8 4.5 3.5 4.8v13.4c3.3-.3 6.1.2 8.5 1.8 2.4-1.6 5.2-2.1 8.5-1.8V4.8C17.2 4.5 14.4 5 12 6.6zV20',
  map: 'M9 4 3.5 6.5v13L9 17l6 3 5.5-2.5v-13L15 7zM9 4v13M15 7v13',
});

/**
 * @param {object} options
 * @param {ReadonlyArray<{ name: string, icon: string, press: () => void, key?: string }>} options.buttons From the top down: the name a
 *   screen reader says and a pointer shows, the sign as the `d` of an SVG path in a square of 24, what it does, and the key that does it too.
 * @param {HTMLElement} [options.mount]
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, dispose: () => void }} Hide it with `element.hidden`.
 */
export function createPageButtons({ buttons, doc = globalThis.document, mount = doc.body }) {
  checkRows('createPageButtons', 'buttons', buttons, { name: 'text', icon: 'text', press: 'function', 'key?': 'text' });
  addPageStyle(doc, 'pb-style', PAGE_BUTTONS_CSS);
  const element = pageElement(
    doc,
    'div',
    { className: 'pb-list' },
    ...buttons.map(({ name, icon, press, key }) => {
      const title = key ? `${name} (${key})` : name,
        button = pageElement(doc, 'button', { type: 'button', title, 'aria-label': title });
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>`;
      button.addEventListener('click', press);
      return button;
    }),
  );
  mount.append(element);
  return { element, dispose: () => element.remove() };
}
