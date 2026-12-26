/**
 * The frame a page's panels stand in: a sheet over the dimmed world with a heading and a close button, a key that opens and shuts it,
 * Esc to put it away, one open at a time, and a layout for a phone on its side. What stands in the sheet is the caller's
 * (`createWorldMap` puts a map there).
 *
 * ```js
 * const notes = createPanelFrame({ title: 'Notes', sub: 'What the ferryman said.', key: 'KeyO' });
 * notes.body.append('The last boat goes at dusk.');
 * notes.open();
 * ```
 *
 * It brings its own style, in the page's look (`runtime/pages/page-theme.js`).
 *
 * @level page
 * @need a panel over the world that opens with a key and shuts with Esc
 * @module
 */
import { addPageStyle, pageElement, themed } from './page-theme.js';

/**
 * The style of a panel's frame, put into the page once. A page 480 pixels high or less keeps a tabbed panel's height for what it holds.
 * While a phone's keyboard is up (`runtime/pages/stage-frame.js` says so: `--kb`, and the classes `typing` and `turned`) the sheet stands clear of
 * it, without heading and tabs, which leaves the little room there is to the field and what it finds.
 */
export const PANEL_FRAME_CSS = `
.pf-panel {
  position: fixed;
  inset: 0;
  z-index: 20;
  container: page / size;
  color: ${themed('text')};
  font: 14px ${themed('font')};
  outline: none;
  -webkit-user-select: text;
  user-select: text;
}
.pf-panel [hidden],
.pf-panel[hidden] {
  display: none !important;
}
.pf-panel *,
.pf-panel {
  box-sizing: border-box;
}
.pf-dim {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 8, 10, 0.6);
  --pf-t: calc(var(--st, env(safe-area-inset-top, 0px)) + 10px);
  --pf-r: max(10px, var(--sr, env(safe-area-inset-right, 0px)));
  --pf-b: calc(var(--sb, env(safe-area-inset-bottom, 0px)) + 10px);
  --pf-l: max(10px, var(--sl, env(safe-area-inset-left, 0px)));
  padding: calc(var(--pf-t) + var(--kb-top, 0px)) var(--pf-r) calc(var(--pf-b) + var(--kb, 0px)) var(--pf-l);
}
body.turned .pf-dim {
  padding: var(--pf-t) calc(var(--pf-r) + var(--kb, 0px)) var(--pf-b) calc(var(--pf-l) + var(--kb-top, 0px));
}
body.typing .pf-sheet :is(.pf-head, .wm-tabs, .rw-top, .rw-tabs) {
  display: none;
}
.pf-sheet {
  position: relative;
  width: min(700px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  background: ${themed('paper')};
  border: 1px solid ${themed('line')};
  border-radius: 16px;
  overflow: hidden;
}
:is(.pf-wide, .pf-full) {
  width: min(1080px, 100%);
  height: min(760px, 100%);
}
.pf-narrow {
  width: min(460px, 100%);
}
/* near opaque: the words of a title behind would read through a drawing of many names */
.pf-full {
  background: color-mix(in srgb, ${themed('paper')}, ${themed('ink')} 70%);
}
/* what fills the sheet under its heading, as a drawing does */
.pf-fill {
  flex: 1;
  min-height: 0;
}
/* one line where something is on its way, or did not come */
.pf-note {
  color: ${themed('dim')};
  font-size: 13px;
}
.pf-head {
  padding: 14px 50px 11px 18px;
  border-bottom: 1px solid ${themed('line')};
}
.pf-head h2 {
  margin: 0;
  font: 400 25px/1.1 ${themed('display')};
  letter-spacing: 0.01em;
}
.pf-head p {
  margin: 4px 0 0;
  color: ${themed('dim')};
  font-size: 12.5px;
}
.pf-head p:empty {
  display: none;
}
.pf-close {
  position: absolute;
  z-index: 2;
  right: 6px;
  top: 6px;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: ${themed('dim')};
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}
.pf-close:hover {
  color: ${themed('text')};
  background: rgba(255, 255, 255, 0.06);
}
@media (hover: none) and (pointer: coarse) {
  .pf-close {
    right: 4px;
    top: 2px;
    width: 44px;
    height: 44px;
    font-size: 28px;
    color: ${themed('text')};
    background: rgba(255, 255, 255, 0.1);
  }
}
@media (hover: hover) and (pointer: fine) {
  @container page (min-width: 1100px) {
    :is(.pf-wide, .pf-broad, .pf-full) {
      width: 94cqw;
      height: 92cqh;
    }
  }
}
.pf-sheet.pf-full {
  height: 100%;
}
@container page (max-width: 760px) {
  .pf-wide {
    height: 100%;
  }
}
@container page (max-height: 520px) {
  /* little height, as a phone on its side has: the drawing takes it, not the line of text */
  .pf-full .pf-head p {
    display: none;
  }
}
@container page (max-height: 480px) {
  /* as high as the close button, which so never lies over what scrolls: a touch there can go to the list under it */
  .pf-head {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    min-height: 48px;
    padding: 4px 56px 4px 16px;
  }
  .pf-head h2 {
    font-size: 20px;
  }
  .pf-broad {
    height: 100%;
  }
  .pf-head p,
  .pf-tabbed .pf-head {
    display: none;
  }
}
`;

const SIZES = ['sheet', 'narrow', 'broad', 'wide', 'full'];
const openParts = new WeakMap(); // the part of a page that is open, by its document: opening another shuts it

/**
 * Says that a part of the page opens over the world, and shuts the one that was open. For a part that stands in no frame, as a search box
 * beside its button; a frame does it by itself.
 *
 * @param {Document} doc
 * @param {{ close: () => void }} part
 */
