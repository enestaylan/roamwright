/**
 * The keys and the mouse, told in a corner of the page for those who have them: two columns, the keys and what they do. Where there is
 * only a finger it tells what a finger does (`touches`), or is not shown. It brings its own style, themed through `--kg-*` custom
 * properties, and takes no clicks.
 *
 * ```js
 * createKeyGuide(); // the keys of `createWalkAndFly`, at the bottom left
 * createKeyGuide({ keys: [['Space', 'pause'], ['← · →', 'ten seconds back · on']], corner: false });
 * createKeyGuide({ touches: WALK_AND_FLY_TOUCHES }); // the same corner on a phone tells of the thumb and of dragging
 * const controls = createControlsPanel({ key: 'KeyK' }); // the same in a panel, and what a finger does where there is only a finger
 * controls.open();
 * ```
 *
 * @level page
 * @need a corner that tells the keys, or a panel that explains the controls
 * @module
 */
import { hasOnlyFingers } from '../device/device.js';
import { checkRows } from '../kinds/check-rows.js';
import { addPageStyle, pageElement, themed } from './page-theme.js';
import { createPanelFrame } from './panel-frame.js';

/** What `createWalkAndFly` is worked by, for {@link createKeyGuide}. */
export const WALK_AND_FLY_KEYS = Object.freeze([
  ['WASD · mouse', 'walk or fly · look'],
  ['Shift', 'faster'],
  ['F · Space twice', 'fly or walk'],
  ['Space · Q', 'rise or jump · sink'],
  ['Click · Esc', 'take · free the mouse'],
]);

/** And what the bird brings that they fly as (`rendering/animals/visitor-bird.js`): no line longer than those above, which the card is as wide as. */
export const BIRD_KEYS = Object.freeze([
  ['V', 'fly by its own eyes'],
  ['X · wheel', 'look about · nearer'],
]);

/** The keys that open the parts of a world's page, for whatever tells of them: the corner, the controls and the title. */
export const PAGE_KEYS = Object.freeze({
  wiki: Object.freeze(['I', 'wiki']),
  map: Object.freeze(['M', 'map']),
  search: Object.freeze(['/', 'search']),
  settings: Object.freeze(['O', 'settings']),
});

/** What a finger does there, in as few words as the keys, for the `touches` of {@link createKeyGuide}. */
export const WALK_AND_FLY_TOUCHES = Object.freeze([
  ['Left thumb', 'walk or fly'],
  ['Drag', 'look round'],
  ['Arrows, right', 'take off, rise · sink, land'],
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
  gap: 0 7px;
  width: fit-content;
  padding: 4px 7px;
  border-radius: 6px;
  background: var(--kg-panel, rgba(7, 13, 16, 0.42));
  color: var(--kg-text, ${themed('dim')});
  font: var(--kg-size, 10px) / 1.25 ${themed('font')};
  pointer-events: none;
}
.kg-keys.kg-corner {
  position: absolute;
  left: calc(var(--sl, 0px) + 8px);
  bottom: calc(var(--sb, 0px) + 8px);
  z-index: 2;
}
.kg-keys.kg-right {
  left: auto;
  right: calc(var(--sr, 0px) + 8px);
}
.kg-keys b {
  color: var(--kg-key, ${themed('text')});
  font-weight: 600;
  text-align: right;
  white-space: nowrap;
}
@media (hover: none) and (pointer: coarse) {
  .kg-keys:not(.kg-touches) {
    display: none;
  }
  /* a phone has no room for both: a card (createInfoCard) on what was tapped takes the foot of the page while it is up */
  body:has(.ic-card:not([hidden])) .kg-touches {
    visibility: hidden;
  }
}
`;

const MOST_LETTERS = 22; // of what the keys of one line do, so that no line is wider than those of the walking

/**
 * Puts the lines that tell of one letter or sign each together, as many to a line as stay short, where the first of them stood: the guide then
 * takes little room and is no wider for it.
 *
 * ```js
 * joinSingleKeys([['Shift', 'faster'], ['N', 'day or night'], ['M', 'map']]); // [['Shift', 'faster'], ['N · M', 'day or night · map']]
 * ```
 *
 * @param {ReadonlyArray<readonly [string, string]>} lines The keys and what they do.
 * @param {number} [most=22] The most letters of what the keys of one line do.
 * @returns {Array<[string, string]>} The other lines as they were.
 */
export function joinSingleKeys(lines, most = MOST_LETTERS) {
  const singles = lines.filter(([key]) => key.length === 1),
    joined = [];
  for (const [key, does] of singles) {
    const last = joined.at(-1);
    if (last && `${last[1]} · ${does}`.length <= most) joined[joined.length - 1] = [`${last[0]} · ${key}`, `${last[1]} · ${does}`];
    else joined.push([key, does]);
  }
  return lines.flatMap(line => (line[0].length > 1 ? [[...line]] : line === singles[0] ? joined : []));
}

/**
 * Puts a guide to the keys on the page.
 *
 * @param {object} [options]
 * @param {ReadonlyArray<readonly [string, string]>} [options.keys] The keys and what they do, line by line.
 * @param {ReadonlyArray<readonly [string, string]> | null} [options.touches=null] What is told in their place where there is only a finger:
 *   the gestures and what they do. Without them the guide is not shown there.
 * @param {HTMLElement} [options.root] What it is put into; the page's body unless given.
 * @param {boolean | 'bottom left' | 'bottom right'} [options.corner=true] Which corner of `root` it stands in, the bottom left for `true`; with
 *   `false` it flows with what is there.
 * @param {boolean} [options.joined=true] Whether keys of one letter share a line ({@link joinSingleKeys}).
 * @param {string} [options.label='Controls'] Its name for a screen reader.
 * @param {Document} [options.doc]
 * @param {object} [options.host=globalThis] The browser's window, asked whether there is only a finger.
 * @returns {{ element: HTMLElement, tell: (keys: ReadonlyArray<readonly [string, string]>) => void, dispose: () => void }} `tell`
 *   puts other keys in its lines, as when a visitor goes from walking to a boat; hide it with `element.hidden`.
 */
export function createKeyGuide({
  keys = WALK_AND_FLY_KEYS,
  touches = null,
  host = globalThis,
  doc = globalThis.document,
  root = doc.body,
  corner = true,
  joined = true,
  label = 'Controls',
} = {}) {
  addPageStyle(doc, 'kg-style', KEY_GUIDE_CSS);
  const element = doc.createElement('div'),
    isTouched = !!touches && hasOnlyFingers(host);
  element.className = `kg-keys${corner ? ' kg-corner' : ''}${corner === 'bottom right' ? ' kg-right' : ''}${isTouched ? ' kg-touches' : ''}`;
  element.setAttribute('role', 'note');
  element.setAttribute('aria-label', label);
  function tell(lines) {
    element.textContent = '';
    for (const line of joined ? joinSingleKeys(lines) : lines)
      line.forEach((text, column) => {
        const cell = doc.createElement(column ? 'span' : 'b');
        cell.textContent = text;
        element.append(cell);
      });
  }
  tell(isTouched ? touches : keys);
  root.append(element);
  return { element, tell, dispose: () => element.remove() };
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
  controls ??= hasOnlyFingers(host) ? TOUCH_CONTROLS : WALK_AND_FLY_KEYS;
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
