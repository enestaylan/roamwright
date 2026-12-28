/**
 * The keys and the mouse, told in a corner of the page for those who have them: two columns, the keys and what they do. It brings
 * its own style, themed through `--kg-*` custom properties, and takes no clicks. Where there is only a finger it is told what a finger does,
 * and goes a while after the first touch.
 *
 * ```js
 * createKeyGuide(); // the keys of `createWalkAndFly`, at the bottom left
 * createKeyGuide({ keys: [['Space', 'pause'], ['← · →', 'ten seconds back · on']], corner: false });
 * createKeyGuide({ fingers: true }); // on a phone: what a finger does
 * const controls = createControlsPanel({ key: 'KeyK' }); // the same in a panel, and what a finger does where there is only a finger
 * controls.open();
 * ```
 *
 * @level page
 * @need a corner that tells the keys, or a panel that explains the controls
 * @module
 */
import { checkRows } from '../kinds/check-rows.js';
import { addPageStyle, pageElement, themed } from './page-theme.js';
import { createPanelFrame } from './panel-frame.js';

/** What `createWalkAndFly` is worked by, for {@link createKeyGuide}. */
export const WALK_AND_FLY_KEYS = Object.freeze([
  ['WASD · mouse', 'walk or fly · look (click to take the mouse)'],
  ['Shift', 'faster'],
  ['F · Space twice', 'fly or walk'],
  ['Space · Q', 'rise or jump · sink'],
  ['Esc · double click', 'free the mouse'],
]);

/** The same for a finger, in few words: for {@link createKeyGuide} with `fingers`. */
export const WALK_AND_FLY_TOUCHES = Object.freeze([
  ['Left thumb', 'walk or fly'],
  ['Drag', 'look around'],
  ['Tap', 'what a thing is'],
  ['Rising arrow', 'take off'],
]);

/** What a finger does in a world walked by `createWalkAndFly`, for {@link createControlsPanel}. */
export const TOUCH_CONTROLS = Object.freeze([
  ['Thumb on the lower left', 'A stick appears under it: push it the way you want to walk or fly'],
  ['Drag anywhere else', 'Look around'],
  ['The rising arrow', 'Takes off; while flying, the arrows on the right rise and sink, and sinking to the ground walks again'],
  ['× or a tap outside', 'Closes a panel like this one'],
]);

/** The style put into the page once, with the first guide. */
export const KEY_GUIDE_CSS = `
.kg-keys {
  display: grid;
  grid-template-columns: auto auto;
  justify-content: start;
  gap: 0 9px;
  width: fit-content;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--kg-panel, rgba(7, 13, 16, 0.42));
  color: var(--kg-text, ${themed('dim')});
  font: var(--kg-size, 11px) / 1.35 ${themed('font')};
  pointer-events: none;
}
.kg-keys.kg-corner {
  position: absolute;
  left: calc(var(--sl, 0px) + 10px);
  bottom: calc(var(--sb, 0px) + 10px);
  z-index: 2;
}
.kg-keys.kg-right {
  left: auto;
  right: calc(var(--sr, 0px) + 10px);
}
.kg-keys b {
  color: var(--kg-key, ${themed('text')});
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
}
.kg-keys.kg-fingers {
  transition: opacity 1.2s;
}
.kg-keys.kg-gone {
  opacity: 0;
}
@media (hover: none) and (pointer: coarse) {
  .kg-keys:not(.kg-fingers) {
    display: none;
  }
}
`;
const READ = 6000; // milliseconds that what a finger does still stands there after the first touch

/**
 * Puts a guide to the keys on the page.
 *
 * @param {object} [options]
 * @param {ReadonlyArray<readonly [string, string]>} [options.keys] The keys and what they do, line by line.
 * @param {boolean} [options.fingers=false] Whether it is for a finger: it then tells `WALK_AND_FLY_TOUCHES` unless `keys` are given, and goes
 *   a while after the first touch, for a thumb needs its place.
 * @param {HTMLElement} [options.root] What it is put into; the page's body unless given.
 * @param {boolean | 'bottom left' | 'bottom right'} [options.corner=true] Which corner of `root` it stands in, the bottom left for `true`; with
 *   `false` it flows with what is there.
 * @param {string} [options.label='Controls'] Its name for a screen reader.
 * @param {Document} [options.doc]
 * @returns {{ element: HTMLElement, tell: (keys: ReadonlyArray<readonly [string, string]>) => void, dispose: () => void }} `tell`
 *   puts other keys in its lines, as when a visitor goes from walking to a boat; hide it with `element.hidden`.
 */