export function takePage(doc, part) {
  const before = openParts.get(doc);
  openParts.set(doc, part);
  if (before !== part) before?.close();
}

/**
 * Says that the part has shut.
 *
 * @param {Document} doc
 * @param {{ close: () => void }} part
 */
export function leavePage(doc, part) {
  if (openParts.get(doc) === part) openParts.delete(doc);
}

/** Whether a key press belongs to a field being written in, or to the browser. */
const isWriting = event => !!event.target?.closest?.('input, textarea, select') || event.ctrlKey || event.metaKey || event.altKey;

/**
 * Makes a panel's frame, shut.
 *
 * @param {object} options
 * @param {string} options.title Its heading, and its name for a screen reader.
 * @param {string} [options.sub=''] A line under the heading.
 * @param {'sheet' | 'narrow' | 'broad' | 'wide' | 'full'} [options.size='sheet'] How much of the page it takes: a sheet as high as what it holds,
 *   a narrow one for a few lines, a broad one for a long list (most of the page on a desk), a wide one for a map or a list of pages, or the
 *   full height, near opaque, for a drawing of many names.
 * @param {boolean} [options.tabbed=false] Its tabs say where one is: on a low page the heading makes room for them.
 * @param {boolean} [options.bare=false] What stands in it has a heading of its own (a wiki): only the close button is the frame's.
 * @param {string} [options.id] The element's id, for a page's own style or address.
 * @param {string|null} [options.key=null] The key that opens and shuts it, as `KeyboardEvent.code` writes it.
 * @param {() => void} [options.onOpen] Called once it can be seen.
 * @param {() => void} [options.onClose]
 * @param {() => boolean} [options.mayOpen] Whether its key opens it just now (not on a title page, or while a film plays).
 * @param {boolean} [options.keepKeys=true] The keys pressed while it is open stay in it, so that nobody walks on behind it, and Esc shuts
 *   it. With false they go on to a page that hears every key itself (`runtime/pages/key-table.js`), and Esc and `key` are that page's too.
 * @param {string} [options.closeLabel='Close']
 * @param {HTMLElement} [options.mount] What it is put into; the page's body unless given.
 * @param {object} [options.host=globalThis] The browser's window.
 * @returns {{ element: HTMLElement, body: HTMLElement, head: HTMLElement, title: HTMLElement, sub: HTMLElement, isOpen: () => boolean,
 *   open: () => void, close: () => void, toggle: () => void, dispose: () => void }} `body` is the sheet, to append to; `head` holds the
 *   heading, and what a panel wants beside it.
 */
export function createPanelFrame({
  title,
  sub = '',
  size = 'sheet',
  tabbed = false,
  bare = false,
  id = '',
  key = null,
  onOpen = () => {},
  onClose = () => {},
  mayOpen = () => true,
  keepKeys = true,
  closeLabel = 'Close',
  host = globalThis,
  mount = host.document.body,
}) {
  if (!SIZES.includes(size)) throw new TypeError(`createPanelFrame: size is one of ${SIZES.join(', ')} (it is ${size})`);
  const doc = host.document,
    make = (tag, given, ...children) => pageElement(doc, tag, given, ...children);
  addPageStyle(doc, 'pf-style', PANEL_FRAME_CSS);
  const heading = make('h2', { textContent: title }),
    line = make('p', { textContent: sub }),
    shut = make('button', {
      className: 'pf-close',
      type: 'button',
      textContent: '×',
      'aria-label': closeLabel,
      title: `${closeLabel} (Esc)`,
    }),
    // a plain box: a page's own style of its `header` would reach in here
    head = make('div', { className: 'pf-head', hidden: bare }, heading, line),
    sheet = make(
      'div',
      { className: `pf-sheet${size === 'sheet' ? '' : ` pf-${size}`}${tabbed ? ' pf-tabbed' : ''}`, role: 'dialog', 'aria-label': title },
      head,
      shut,
    ),
    dim = make('div', { className: 'pf-dim' }, sheet),
    element = make('div', { className: 'pf-panel', id, hidden: true, tabIndex: -1 }, dim);
  mount.append(element);
  let before = null; // what had the keys when it was opened

  const frame = {
    element,
    body: sheet,
    head,
    title: heading,
    sub: line,
    isOpen: () => !element.hidden,
    open() {
      if (!element.hidden) return;
      takePage(doc, frame);
      if (doc.pointerLockElement) doc.exitPointerLock();
      before = doc.activeElement ?? null;
      element.hidden = false;
      element.focus({ preventScroll: true });
      onOpen();
    },
    close() {
      if (element.hidden) return;
      element.hidden = true;
      leavePage(doc, frame);
      before?.focus?.({ preventScroll: true });
      onClose();
    },
    toggle: () => (element.hidden ? frame.open() : frame.close()),
    dispose() {
      frame.close();
      host.removeEventListener('keydown', onPageKey);
      element.remove();
    },
  };

  function onPageKey(event) {
    if (event.code !== key || event.repeat || isWriting(event) || !element.hidden || !mayOpen()) return;
    event.preventDefault();
    frame.open();
  }
  if (key) host.addEventListener('keydown', onPageKey);
  if (keepKeys)
    element.addEventListener('keydown', event => {
      event.stopPropagation(); // the world behind hears no key
      if (event.code !== 'Escape' && (event.code !== key || event.repeat || isWriting(event))) return;
      event.preventDefault();
      frame.close();
    });
  shut.addEventListener('click', frame.close);
  // as it is pressed: a click would also come of words marked in the sheet by a drag that ends beside it
  dim.addEventListener('pointerdown', event => {
    if (event.target === dim) frame.close();
  });
  return frame;
}
