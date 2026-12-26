/**
 * A column of small buttons at the page's left edge, one for each thing a key opens, so that a visitor with only fingers has them too. On a
 * low page they shrink until all of them fit.
 *
 * ```js
 * createPageButtons({ buttons: [{ name: 'Settings', icon: PAGE_ICONS.settings, press: () => {} }] });
 * ```
 *
 * `--pb-size` is the most a button measures, `--pb-gap` the room between two, `--pb-top` where the column begins.
 *
 * @level world
 * @need buttons on the page for what the keys do
 * @module
 */
import { escapeHtml } from './html-text.js';
import { addPageStyle, pageElement, themed, themedShare } from './page-theme.js';
import { checkRows } from '../kinds/check-rows.js';

/**
 * The style put into the page once, with the first column. Nothing is blurred behind a button: one blurred strip makes the browser draw the
 * whole picture through a pass of its own every frame, and the paper under a button hides nine tenths of what is behind it.
 * It is marked as pure, as the tables below are: a page that has it in its stylesheet already does not fetch it again.
 */
export const PAGE_BUTTONS_CSS = /* @__PURE__ */ (() => `
.pb-button {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 1px solid ${themed('line')};
  border-radius: 10px;
  background: ${themed('paper')};
  color: ${themed('text')};
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}
.pb-button[hidden] {
  display: none;
}
.pb-button svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.pb-letter {
  font: 600 22px/1 ${themed('display')};
}
.pb-button:hover {
  border-color: ${themed('accent')};
}
/* what is on: the tint lies over the paper, for alone it would let a bright sky through and the sign be lost on it */
.pb-button.on {
  background: linear-gradient(${themedShare('accent', 20)}, ${themedShare('accent', 20)}), ${themed('paper')};
  border-color: ${themed('accent')};
  color: ${themed('accent')};
}
/* where the visitor should look next */
.pb-button.pulse {
  animation: pb-pulse 1.6s ease-in-out infinite;
}
@keyframes pb-pulse {
  50% {
    box-shadow: 0 0 0 6px ${themedShare('warm', 25)};
    border-color: ${themed('warm')};
  }
}
.pb-button.fixed {
  opacity: 0.45;
  cursor: not-allowed;
}
/* a button with two signs shows the second while the sound is muted, or it is night */
.pb-button:not(.muted, .night) .pb-second,
.pb-button:is(.muted, .night) .pb-first {
  display: none;
}
.pb-list {
  position: fixed;
  z-index: 16;
  left: calc(var(--sl, env(safe-area-inset-left, 0px)) + 10px);
  top: calc(var(--st, env(safe-area-inset-top, 0px)) + var(--pb-top, 10px));
  display: flex;
  flex-direction: column;
  gap: var(--pb-gap, 6px);
  --count: var(--pb-count, 8);
  /* a layer of its own: the buttons do not change as one flies, so they are drawn once and only laid over each frame */
  will-change: transform;
}
body.touch .pb-list {
  --count: var(--pb-count-touch, var(--pb-count, 8));
}
body.phone .pb-list {
  --count: var(--pb-count-phone, var(--pb-count, 8));
  --pb-gap: 5px;
}
.pb-list[hidden] {
  display: none;
}
.pb-list .pb-button {
  --size: min(
    var(--pb-size, 30px),
    calc(
      (100cqh - var(--st, 0px) - var(--sb, 0px) - var(--pb-top, 10px) - 10px - (var(--count) - 1) * var(--pb-gap, 6px)) / var(--count)
    )
  );
  width: var(--size);
  height: var(--size);
  border-radius: 7px;
}
/* one that stands by itself, as large as those of the column */
.pb-button.pb-alone {
  width: var(--pb-size, 30px);
  height: var(--pb-size, 30px);
  border-radius: 7px;
}
:is(.pb-list, .pb-alone) svg {
  width: 16px;
  height: 16px;
}
.pb-list .pb-letter {
  font-size: 16px;
}
body:not(.touch) .pb-touch,
body.phone .pb-desk {
  display: none;
}
`)();

/** The lines of the engine's own signs, drawn in a square of 24. */
export const PAGE_ICONS = /* @__PURE__ */ Object.freeze({
  list: 'M3.2 6a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M3.2 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M3.2 18a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M9.5 6H20.5M9.5 12H20.5M9.5 18H20.5',
  map: 'M12 16c-2.9-2.8-4.6-5.3-4.6-7.9a4.6 4.6 0 0 1 9.2 0c0 2.6-1.7 5.1-4.6 7.9zM10.3 8.2a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0M7.8 14H5.3L2.8 21h18.4l-2.5-7h-2.5',
  search: 'M4.5 10.5a6 6 0 1 0 12 0a6 6 0 1 0-12 0M15.2 15.2L20 20',
  wiki: 'M12 6.6C9.6 5 6.8 4.5 3.5 4.8v13.4c3.3-.3 6.1.2 8.5 1.8 2.4-1.6 5.2-2.1 8.5-1.8V4.8C17.2 4.5 14.4 5 12 6.6zV20',
  graph:
    'M3.7 7a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0M16 5.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12.9 17.5a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0M3.3 18a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0M8.2 6.7l7.8-1M7.6 8.8l6.3 6.7M17.6 7.5l-1.5 7.4M6.6 17.9l6.3-.3',
  settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M8 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  controls: 'M9.2 9a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.9v.4M12 17.6v.1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  phone:
    'M9.2 2.5h5.6a2.2 2.2 0 0 1 2.2 2.2v14.6a2.2 2.2 0 0 1-2.2 2.2h-5.6a2.2 2.2 0 0 1-2.2-2.2v-14.6a2.2 2.2 0 0 1 2.2-2.2zM10.5 18.5h3M9.6 11a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0',
  day: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  night: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  fly: 'M12 4v12M7 9l5-5 5 5M4 20c3-3 5-3 8 0 3-3 5-3 8 0',
  numbers: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  fullScreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  sound: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11',
  muted: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
});