export function createKeyGuide({
  fingers = false,
  keys = fingers ? WALK_AND_FLY_TOUCHES : WALK_AND_FLY_KEYS,
  doc = globalThis.document,
  root = doc.body,
  corner = true,
  label = 'Controls',
} = {}) {
  addPageStyle(doc, 'kg-style', KEY_GUIDE_CSS);
  const element = doc.createElement('div');
  element.className = `kg-keys${corner ? ' kg-corner' : ''}${corner === 'bottom right' ? ' kg-right' : ''}${fingers ? ' kg-fingers' : ''}`;
  element.setAttribute('role', 'note');
  element.setAttribute('aria-label', label);
  function tell(lines) {
    element.textContent = '';
    for (const line of lines)
      line.forEach((text, column) => {
        const cell = doc.createElement(column ? 'span' : 'b');
        cell.textContent = text;
        element.append(cell);
      });
  }
  tell(keys);
  root.append(element);
  let going = null;
  const touched = () => (going ??= setTimeout(() => element.classList.add('kg-gone'), READ));
  if (fingers) doc.addEventListener('pointerdown', touched, { once: true });
  function dispose() {
    clearTimeout(going);
    if (fingers) doc.removeEventListener('pointerdown', touched);
    element.remove();
  }
  return { element, tell, dispose };
}

/** The panel's style, put into the page once. */
export const CONTROLS_PANEL_CSS = `
.kg-list {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 9px 14px;
  margin: 0;
  padding: 12px 18px 18px;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.4;
}
.kg-list dt {
  color: ${themed('text')};
  font-weight: 600;
  text-align: right;
}
.kg-list dd {
  margin: 0;
  color: ${themed('dim')};
}
`;

/**
 * Puts a panel that explains the controls into the page, shut: a list of what is done and what it does.
 *
 * @param {object} [options]
 * @param {ReadonlyArray<readonly [string, string]>} [options.controls] Line by line; the keys of `createWalkAndFly`, or what a finger does on a
 *   device that has only fingers, unless given.
 * @param {string} [options.title='Controls'] Its heading.
 * @param {string|null} [options.key=null] The key that opens and shuts it, as `KeyboardEvent.code` writes it.
 * @param {object} [options.frame] A panel of the page's own, in place of `createPanelFrame`'s: `{ body, isOpen, open, close, dispose }`.
 * @param {() => boolean} [options.mayOpen] Whether the key opens it just now.
 * @param {HTMLElement} [options.mount]
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {object} The panel's frame, as `createPanelFrame` gives it.
 */
export function createControlsPanel({
  controls = null,
  title = 'Controls',
  key = null,
  frame = null,
  mayOpen = () => true,
  host = globalThis,
  mount = host.document.body,
} = {}) {
  const doc = host.document;
  controls ??= host.matchMedia?.('(hover: none) and (pointer: coarse)').matches ? TOUCH_CONTROLS : WALK_AND_FLY_KEYS;
  checkRows(
    'createControlsPanel',
    'controls',
    controls.map(([name, does] = []) => ({ name, does })),
    { name: 'text', does: 'text' },
  );
  addPageStyle(doc, 'kg-panel-style', CONTROLS_PANEL_CSS);
  frame ??= createPanelFrame({ title, key, mayOpen, host, mount });
  const lines = controls.flatMap(([name, does]) => [
    pageElement(doc, 'dt', { textContent: name }),
    pageElement(doc, 'dd', { textContent: does }),
  ]);
  frame.body.append(pageElement(doc, 'dl', { className: 'kg-list' }, ...lines));
  return frame;
}