/** What a button's row holds. */
export const PAGE_BUTTON_FIELDS = /* @__PURE__ */ Object.freeze({
  name: 'text', // what a pointer shows
  'icon?': 'text', // the sign, the `d` of an SVG path in a square of 24: one of `PAGE_ICONS`, or a world's own
  'second?': 'text', // the sign it changes to while it has the class `muted` or `night`
  'letter?': 'text', // a letter for a sign
  'key?': 'text', // the key that does the same, told after the name
  'label?': 'text', // what a screen reader says, unless the name
  'id?': 'text', // the element's id, for a page's own scripts
  'on?': 'text', // classes it begins with: `muted`
  'only?': ['touch', 'desk'], // where it stands: on a touched screen alone, or on all but a phone
});

/**
 * A sign as an SVG that takes the colour round it.
 *
 * @param {string} icon The `d` of its path, in a square of 24: one of {@link PAGE_ICONS}, or a world's own.
 * @param {string} [className=''] The classes of the SVG.
 * @returns {string} HTML.
 */
export const iconHtml = (icon, className = '') =>
  `<svg${className && ` class="${className}"`} viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>`;

/**
 * A button of the column as HTML, by itself for a place outside the column.
 *
 * @param {object} row A row of {@link PAGE_BUTTON_FIELDS}: its `name`, its sign (an `icon` or a `letter`), the `second` sign it changes to, the
 *   `key` told after the name, the `label` for a screen reader, its `id`, the classes it begins with (`on`) and where it stands (`only`).
 * @returns {string} HTML.
 */
export function pageButtonHtml(row) {
  const { name, icon, second, letter, key, label = name, id, on, only } = row;
  if (!icon && !letter) throw new TypeError(`pageButtonHtml: the button "${name}" has no sign: give icon, or a letter`);
  const classes = ['pb-button', only && `pb-${only}`, on].filter(Boolean).join(' '),
    sign = letter ? `<span class="pb-letter">${escapeHtml(letter)}</span>` : iconHtml(icon, second && 'pb-first'),
    title = escapeHtml(key ? `${name} (${key})` : name);
  return (
    `<button type="button" class="${classes}"${id ? ` id="${id}"` : ''} title="${title}" aria-label="${escapeHtml(label)}">` +
    `${sign}${second ? iconHtml(second, 'pb-second') : ''}</button>`
  );
}

/** How many of the buttons stand in the column at once, as the style asks: at a desk, on a touched screen, on a phone. */
function countsOf(buttons) {
  const besides = only => buttons.filter(button => button.only !== only).length;
  return `--pb-count:${besides('touch')};--pb-count-touch:${buttons.length};--pb-count-phone:${besides('desk')}`;
}

/**
 * The column as HTML, for a page whose markup is there before any script.
 *
 * @param {ReadonlyArray<object>} buttons Rows of {@link PAGE_BUTTON_FIELDS}, from the top down.
 * @param {{ id?: string, label?: string }} [options] The column's id, and its name for a screen reader.
 * @returns {string}
 */
export function pageButtonsHtml(buttons, { id = '', label = 'Menus' } = {}) {
  checkRows('pageButtonsHtml', 'buttons', buttons, PAGE_BUTTON_FIELDS);
  return (
    `<nav class="pb-list"${id && ` id="${id}"`} aria-label="${escapeHtml(label)}" style="${countsOf(buttons)}">` +
    `${buttons.map(pageButtonHtml).join('')}</nav>`
  );
}

/**
 * @param {object} options
 * @param {ReadonlyArray<{ name: string, icon: string, press: () => void, key?: string }>} options.buttons From the top down: rows of
 *   {@link PAGE_BUTTON_FIELDS}, each with `press`, what it does.
 * @param {HTMLElement} [options.mount]
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, dispose: () => void }} Hide it with `element.hidden`.
 */
export function createPageButtons({ buttons, doc = globalThis.document, mount = doc.body }) {
  checkRows('createPageButtons', 'buttons', buttons, { ...PAGE_BUTTON_FIELDS, press: 'function' });
  addPageStyle(doc, 'pb-style', PAGE_BUTTONS_CSS);
  const element = pageElement(doc, 'div', { className: 'pb-list' });
  element.innerHTML = buttons.map(pageButtonHtml).join('');
  element.setAttribute('style', countsOf(buttons));
  element.querySelectorAll('button').forEach((button, i) => button.addEventListener('click', buttons[i].press));
  mount.append(element);
  return { element, dispose: () => element.remove() };
}
